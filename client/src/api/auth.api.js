import { ApiError, httpGet, httpPost } from './http.js';

export const GITHUB_AUTH_PATH = '/api/auth/github';

export async function fetchCurrentUser() {
  try {
    return await httpGet('/auth/me');
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return null;
    }
    throw err;
  }
}

export function logoutUser() {
  return httpPost('/auth/logout');
}
