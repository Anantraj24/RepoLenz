import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_ENV_PATH = path.resolve(__dirname, '../../..', '.env');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    APP_ORIGIN: z.string().url().default('http://localhost:5173'),
    MONGODB_URI: z.string().trim().default(''),
    SESSION_SECRET: z.string().default(''),
    GITHUB_CLIENT_ID: z.string().trim().default(''),
    GITHUB_CLIENT_SECRET: z.string().trim().default(''),
    GITHUB_CALLBACK_URL: z.string().url().default('http://localhost:5173/api/auth/github/callback'),
    GITHUB_API_TOKEN: z.string().trim().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.SESSION_SECRET && data.SESSION_SECRET.length < 32) {
      ctx.addIssue({
        code: 'custom',
        path: ['SESSION_SECRET'],
        message: 'SESSION_SECRET must be at least 32 characters long.',
      });
    }

    if (data.NODE_ENV === 'production') {
      if (!data.MONGODB_URI) {
        ctx.addIssue({
          code: 'custom',
          path: ['MONGODB_URI'],
          message: 'MONGODB_URI is required in production.',
        });
      }
      if (!data.SESSION_SECRET || data.SESSION_SECRET.length < 32) {
        ctx.addIssue({
          code: 'custom',
          path: ['SESSION_SECRET'],
          message: 'SESSION_SECRET (>= 32 characters) is required in production.',
        });
      }
      if (!data.GITHUB_CLIENT_ID) {
        ctx.addIssue({
          code: 'custom',
          path: ['GITHUB_CLIENT_ID'],
          message: 'GITHUB_CLIENT_ID is required in production.',
        });
      }
      if (!data.GITHUB_CLIENT_SECRET) {
        ctx.addIssue({
          code: 'custom',
          path: ['GITHUB_CLIENT_SECRET'],
          message: 'GITHUB_CLIENT_SECRET is required in production.',
        });
      }
      const appOrigin = new URL(data.APP_ORIGIN).origin;
      const callbackOrigin = new URL(data.GITHUB_CALLBACK_URL).origin;
      if (appOrigin !== callbackOrigin) {
        ctx.addIssue({
          code: 'custom',
          path: ['GITHUB_CALLBACK_URL'],
          message: 'GITHUB_CALLBACK_URL origin must match APP_ORIGIN in production.',
        });
      }
    }
  });

export function parseEnv(rawEnv = process.env) {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return result.data;
}

export function loadEnv(options = {}) {
  const envPath = options.envPath ?? ROOT_ENV_PATH;
  const rawEnv = options.rawEnv ?? process.env;

  if (!options.rawEnv && rawEnv.NODE_ENV !== 'production' && fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, quiet: true });
  }

  return parseEnv(rawEnv);
}
