// mm/src/utils/auth.js
import { refreshTokens } from '../api/refresh';

const ACCESS_KEY = 'mm_accessToken';
const REFRESH_KEY = 'mm_refreshToken';
const USER_ID_KEY = 'mm_userId';
const EMAIL_KEY = 'mm_email';
const ACCESS_CREATED_KEY = 'mm_accessTokenCreatedAt';

const FIFTEEN_MINUTES = 15 * 60 * 1000;

/**
 * Global source-of-truth token getter:
 * - returns current access token if fresh
 * - refreshes if older than 15 minutes
 * - on refresh failure, clears auth and returns ''
 */
export async function getAccessToken() {
  const accessToken = localStorage.getItem(ACCESS_KEY) || '';
  if (!accessToken) return '';

  const createdAtRaw = localStorage.getItem(ACCESS_CREATED_KEY);
  const createdAt = createdAtRaw ? Number(createdAtRaw) : 0;

  const isStale = !createdAtRaw || (Date.now() - createdAt) > FIFTEEN_MINUTES;
  if (!isStale) return accessToken;

  try {
    console.log('Access token older than 15 minutes — refreshing...');
    const refreshed = await refreshTokens();
    const newAccessToken = refreshed?.accessToken || refreshed?.AccessToken || '';
    if (!newAccessToken) throw new Error('refreshTokens did not return accessToken');
    return newAccessToken;
  } catch (e) {
    console.error('Token refresh failed. Clearing auth.', e);
    clearAuth();
    return '';
  }
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY) || '';
}

export function getUserId() {
  return localStorage.getItem(USER_ID_KEY) || '';
}

export function getUserEmail() {
  return localStorage.getItem(EMAIL_KEY) || '';
}

export function isSignedIn() {
  // NOTE: this is a cheap check; real calls should use getAccessToken() which can refresh
  return !!(localStorage.getItem(ACCESS_KEY) || '');
}

export function saveAuth({ userId, accessToken, refreshToken, email }) {
  if (userId != null) localStorage.setItem(USER_ID_KEY, String(userId));

  if (accessToken) {
    localStorage.setItem(ACCESS_KEY, String(accessToken));
    localStorage.setItem(ACCESS_CREATED_KEY, Date.now().toString());
  }

  if (refreshToken) localStorage.setItem(REFRESH_KEY, String(refreshToken));
  if (email) localStorage.setItem(EMAIL_KEY, String(email));

  window.dispatchEvent(new Event('mm_auth_changed'));
}

export function clearAuth() {
  localStorage.removeItem(USER_ID_KEY);
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(EMAIL_KEY);
  localStorage.removeItem(ACCESS_CREATED_KEY);

  window.dispatchEvent(new Event('mm_auth_changed'));
}
