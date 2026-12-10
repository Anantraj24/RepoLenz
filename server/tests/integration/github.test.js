import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createBoundedFetch } from '../../src/utils/boundedFetch.js';
import { createGitHubService } from '../../src/services/github.service.js';
import { fetchRepositorySnapshot } from '../../src/services/repository.service.js';

const APP_ORIGIN = 'http://localhost:5173';
const TEST_ENV = {
  NODE_ENV: 'test',
  PORT: 5000,
  APP_ORIGIN,
  MONGODB_URI: '',
  SESSION_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef',
  GITHUB_CLIENT_ID: 'test-client-id',
  GITHUB_CLIENT_SECRET: 'test-client-secret',
  GITHUB_CALLBACK_URL: `${APP_ORIGIN}/api/auth/github/callback`,
  GITHUB_API_TOKEN: '',
};

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  TEST_ENV.MONGODB_URI = mongoServer.getUri();
  await mongoose.connect(TEST_ENV.MONGODB_URI);
}, 60_000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  const collections = await mongoose.connection.db.collections();
  for (const collection of collections) {
    await collection.deleteMany({});
  }
});

function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

function createMockOAuthFetch() {
  return async (url) => {
    if (url === 'https://github.com/login/oauth/access_token') {
      return jsonResponse({ access_token: 'mock-token' });
    }
    if (url === 'https://api.github.com/user') {
      return jsonResponse({
        id: 42,
        login: 'testuser',
        avatar_url: 'https://avatars.githubusercontent.com/u/42?v=4',
      });
    }
    throw new Error(`Unexpected OAuth URL: ${url}`);
  };
}

async function createAuthenticatedAgent(githubFetchFn) {
  const app = createApp({
    env: TEST_ENV,
    mongoClient: mongoose.connection.getClient(),
    isDatabaseReady: () => mongoose.connection.readyState === 1,
    serveClient: false,
    fetchFn: createMockOAuthFetch(),
    githubFetchFn,
  });

  const agent = request.agent(app);
  const start = await agent.get('/api/auth/github');
  const state = new URL(start.headers.location).searchParams.get('state');
  await agent.get(`/api/auth/github/callback?code=ok&state=${encodeURIComponent(state)}`);
  return { app, agent };
}

