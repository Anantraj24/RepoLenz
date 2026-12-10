export class ApiError extends Error {
  constructor({ status, code, message, requestId = null, retryAfter = null }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.retryAfter = retryAfter;
  }
}

async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  if (response.status === 204) {
    return null;
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const retryHeader = response.headers.get('Retry-After');
    const retryAfter = retryHeader ? Number(retryHeader) : null;
    throw new ApiError({
      status: response.status,
      code: payload?.error?.code || 'HTTP_ERROR',
      message: payload?.error?.message || `Request failed with status ${response.status}.`,
      requestId: payload?.error?.requestId ?? null,
      retryAfter: Number.isFinite(retryAfter) ? retryAfter : null,
    });
  }

  return payload?.data ?? null;
}

export function httpGet(path) {
  return request(path, { method: 'GET' });
}

export function httpPost(path, body) {
  return request(path, {
    method: 'POST',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export function httpDelete(path) {
  return request(path, { method: 'DELETE' });
}
