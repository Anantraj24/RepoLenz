import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createSessionMiddleware } from '../../src/config/session.js';
import { User } from '../../src/models/User.js';
import { sanitizeGitHubAvatarUrl } from '../../src/services/auth.service.js';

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

function createMockOAuthFetch(profileOverrides = {}) {
  const calls = [];
  const fetchFn = async (url, init = {}) => {
    calls.push({ url, init });

    if (url === 'https://github.com/login/oauth/access_token') {
      const parsedBody = JSON.parse(init.body);
      return {
        ok: true,
        status: 200,
        type: 'basic',
        json: async () => ({
          access_token: 'gho_mock_secret_token_never_store',
          token_type: 'bearer',
          echo_verifier: parsedBody.code_verifier,
        }),
      };
    }

    if (url === 'https://api.github.com/user') {
      return {
        ok: true,
        status: 200,
        type: 'basic',
        json: async () => ({
          id: 583231,
          login: 'octocat',
          avatar_url: 'https://avatars.githubusercontent.com/u/583231?v=4',
          ...profileOverrides,
        }),
      };
    }

    throw new Error(`Unexpected outbound URL in OAuth test: ${url}`);
  };

  return { fetchFn, calls };
}

function buildTestApp(fetchFn) {
  return createApp({
    env: TEST_ENV,
    mongoClient: mongoose.connection.getClient(),
    isDatabaseReady: () => mongoose.connection.readyState === 1,
    serveClient: false,
    fetchFn,
  });
}

function extractSid(setCookieHeaders) {
  const list = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders];
  const cookieHeader = list.find(
    (item) => typeof item === 'string' && item.startsWith('repolens.sid='),
  );
  if (!cookieHeader) {
    return null;
  }
  return cookieHeader.split(';')[0];
}

