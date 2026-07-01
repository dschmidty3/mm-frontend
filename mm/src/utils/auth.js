// mm/src/utils/auth.js
// Centralised auth helpers used across api/, pages/, and components/.
// Persists tokens and user info in localStorage; exposes typed getters and saveAuth/clearAuth.
import { refreshTokens } from '../api/refresh';

// localStorage key names — prefixed with "mm_" to avoid collisions with other apps
const ACCESS_KEY = 'mm_accessToken';
const REFRESH_KEY = 'mm_refreshToken';
const USER_ID_KEY = 'mm_userId';
const EMAIL_KEY = 'mm_email';

// New (optional) name storage
const NAME_KEY = 'mm_name';

// Tracks when the access token was issued so we know when to proactively refresh
const ACCESS_CREATED_KEY = 'mm_accessTokenCreatedAt';
// Access tokens expire after 15 minutes; we refresh before any API call that detects staleness
const FIFTEEN_MINUTES = 15 * 60 * 1000;

/**
 * Returns a valid access token.
 * - If older than 15 minutes, refreshes using refresh token.
 * - If refresh fails, clears auth.
 */
export async function getAccessToken() {
  const accessToken = localStorage.getItem(ACCESS_KEY) || '';
  if (!accessToken) return '';

  const createdAtRaw = localStorage.getItem(ACCESS_CREATED_KEY);
  const createdAt = createdAtRaw ? Number(createdAtRaw) : 0;

  const isStale = !createdAtRaw || Date.now() - createdAt > FIFTEEN_MINUTES;
  if (!isStale) return accessToken;

  try {
    console.log('🔄 Access token older than 15 minutes — refreshing...');
    const data = await refreshTokens(); // refreshTokens reads refresh token from LS
    const newAccess = data?.accessToken || data?.AccessToken || '';
    const newRefresh = data?.refreshToken || data?.RenewalToken || '';

    if (newAccess) {
      localStorage.setItem(ACCESS_KEY, String(newAccess));
      localStorage.setItem(ACCESS_CREATED_KEY, Date.now().toString());
    }
    if (newRefresh) {
      localStorage.setItem(REFRESH_KEY, String(newRefresh));
    }

    console.log('Token refreshed');
    return newAccess || '';
  } catch (e) {
    console.error('Token refresh failed. Clearing auth.', e);
    clearAuth();
    return '';
  }
}

// Returns the raw refresh token string; used by refreshTokens() in api/refresh.js
export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY) || '';
}

// Returns the stored user ID string; displayed on the Account page
export function getUserId() {
  return localStorage.getItem(USER_ID_KEY) || '';
}

// Returns the user's email from localStorage; used to auto-fill the delivery email field
export function getUserEmail() {
  return localStorage.getItem(EMAIL_KEY) || '';
}

// Returns the user's display name if provided at registration
export function getUserName() {
  return localStorage.getItem(NAME_KEY) || '';
}

/**
 * Best display label for UI:
 * - name if available
 * - else email
 * - else shortened userId
 */
export function getDisplayName() {
  const name = (getUserName() || '').trim();
  if (name) return name;

  const email = (getUserEmail() || '').trim();
  if (email) return email;

  const uid = (getUserId() || '').trim();
  if (!uid) return 'Account';
  return uid.length > 10 ? `${uid.slice(0, 6)}…${uid.slice(-4)}` : uid;
}

// Quick boolean check used throughout to gate features and redirect unauthenticated users
export function isSignedIn() {
  return !!(localStorage.getItem(ACCESS_KEY) || '');
}

/**
 * Save auth tokens + user info.
 * Note: name is optional; if you don’t have it yet, pass nothing.
 */
export function saveAuth({ userId, accessToken, refreshToken, email, name }) {
  if (userId != null) localStorage.setItem(USER_ID_KEY, String(userId));

  if (accessToken) {
    localStorage.setItem(ACCESS_KEY, String(accessToken));
    localStorage.setItem(ACCESS_CREATED_KEY, Date.now().toString());
  }

  if (refreshToken) localStorage.setItem(REFRESH_KEY, String(refreshToken));
  if (email) localStorage.setItem(EMAIL_KEY, String(email));

  // Optional (won’t break anything if not provided)
  if (name) localStorage.setItem(NAME_KEY, String(name));

  window.dispatchEvent(new Event('mm_auth_changed'));
}

// Remove all auth data from localStorage and dispatch mm_auth_changed so the navbar updates
export function clearAuth() {
  localStorage.removeItem(USER_ID_KEY);
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(EMAIL_KEY);
  localStorage.removeItem(NAME_KEY);
  localStorage.removeItem(ACCESS_CREATED_KEY);

  window.dispatchEvent(new Event('mm_auth_changed'));
}
