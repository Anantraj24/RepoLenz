import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { parseEnv } from '../../src/config/env.js';

describe('P0 health, error envelopes, and env configuration', () => {
  it('returns 200 { data: { status: "ok" } } from GET /api/health when DB is ready', async () => {
    const app = createApp({
      nodeEnv: 'test',
      isDatabaseReady: () => true,
      serveClient: false,
    });

    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { status: 'ok' } });
  });

  it('returns 503 error envelope from GET /api/health when DB is not ready', async () => {
    const app = createApp({
      nodeEnv: 'test',
      isDatabaseReady: () => false,
      serveClient: false,
    });

    const response = await request(app).get('/api/health');
    expect(response.status).toBe(503);
    expect(response.body.error).toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database connection is not ready.',
    });
    expect(typeof response.body.error.requestId).toBe('string');
  });

  it('returns JSON 404 for unknown /api routes without serving HTML', async () => {
    const app = createApp({
      nodeEnv: 'test',
      isDatabaseReady: () => true,
      serveClient: false,
    });

    const response = await request(app).get('/api/nonexistent');
    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects malformed JSON and payloads exceeding 16 KiB', async () => {
    const app = createApp({
      nodeEnv: 'test',
      isDatabaseReady: () => true,
      serveClient: false,
    });

    const badJson = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error.code).toBe('INVALID_JSON');

    const oversized = await request(app)
      .post('/api/health')
      .send({ pad: 'a'.repeat(20 * 1024) });
    expect(oversized.status).toBe(413);
    expect(oversized.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('serves Express 5 SPA fallback for non-API paths while keeping JSON 404 on /api', async () => {
    const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'repolenz-dist-'));
    try {
      fs.writeFileSync(
        path.join(tmpDist, 'index.html'),
        '<!doctype html><html><body>OK</body></html>',
      );
      const app = createApp({
        nodeEnv: 'production',
        isDatabaseReady: () => true,
        sessionMiddleware: (_req, _res, next) => next(),
        clientDistDir: tmpDist,
        serveClient: true,
      });

      const spaRes = await request(app).get('/dashboard/reports/123');
      expect(spaRes.status).toBe(200);
      expect(spaRes.headers['content-type']).toMatch(/text\/html/);
      expect(spaRes.text).toContain('OK');

      const apiRes = await request(app).get('/api/missing');
      expect(apiRes.status).toBe(404);
      expect(apiRes.headers['content-type']).toMatch(/application\/json/);
      expect(apiRes.body.error.code).toBe('NOT_FOUND');
    } finally {
      fs.rmSync(tmpDist, { recursive: true, force: true });
    }
  });

  it('validates development defaults and enforces production secrets', () => {
    const devEnv = parseEnv({ NODE_ENV: 'development' });
    expect(devEnv.PORT).toBe(5000);
    expect(devEnv.APP_ORIGIN).toBe('http://localhost:5173');

    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        SESSION_SECRET: 'too-short',
      }),
    ).toThrow(/SESSION_SECRET/);

    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        APP_ORIGIN: 'https://repolenz.onrender.com',
        GITHUB_CALLBACK_URL: 'https://repolenz.onrender.com/api/auth/github/callback',
      }),
    ).toThrow(/MONGODB_URI/);
  });
});