describe('P1 GitHub OAuth, sessions, and security', () => {
  it('rejects unauthenticated requests to GET /api/auth/me with 401', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('enforces exact APP_ORIGIN on mutating logout requests', async () => {
    const app = buildTestApp();

    const noOrigin = await request(app).post('/api/auth/logout');
    expect(noOrigin.status).toBe(403);
    expect(noOrigin.body.error.code).toBe('ORIGIN_FORBIDDEN');

    const badOrigin = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'https://evil.example');
    expect(badOrigin.status).toBe(403);
    expect(badOrigin.body.error.code).toBe('ORIGIN_FORBIDDEN');

    const unauthWithOrigin = await request(app).post('/api/auth/logout').set('Origin', APP_ORIGIN);
    expect(unauthWithOrigin.status).toBe(401);
    expect(unauthWithOrigin.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('completes OAuth PKCE flow, regenerates session, blocks replay, and logs out cleanly', async () => {
    const { fetchFn, calls } = createMockOAuthFetch();
    const app = buildTestApp(fetchFn);
    const agent = request.agent(app);

    const startRes = await agent.get('/api/auth/github?next=https://evil.example');
    expect(startRes.status).toBe(302);

    const authorizeUrl = new URL(startRes.headers.location);
    expect(authorizeUrl.origin).toBe('https://github.com');
    expect(authorizeUrl.pathname).toBe('/login/oauth/authorize');
    expect(authorizeUrl.searchParams.get('client_id')).toBe(TEST_ENV.GITHUB_CLIENT_ID);
    expect(authorizeUrl.searchParams.get('redirect_uri')).toBe(TEST_ENV.GITHUB_CALLBACK_URL);
    expect(authorizeUrl.searchParams.get('scope')).toBeNull();
    expect(authorizeUrl.searchParams.get('code_challenge_method')).toBe('S256');
    expect(authorizeUrl.searchParams.get('code_challenge')).toBeTruthy();

    const preLoginCookies = startRes.headers['set-cookie'];
    const preLoginSid = extractSid(preLoginCookies);
    expect(preLoginSid).toBeTruthy();
    expect(preLoginCookies.join(';')).toContain('HttpOnly');
    expect(preLoginCookies.join(';')).toContain('SameSite=Lax');

    const state = authorizeUrl.searchParams.get('state');
    const callbackRes = await agent.get(
      `/api/auth/github/callback?code=temp_oauth_code&state=${encodeURIComponent(state)}&redirect=https://evil.example`,
    );

    expect(callbackRes.status).toBe(302);
    expect(callbackRes.headers.location).toBe('/dashboard');

    const postLoginSid = extractSid(callbackRes.headers['set-cookie']);
    expect(postLoginSid).toBeTruthy();
    expect(postLoginSid).not.toBe(preLoginSid);

    // Verify PKCE code_verifier was forwarded and token never persisted on User document
    const tokenCallBody = JSON.parse(calls[0].init.body);
    expect(typeof tokenCallBody.code_verifier).toBe('string');
    expect(tokenCallBody.code_verifier.length).toBeGreaterThanOrEqual(32);

    const userInDb = await User.findOne({ githubId: '583231' }).lean();
    expect(userInDb).toBeTruthy();
    expect(userInDb.githubLogin).toBe('octocat');
    expect(JSON.stringify(userInDb)).not.toContain('gho_mock_secret_token_never_store');

    const sessionCount = await mongoose.connection.db.collection('sessions').countDocuments();
    expect(sessionCount).toBe(1);

    // Authenticated /api/auth/me works
    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body).toEqual({
      data: {
        id: String(userInDb._id),
        githubLogin: 'octocat',
        avatarUrl: 'https://avatars.githubusercontent.com/u/583231?v=4',
      },
    });

    // Replaying the same OAuth state/code is rejected and never creates a second login
    const replayRes = await agent.get(
      `/api/auth/github/callback?code=temp_oauth_code&state=${encodeURIComponent(state)}`,
    );
    expect(replayRes.status).toBe(302);
    expect(replayRes.headers.location).toBe('/login?error=invalid_state');

    // Old pre-login session cookie is invalidated by session regeneration
    const staleRes = await request(app).get('/api/auth/me').set('Cookie', preLoginSid);
    expect(staleRes.status).toBe(401);

    // Logout with exact origin destroys session and clears cookie
    const logoutRes = await agent.post('/api/auth/logout').set('Origin', APP_ORIGIN);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body).toEqual({ data: { ok: true } });

    const meAfterLogout = await agent.get('/api/auth/me');
    expect(meAfterLogout.status).toBe(401);
  });

  it('rejects mismatched or missing OAuth state safely', async () => {
    const { fetchFn, calls } = createMockOAuthFetch();
    const app = buildTestApp(fetchFn);
    const agent = request.agent(app);

    await agent.get('/api/auth/github');

    const badStateRes = await agent.get('/api/auth/github/callback?code=abc&state=wrong-state');
    expect(badStateRes.status).toBe(302);
    expect(badStateRes.headers.location).toBe('/login?error=invalid_state');
    expect(calls).toHaveLength(0);

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(401);
  });

  it('sanitizes untrusted avatar URLs and enforces production session guards', async () => {
    expect(sanitizeGitHubAvatarUrl('https://avatars.githubusercontent.com/u/1?v=4')).toBe(
      'https://avatars.githubusercontent.com/u/1?v=4',
    );
    expect(sanitizeGitHubAvatarUrl('http://avatars.githubusercontent.com/u/1')).toBe('');
    expect(sanitizeGitHubAvatarUrl('https://evil.example/avatar.png')).toBe('');
    expect(sanitizeGitHubAvatarUrl('javascript:alert(1)')).toBe('');

    const { fetchFn } = createMockOAuthFetch({
      avatar_url: 'https://evil.example/tracker.png',
    });
    const app = buildTestApp(fetchFn);
    const agent = request.agent(app);

    const startRes = await agent.get('/api/auth/github');
    const state = new URL(startRes.headers.location).searchParams.get('state');
    await agent.get(`/api/auth/github/callback?code=code2&state=${encodeURIComponent(state)}`);

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.avatarUrl).toBe('');

    expect(() =>
      createSessionMiddleware({
        nodeEnv: 'production',
        sessionSecret: 'short',
        mongoUrl: TEST_ENV.MONGODB_URI,
      }),
    ).toThrow(/SESSION_SECRET/);

    expect(() =>
      createSessionMiddleware({
        nodeEnv: 'production',
        sessionSecret: TEST_ENV.SESSION_SECRET,
      }),
    ).toThrow(/Mongo-backed session store/);
  });
});
