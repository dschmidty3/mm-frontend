// mm/src/utils/auth.js

const ACCESS_KEY = 'mm_accessToken';
const REFRESH_KEY = 'mm_refreshToken';
const USER_ID_KEY = 'mm_userId';

export function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY) || '';
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY) || '';
}

export function getUserId() {
  return localStorage.getItem(USER_ID_KEY) || '';
}

export function isSignedIn() {
  return !!getAccessToken();
}

/**
 * Call this after successful login
 * expected response:
 *   { userId, accessToken, refreshToken }
 */
export function saveAuth({ userId, accessToken, refreshToken }) {
  if (userId != null) localStorage.setItem(USER_ID_KEY, String(userId));
  if (accessToken) localStorage.setItem(ACCESS_KEY, String(accessToken));
  if (refreshToken) localStorage.setItem(REFRESH_KEY, String(refreshToken));

  // Let the app header react immediately
  window.dispatchEvent(new Event('mm_auth_changed'));
}

export function clearAuth() {
  localStorage.removeItem(USER_ID_KEY);
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);

  window.dispatchEvent(new Event('mm_auth_changed'));
}