describe('P2 GitHub retrieval, bounded transport, and error mapping', () => {
  it('enforces auth and strict URL validation on GET /api/github/repository', async () => {
    let githubCalls = 0;
    const { app, agent } = await createAuthenticatedAgent(async () => {
      githubCalls += 1;
      return jsonResponse({});
    });

    const unauth = await request(app).get(
      '/api/github/repository?url=https://github.com/octocat/Hello-World',
    );
    expect(unauth.status).toBe(401);
    expect(unauth.body.error.code).toBe('UNAUTHENTICATED');

    const missing = await agent.get('/api/github/repository');
    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe('INVALID_URL');

    const ssrf = await agent.get(
      '/api/github/repository?url=' + encodeURIComponent('http://169.254.169.254/latest/meta-data'),
    );
    expect(ssrf.status).toBe(400);
    expect(ssrf.body.error.code).toBe('INVALID_URL');
    expect(githubCalls).toBe(0);
  });

  it('returns sanitized metadata and commitSha for a public repository', async () => {
    const requestedUrls = [];
    const { agent } = await createAuthenticatedAgent(async (url) => {
      requestedUrls.push(url);
      if (url === 'https://api.github.com/repos/octocat/Hello-World') {
        return jsonResponse({
          id: 1296269,
          name: 'Hello-World',
          full_name: 'octocat/Hello-World',
          private: false,
          default_branch: 'main',
          description: 'Sample repo',
          stargazers_count: 100,
          forks_count: 20,
          language: 'JavaScript',
          size: 50,
          owner: { login: 'octocat' },
        });
      }
      if (url === 'https://api.github.com/repos/octocat/Hello-World/commits/main') {
        return jsonResponse({
          sha: 'abc123def456',
          commit: { tree: { sha: 'tree789' } },
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const res = await agent.get(
      '/api/github/repository?url=' + encodeURIComponent('https://github.com/octocat/Hello-World/'),
    );

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      githubId: '1296269',
      owner: 'octocat',
      name: 'Hello-World',
      fullName: 'octocat/Hello-World',
      url: 'https://github.com/octocat/Hello-World',
      defaultBranch: 'main',
      commitSha: 'abc123def456',
      description: 'Sample repo',
      stars: 100,
      forks: 20,
      primaryLanguage: 'JavaScript',
    });
    expect(requestedUrls.every((u) => u.startsWith('https://api.github.com/'))).toBe(true);
  });

  it('maps private, missing, empty, and rate-limited GitHub responses cleanly', async () => {
    const mode = { current: 'private' };
    const { agent } = await createAuthenticatedAgent(async () => {
      if (mode.current === 'private') {
        return jsonResponse({ id: 1, private: true, default_branch: 'main', size: 10 });
      }
      if (mode.current === 'missing') {
        return jsonResponse({ message: 'Not Found' }, 404);
      }
      if (mode.current === 'empty') {
        return jsonResponse({ id: 2, private: false, default_branch: 'main', size: 0 });
      }
      if (mode.current === 'ratelimit') {
        return jsonResponse({ message: 'API rate limit exceeded' }, 403, {
          'x-ratelimit-remaining': '0',
          'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 120),
        });
      }
      return jsonResponse({});
    });

    const repoUrl = encodeURIComponent('https://github.com/octocat/test-repo');

    mode.current = 'private';
    const privRes = await agent.get(`/api/github/repository?url=${repoUrl}`);
    expect(privRes.status).toBe(404);
    expect(privRes.body.error.code).toBe('REPOSITORY_NOT_FOUND');

    mode.current = 'missing';
    const missRes = await agent.get(`/api/github/repository?url=${repoUrl}`);
    expect(missRes.status).toBe(404);
    expect(missRes.body.error.code).toBe('REPOSITORY_NOT_FOUND');

    mode.current = 'empty';
    const emptyRes = await agent.get(`/api/github/repository?url=${repoUrl}`);
    expect(emptyRes.status).toBe(422);
    expect(emptyRes.body.error.code).toBe('UNSUPPORTED_REPOSITORY');

    mode.current = 'ratelimit';
    const rateRes = await agent.get(`/api/github/repository?url=${repoUrl}`);
    expect(rateRes.status).toBe(429);
    expect(rateRes.body.error.code).toBe('RATE_LIMITED');
    expect(Number(rateRes.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('blocks non-GitHub hosts, unexpected redirects, oversized streams, and timeouts in boundedFetch', async () => {
    let called = false;
    const hostGuardFetch = createBoundedFetch({
      fetchFn: async () => {
        called = true;
        return jsonResponse({});
      },
    });
    await expect(hostGuardFetch('https://evil.example/api')).rejects.toMatchObject({
      statusCode: 400,
      code: 'INVALID_URL',
    });
    expect(called).toBe(false);

    const redirectFetch = createBoundedFetch({
      fetchFn: async () =>
        new Response(null, {
          status: 302,
          headers: { location: 'https://evil.example/steal' },
        }),
    });
    await expect(redirectFetch('https://api.github.com/repos/a/b')).rejects.toMatchObject({
      statusCode: 502,
      code: 'GITHUB_UNAVAILABLE',
    });

    const streamFetch = createBoundedFetch({
      maxBytes: 64,
      fetchFn: async () => {
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array(40).fill(65));
            controller.enqueue(new Uint8Array(40).fill(66));
            controller.close();
          },
        });
        return new Response(stream, { status: 200 });
      },
    });
    await expect(streamFetch('https://api.github.com/repos/a/b/git/trees/1')).rejects.toMatchObject(
      {
        statusCode: 422,
        code: 'RESPONSE_TOO_LARGE',
      },
    );

    const slowFetch = createBoundedFetch({
      timeoutMs: 30,
      fetchFn: (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => {
            const err = new Error('aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }),
    });
    await expect(slowFetch('https://api.github.com/repos/a/b')).rejects.toMatchObject({
      statusCode: 504,
      code: 'SCAN_TIMEOUT',
    });
  });

  it('handles truncated trees, malformed blobs, concurrency cap, and total byte budget in fetchRepositorySnapshot', async () => {
    let activeBlobCalls = 0;
    let peakConcurrentBlobCalls = 0;

    const githubService = createGitHubService({
      fetchFn: async (url) => {
        if (url === 'https://api.github.com/repos/acme/demo') {
          return jsonResponse({
            id: 10,
            name: 'demo',
            full_name: 'acme/demo',
            private: false,
            default_branch: 'main',
            size: 20,
            owner: { login: 'acme' },
          });
        }
        if (url === 'https://api.github.com/repos/acme/demo/commits/main') {
          return jsonResponse({ sha: 'commit1', commit: { tree: { sha: 'tree1' } } });
        }
        if (url.startsWith('https://api.github.com/repos/acme/demo/git/trees/tree1')) {
          return jsonResponse({
            truncated: true,
            tree: [
              { path: 'package.json', type: 'blob', mode: '100644', sha: 'pkg', size: 30 },
              { path: 'src/ok1.js', type: 'blob', mode: '100644', sha: 'ok1', size: 25 },
              { path: 'src/ok2.js', type: 'blob', mode: '100644', sha: 'ok2', size: 25 },
              { path: 'src/ok3.js', type: 'blob', mode: '100644', sha: 'ok3', size: 25 },
              { path: 'src/badBase64.js', type: 'blob', mode: '100644', sha: 'bad64', size: 20 },
              { path: 'src/binary.js', type: 'blob', mode: '100644', sha: 'bin', size: 10 },
              { path: 'src/overflow.js', type: 'blob', mode: '100644', sha: 'over', size: 60 },
            ],
          });
        }

        if (url.includes('/git/blobs/')) {
          activeBlobCalls += 1;
          peakConcurrentBlobCalls = Math.max(peakConcurrentBlobCalls, activeBlobCalls);
          await new Promise((resolve) => setTimeout(resolve, 10));
          activeBlobCalls -= 1;

          if (url.endsWith('/pkg')) {
            return jsonResponse({
              encoding: 'base64',
              content: Buffer.from('{"name":"demo","dependencies":{"zod":"^4.0.0"}}').toString(
                'base64',
              ),
            });
          }
          if (url.endsWith('/ok1') || url.endsWith('/ok2') || url.endsWith('/ok3')) {
            return jsonResponse({
              encoding: 'base64',
              content: Buffer.from('export const x = 1;\n').toString('base64'),
            });
          }
          if (url.endsWith('/bad64')) {
            return jsonResponse({ encoding: 'base64', content: 'not!valid!base64===' });
          }
          if (url.endsWith('/bin')) {
            return jsonResponse({
              encoding: 'base64',
              content: Buffer.from([0x61, 0x00, 0x62]).toString('base64'),
            });
          }
          if (url.endsWith('/over')) {
            return jsonResponse({
              encoding: 'base64',
              content: Buffer.from('x'.repeat(60)).toString('base64'),
            });
          }
        }

        return jsonResponse({ message: 'Not Found' }, 404);
      },
    });

    const snapshot = await fetchRepositorySnapshot({
      url: 'https://github.com/acme/demo',
      githubService,
      limits: {
        MAX_TREE_ENTRIES: 10_000,
        MAX_FILES: 40,
        MAX_FILE_BYTES: 100 * 1024,
        MAX_TOTAL_SOURCE_BYTES: 80,
        MAX_CONCURRENT_GITHUB_CALLS: 3,
        SCAN_BUDGET_MS: 5_000,
      },
    });

    expect(snapshot.treeTruncated).toBe(true);
    expect(snapshot.manifest).toEqual({ name: 'demo', dependencies: { zod: '^4.0.0' } });
    expect(snapshot.fetchedFiles.map((f) => f.path)).toEqual([
      'src/ok1.js',
      'src/ok2.js',
      'src/ok3.js',
    ]);
    expect(snapshot.totalDecodedBytes).toBeLessThanOrEqual(80);
    expect(snapshot.totalBudgetExceeded).toBe(true);
    expect(peakConcurrentBlobCalls).toBeLessThanOrEqual(3);
    expect(snapshot.failedFiles).toEqual([
      { path: 'src/badBase64.js', reason: 'malformed_blob' },
      { path: 'src/binary.js', reason: 'binary_blob' },
    ]);
    expect(snapshot.skippedReasons.total_source_budget_exceeded).toBe(1);
  });

  it('throws 504 SCAN_TIMEOUT when overall scan deadline expires before retrieving any files', async () => {
    const githubService = createGitHubService({
      timeoutMs: 2_000,
      fetchFn: (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => {
            const err = new Error('aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }),
    });

    await expect(
      fetchRepositorySnapshot({
        url: 'https://github.com/acme/slow',
        githubService,
        limits: {
          SCAN_BUDGET_MS: 25,
        },
      }),
    ).rejects.toMatchObject({
      statusCode: 504,
      code: 'SCAN_TIMEOUT',
    });
  });
});
