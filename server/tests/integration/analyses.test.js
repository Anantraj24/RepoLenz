import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { Analysis } from '../../src/models/Analysis.js';
import { enforceBsonReportCap } from '../../src/services/analysis.service.js';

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
  await Analysis.init();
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

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function loginAsUser(appFactory, githubProfile) {
  const fetchFn = async (url) => {
    if (url === 'https://github.com/login/oauth/access_token') {
      return jsonResponse({ access_token: `token-${githubProfile.id}` });
    }
    if (url === 'https://api.github.com/user') {
      return jsonResponse(githubProfile);
    }
    throw new Error(`Unexpected OAuth URL: ${url}`);
  };

  const app = appFactory(fetchFn);
  const agent = request.agent(app);
  const start = await agent.get('/api/auth/github');
  const state = new URL(start.headers.location).searchParams.get('state');
  await agent.get(
    `/api/auth/github/callback?code=code-${githubProfile.id}&state=${encodeURIComponent(state)}`,
  );
  return { app, agent };
}

function createRepoFetchController() {
  const state = {
    treeCalls: 0,
    blobCalls: 0,
    commitSha: 'sha-commit-1',
    partialMode: false,
    unsupportedMode: false,
    delayMs: 0,
  };

  const githubFetchFn = async (url) => {
    if (state.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, state.delayMs));
    }

    if (url === 'https://api.github.com/repos/acme/app') {
      return jsonResponse({
        id: 1001,
        name: 'app',
        full_name: 'acme/app',
        private: false,
        default_branch: 'main',
        description: 'Sample JS repo',
        stargazers_count: 5,
        forks_count: 1,
        language: 'JavaScript',
        size: 15,
        owner: { login: 'acme' },
      });
    }

    if (url === 'https://api.github.com/repos/acme/other') {
      return jsonResponse({
        id: 1002,
        name: 'other',
        full_name: 'acme/other',
        private: false,
        default_branch: 'main',
        size: 10,
        owner: { login: 'acme' },
      });
    }

    if (url === 'https://api.github.com/repos/acme/app/commits/main') {
      return jsonResponse({
        sha: state.commitSha,
        commit: { tree: { sha: 'tree-1' } },
      });
    }

    if (url === 'https://api.github.com/repos/acme/other/commits/main') {
      return jsonResponse({
        sha: 'sha-other-1',
        commit: { tree: { sha: 'tree-other' } },
      });
    }

    if (url.startsWith('https://api.github.com/repos/acme/app/git/trees/')) {
      state.treeCalls += 1;
      if (state.unsupportedMode) {
        return jsonResponse({
          truncated: false,
          tree: [{ path: 'README.md', type: 'blob', mode: '100644', sha: 'md1', size: 20 }],
        });
      }
      return jsonResponse({
        truncated: state.partialMode,
        tree: [
          { path: 'package.json', type: 'blob', mode: '100644', sha: 'pkg1', size: 40 },
          { path: 'src/index.js', type: 'blob', mode: '100644', sha: 'idx1', size: 60 },
          { path: 'src/util.js', type: 'blob', mode: '100644', sha: 'utl1', size: 40 },
        ],
      });
    }

    if (url.startsWith('https://api.github.com/repos/acme/other/git/trees/')) {
      state.treeCalls += 1;
      return jsonResponse({
        truncated: false,
        tree: [{ path: 'src/main.js', type: 'blob', mode: '100644', sha: 'idx1', size: 40 }],
      });
    }

    if (url.includes('/git/blobs/')) {
      state.blobCalls += 1;
      if (url.endsWith('/pkg1')) {
        return jsonResponse({
          encoding: 'base64',
          content: Buffer.from('{"name":"app","dependencies":{"unused-dep":"^1.0.0"}}').toString(
            'base64',
          ),
        });
      }
      if (url.endsWith('/idx1')) {
        return jsonResponse({
          encoding: 'base64',
          content: Buffer.from(
            `import { greet } from './util';\nexport function main() { return greet('hi'); }\n`,
          ).toString('base64'),
        });
      }
      if (url.endsWith('/utl1')) {
        return jsonResponse({
          encoding: 'base64',
          content: Buffer.from(`export function greet(name) { return name; }\n`).toString('base64'),
        });
      }
    }

    return jsonResponse({ message: 'Not Found' }, 404);
  };

  return { state, githubFetchFn };
}

