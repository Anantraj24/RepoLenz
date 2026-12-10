import { AppError } from './AppError.js';

const DEFAULT_ALLOWED_HOSTS = new Set(['api.github.com']);
const NO_BODY_STATUSES = new Set([204, 205, 304]);

function extractRequestUrl(input) {
  if (typeof input === 'string') {
    return input;
  }
  if (input && typeof input.url === 'string') {
    return input.url;
  }
  return '';
}

function validateAllowedTarget(rawUrl, allowedHosts) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new AppError(400, 'INVALID_URL', 'Blocked malformed outbound request URL.');
  }

  if (
    parsed.protocol !== 'https:' ||
    !allowedHosts.has(parsed.hostname.toLowerCase()) ||
    parsed.username ||
    parsed.password ||
    parsed.port
  ) {
    throw new AppError(400, 'INVALID_URL', 'Outbound request blocked for non-GitHub API host.');
  }

  return parsed.toString();
}

async function readBoundedBody(response, maxBytes) {
  if (!response.body) {
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength > maxBytes) {
      throw new AppError(
        422,
        'RESPONSE_TOO_LARGE',
        'GitHub API response exceeded the maximum allowed size.',
      );
    }
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
      totalBytes += chunk.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel('Response exceeded maximum byte budget').catch(() => {});
        throw new AppError(
          422,
          'RESPONSE_TOO_LARGE',
          'GitHub API response exceeded the maximum allowed size.',
        );
      }
      chunks.push(chunk);
    }
  } catch (err) {
    await reader.cancel().catch(() => {});
    throw err;
  }

  return Buffer.concat(chunks, totalBytes);
}

export function createBoundedFetch(options = {}) {
  const {
    fetchFn = globalThis.fetch,
    maxBytes = 5 * 1024 * 1024,
    timeoutMs = 10_000,
    allowedHosts = DEFAULT_ALLOWED_HOSTS,
  } = options;

  const allowedHostSet =
    allowedHosts instanceof Set
      ? allowedHosts
      : new Set(Array.from(allowedHosts, (h) => h.toLowerCase()));

  return async function boundedFetch(input, init = {}) {
    const targetUrl = validateAllowedTarget(extractRequestUrl(input), allowedHostSet);

    const controller = new AbortController();
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    const externalSignal = init?.signal;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        clearTimeout(timer);
        controller.abort();
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    try {
      const response = await fetchFn(targetUrl, {
        ...init,
        redirect: 'manual',
        signal: controller.signal,
      });

      if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
        throw new AppError(502, 'GITHUB_UNAVAILABLE', 'Unexpected redirect from GitHub API.');
      }

      const contentLengthHeader = response.headers?.get?.('content-length');
      if (contentLengthHeader) {
        const declaredLength = Number(contentLengthHeader);
        if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
          await response.body?.cancel?.().catch(() => {});
          throw new AppError(
            422,
            'RESPONSE_TOO_LARGE',
            'GitHub API response exceeded the maximum allowed size.',
          );
        }
      }

      const method = (init?.method || 'GET').toUpperCase();
      if (method === 'HEAD' || NO_BODY_STATUSES.has(response.status)) {
        return new Response(null, {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers,
        });
      }

      const buffer = await readBoundedBody(response, maxBytes);
      return new Response(buffer, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }
      if (timedOut || err?.name === 'AbortError' || controller.signal.aborted) {
        throw new AppError(504, 'SCAN_TIMEOUT', 'GitHub API request timed out or was cancelled.');
      }
      throw new AppError(502, 'GITHUB_UNAVAILABLE', 'Unable to reach GitHub API.');
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener?.('abort', onExternalAbort);
    }
  };
}
