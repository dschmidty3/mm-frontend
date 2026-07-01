// mm/src/utils/tokenStore.js
// Lightweight alternative to auth.js for just retrieving a fresh access token.
// Note: the primary token-retrieval logic lives in auth.getAccessToken() which is more complete.
// This module is a simpler version used in places that only need a valid token string.
import { refreshTokens } from '../api/refresh';

// localStorage key names matching those used in auth.js
const ACCESS_KEY = 'mm_accessToken';
const ACCESS_CREATED_KEY = 'mm_accessTokenCreatedAt';

// Tokens older than 15 minutes are considered stale and need a refresh
const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Returns a valid access token, refreshing it if it is older than 15 minutes.
// Input: none (reads localStorage directly)
// Output: fresh access token string, or '' if not signed in
export async function getFreshAccessToken() {
  const token = localStorage.getItem(ACCESS_KEY) || '';
  if (!token) return '';

  const createdAtRaw = localStorage.getItem(ACCESS_CREATED_KEY);
  const createdAt = createdAtRaw ? Number(createdAtRaw) : 0;

  // If no timestamp is stored or the token is older than 15 min, hit the refresh endpoint
  const isStale = !createdAtRaw || (Date.now() - createdAt) > FIFTEEN_MINUTES;
  if (!isStale) return token;

  const refreshed = await refreshTokens();
  return refreshed.accessToken || '';
}