describe('P4 analyses persistence, caching, quotas, and owner isolation', () => {
  it('enforces auth, origin, URL, ObjectId, and pagination validation', async () => {
    const { githubFetchFn } = createRepoFetchController();
    const { app, agent } = await loginAsUser(
      (oauthFetch) =>
        createApp({
          env: TEST_ENV,
          mongoClient: mongoose.connection.getClient(),
          isDatabaseReady: () => mongoose.connection.readyState === 1,
          serveClient: false,
          fetchFn: oauthFetch,
          githubFetchFn,
        }),
      { id: 101, login: 'alice', avatar_url: 'https://avatars.githubusercontent.com/u/101' },
    );

    expect((await request(app).get('/api/analyses')).status).toBe(401);

    const noOrigin = await agent
      .post('/api/analyses')
      .send({ repositoryUrl: 'https://github.com/acme/app' });
    expect(noOrigin.status).toBe(403);
    expect(noOrigin.body.error.code).toBe('ORIGIN_FORBIDDEN');

    const badUrl = await agent
      .post('/api/analyses')
      .set('Origin', APP_ORIGIN)
      .send({ repositoryUrl: 'http://127.0.0.1/acme/app' });
    expect(badUrl.status).toBe(400);
    expect(badUrl.body.error.code).toBe('INVALID_URL');

    const badId = await agent.get('/api/analyses/not-an-objectid');
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('INVALID_ID');

    const badLimit = await agent.get('/api/analyses?limit=50');
    expect(badLimit.status).toBe(400);
    expect(badLimit.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('persists reports without raw source, serves commit cache hits, replaces partial reports, and handles unsupported repos', async () => {
    const { state, githubFetchFn } = createRepoFetchController();
    const { agent } = await loginAsUser(
      (oauthFetch) =>
        createApp({
          env: TEST_ENV,
          mongoClient: mongoose.connection.getClient(),
          isDatabaseReady: () => mongoose.connection.readyState === 1,
          serveClient: false,
          fetchFn: oauthFetch,
          githubFetchFn,
        }),
      { id: 101, login: 'alice', avatar_url: 'https://avatars.githubusercontent.com/u/101' },
    );

    // 1. Initial partial scan at sha-commit-1
    state.partialMode = true;
    const partialRes = await agent
      .post('/api/analyses')
      .set('Origin', APP_ORIGIN)
      .send({ repositoryUrl: 'https://github.com/acme/app' });
    expect(partialRes.status).toBe(201);
    expect(partialRes.body.data).toMatchObject({
      status: 'partial',
      cacheHit: false,
    });
    const reportId = partialRes.body.data.id;

    // 2. Rerun authorized partial report at same SHA -> replaces existing partial document cleanly
    state.partialMode = false;
    const rerunRes = await agent
      .post('/api/analyses')
      .set('Origin', APP_ORIGIN)
      .send({ repositoryUrl: 'https://github.com/acme/app' });
    expect(rerunRes.status).toBe(201);
    expect(rerunRes.body.data).toEqual({
      id: reportId,
      status: 'complete',
      cacheHit: false,
    });

    const treeCallsBeforeCacheHit = state.treeCalls;
    const blobCallsBeforeCacheHit = state.blobCalls;

    // 3. Subsequent scan at same complete SHA returns 200 cacheHit without fetching tree/blobs
    const cacheRes = await agent
      .post('/api/analyses')
      .set('Origin', APP_ORIGIN)
      .send({ repositoryUrl: 'https://github.com/acme/app.git/' });
    expect(cacheRes.status).toBe(200);
    expect(cacheRes.body.data).toEqual({
      id: reportId,
      status: 'complete',
      cacheHit: true,
    });
    expect(state.treeCalls).toBe(treeCallsBeforeCacheHit);
    expect(state.blobCalls).toBe(blobCallsBeforeCacheHit);

    // 4. Read full report -> no userId and no raw source text persisted
    const getRes = await agent.get(`/api/analyses/${reportId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.userId).toBeUndefined();
    expect(getRes.body.data.status).toBe('complete');
    expect(getRes.body.data.score.value).toBe(98); // 1 POSSIBLY_UNUSED_DEPENDENCY (-2)

    const rawDbDoc = await Analysis.findById(reportId).lean();
    expect(JSON.stringify(rawDbDoc)).not.toContain('export function greet');

    // 5. Unsupported repo at a new commit SHA -> persists status: 'unsupported' and null score
    state.commitSha = 'sha-commit-2';
    state.unsupportedMode = true;
    const unsupportedRes = await agent
      .post('/api/analyses')
      .set('Origin', APP_ORIGIN)
      .send({ repositoryUrl: 'https://github.com/acme/app' });
    expect(unsupportedRes.status).toBe(201);
    expect(unsupportedRes.body.data.status).toBe('unsupported');

    const unsupportedReport = await agent.get(`/api/analyses/${unsupportedRes.body.data.id}`);
    expect(unsupportedReport.status).toBe(200);
    expect(unsupportedReport.body.data.score.value).toBeNull();
    expect(unsupportedReport.body.data.score.provisional).toBe(true);
  });

  it('deduplicates concurrent identical scans, enforces busy lock, owner isolation, and deletion', async () => {
    const { state, githubFetchFn } = createRepoFetchController();
    state.delayMs = 20;

    const appBuilder = (oauthFetch) =>
      createApp({
        env: TEST_ENV,
        mongoClient: mongoose.connection.getClient(),
        isDatabaseReady: () => mongoose.connection.readyState === 1,
        serveClient: false,
        fetchFn: oauthFetch,
        githubFetchFn,
      });

    const alice = await loginAsUser(appBuilder, {
      id: 101,
      login: 'alice',
      avatar_url: 'https://avatars.githubusercontent.com/u/101',
    });

    // Duplicate concurrent scan requests share in-flight scan without creating duplicates
    const [firstReq, secondReq] = await Promise.all([
      alice.agent
        .post('/api/analyses')
        .set('Origin', APP_ORIGIN)
        .send({ repositoryUrl: 'https://github.com/acme/app' }),
      alice.agent
        .post('/api/analyses')
        .set('Origin', APP_ORIGIN)
        .send({ repositoryUrl: 'https://github.com/acme/app/' }),
    ]);

    expect([firstReq.status, secondReq.status].sort()).toEqual([200, 201]);
    expect(firstReq.body.data.id).toBe(secondReq.body.data.id);
    expect(await Analysis.countDocuments({})).toBe(1);

    // Concurrent scan on different repo while busy returns 429 ANALYSIS_BUSY
    state.delayMs = 60;
    state.commitSha = 'sha-commit-busy';
    const inFlightPromise = alice.agent
      .post('/api/analyses')
      .set('Origin', APP_ORIGIN)
      .send({ repositoryUrl: 'https://github.com/acme/app' })
      .then((res) => res);

    await new Promise((resolve) => setTimeout(resolve, 15));
    const busyRes = await alice.agent
      .post('/api/analyses')
      .set('Origin', APP_ORIGIN)
      .send({ repositoryUrl: 'https://github.com/acme/other' });
    expect(busyRes.status).toBe(429);
    expect(busyRes.body.error.code).toBe('ANALYSIS_BUSY');
    await inFlightPromise;

    // Owner isolation against second user
    state.delayMs = 0;
    const bob = await loginAsUser(
      (oauthFetch) =>
        createApp({
          env: TEST_ENV,
          mongoClient: mongoose.connection.getClient(),
          isDatabaseReady: () => mongoose.connection.readyState === 1,
          serveClient: false,
          fetchFn: oauthFetch,
          githubFetchFn,
        }),
      { id: 202, login: 'bob', avatar_url: 'https://avatars.githubusercontent.com/u/202' },
    );

    const aliceReportId = firstReq.body.data.id;
    expect((await bob.agent.get('/api/analyses')).body.data).toEqual({
      items: [],
      page: 1,
      limit: 10,
      total: 0,
    });
    expect((await bob.agent.get(`/api/analyses/${aliceReportId}`)).status).toBe(404);
    expect(
      (await bob.agent.delete(`/api/analyses/${aliceReportId}`).set('Origin', APP_ORIGIN)).status,
    ).toBe(404);

    // Alice paginated list + delete
    const aliceList = await alice.agent.get('/api/analyses?page=1&limit=1');
    expect(aliceList.status).toBe(200);
    expect(aliceList.body.data.total).toBe(2);
    expect(aliceList.body.data.items).toHaveLength(1);
    expect(aliceList.body.data.items[0].issues).toBeUndefined();

    const delRes = await alice.agent
      .delete(`/api/analyses/${aliceReportId}`)
      .set('Origin', APP_ORIGIN);
    expect(delRes.status).toBe(204);
    expect(delRes.text).toBe('');
    expect((await alice.agent.get(`/api/analyses/${aliceReportId}`)).status).toBe(404);
  });

  it('enforces saved-report and daily scan quotas and conservative BSON size cap with omitted count', async () => {
    const { state, githubFetchFn } = createRepoFetchController();
    const { agent } = await loginAsUser(
      (oauthFetch) =>
        createApp({
          env: TEST_ENV,
          mongoClient: mongoose.connection.getClient(),
          isDatabaseReady: () => mongoose.connection.readyState === 1,
          serveClient: false,
          fetchFn: oauthFetch,
          githubFetchFn,
          analysisLimits: {
            MAX_REPORTS_PER_USER: 2,
            DAILY_SCANS_PER_USER: 2,
          },
        }),
      { id: 303, login: 'carol', avatar_url: 'https://avatars.githubusercontent.com/u/303' },
    );

    state.commitSha = 'sha-1';
    expect(
      (
        await agent
          .post('/api/analyses')
          .set('Origin', APP_ORIGIN)
          .send({ repositoryUrl: 'https://github.com/acme/app' })
      ).status,
    ).toBe(201);

    state.commitSha = 'sha-2';
    expect(
      (
        await agent
          .post('/api/analyses')
          .set('Origin', APP_ORIGIN)
          .send({ repositoryUrl: 'https://github.com/acme/app' })
      ).status,
    ).toBe(201);

    state.commitSha = 'sha-3';
    const quotaHit = await agent
      .post('/api/analyses')
      .set('Origin', APP_ORIGIN)
      .send({ repositoryUrl: 'https://github.com/acme/app' });
    expect(quotaHit.status).toBe(429);
    expect(quotaHit.body.error.code).toBe('RATE_LIMITED');

    // Verify BSON cap preserves scoring deductions while recording exact omitted issue count
    const largeIssues = Array.from({ length: 40 }, (_, i) => ({
      id: `issue-${i}`,
      ruleId: 'UNUSED_IMPORT',
      severity: 'low',
      confidence: 'confirmed-pattern',
      title: 'Unused import binding',
      message: `Unused binding "b${i}" in src/file${i}.js`,
      path: `src/file${i}.js`,
      line: i + 1,
      evidence: 'x'.repeat(120),
      recommendation: 'Remove unused import.',
    }));

    const capped = enforceBsonReportCap(
      {
        coverage: { limitations: [] },
        graph: { unknownImports: [] },
        issues: largeIssues,
        score: { value: 80, deductions: [{ ruleId: 'UNUSED_IMPORT', count: 40, points: 20 }] },
      },
      3000,
    );

    expect(capped.issues.length).toBeLessThan(40);
    expect(capped.totalIssuesCount).toBe(40);
    expect(capped.issuesOmitted).toBe(40 - capped.issues.length);
    expect(capped.score.deductions[0].points).toBe(20);
    expect(capped.coverage.limitations.some((line) => line.includes('omitted'))).toBe(true);
  });
});
