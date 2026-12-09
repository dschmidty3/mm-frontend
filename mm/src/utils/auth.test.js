import { refreshTokens } from '../api/refresh';
import {
  getAccessToken,
  getRefreshToken,
  getUserId,
  getUserEmail,
  getUserName,
  getDisplayName,
  isSignedIn,
  saveAuth,
  clearAuth,
} from './auth';

jest.mock('../api/refresh');

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});

describe('saveAuth / clearAuth / isSignedIn', () => {
  it('isSignedIn is false before anything is saved', () => {
    expect(isSignedIn()).toBe(false);
  });

  it('saveAuth persists all provided fields and isSignedIn becomes true', () => {
    saveAuth({ userId: 'u1', accessToken: 'acc1', refreshToken: 'ref1', email: 'a@b.com', name: 'Jane' });
    expect(isSignedIn()).toBe(true);
    expect(getUserId()).toBe('u1');
    expect(getRefreshToken()).toBe('ref1');
    expect(getUserEmail()).toBe('a@b.com');
    expect(getUserName()).toBe('Jane');
  });

  it('saveAuth dispatches an mm_auth_changed event', () => {
    const handler = jest.fn();
    window.addEventListener('mm_auth_changed', handler);
    saveAuth({ accessToken: 'acc1' });
    expect(handler).toHaveBeenCalledTimes(1);
    window.removeEventListener('mm_auth_changed', handler);
  });

  it('saveAuth tolerates missing optional fields (no name)', () => {
    saveAuth({ userId: 'u1', accessToken: 'acc1' });
    expect(getUserName()).toBe('');
  });

  it('clearAuth removes everything and isSignedIn becomes false', () => {
    saveAuth({ userId: 'u1', accessToken: 'acc1', refreshToken: 'ref1', email: 'a@b.com', name: 'Jane' });
    clearAuth();
    expect(isSignedIn()).toBe(false);
    expect(getUserId()).toBe('');
    expect(getUserEmail()).toBe('');
    expect(getUserName()).toBe('');
  });

  it('clearAuth dispatches mm_auth_changed too', () => {
    const handler = jest.fn();
    window.addEventListener('mm_auth_changed', handler);
    clearAuth();
    expect(handler).toHaveBeenCalledTimes(1);
    window.removeEventListener('mm_auth_changed', handler);
  });
});

describe('getDisplayName', () => {
  it('prefers the stored name', () => {
    saveAuth({ name: 'Jane Doe', email: 'a@b.com', userId: 'u1', accessToken: 'x' });
    expect(getDisplayName()).toBe('Jane Doe');
  });

  it('falls back to email when no name is set', () => {
    saveAuth({ email: 'a@b.com', userId: 'u1', accessToken: 'x' });
    expect(getDisplayName()).toBe('a@b.com');
  });

  it('falls back to a shortened userId when neither name nor email is set', () => {
    saveAuth({ userId: 'abcdefghijklmnop', accessToken: 'x' });
    expect(getDisplayName()).toBe('abcdef…mnop');
  });

  it('returns "Account" when nothing at all is stored', () => {
    expect(getDisplayName()).toBe('Account');
  });
});

describe('getAccessToken', () => {
  it('returns "" when no token is stored', async () => {
    expect(await getAccessToken()).toBe('');
    expect(refreshTokens).not.toHaveBeenCalled();
  });

  it('returns the stored token unchanged when it is fresh (just created)', async () => {
    saveAuth({ accessToken: 'fresh-token' });
    expect(await getAccessToken()).toBe('fresh-token');
    expect(refreshTokens).not.toHaveBeenCalled();
  });

  it('refreshes when the token is older than 15 minutes', async () => {
    localStorage.setItem('mm_accessToken', 'stale-token');
    localStorage.setItem('mm_accessTokenCreatedAt', String(Date.now() - 16 * 60 * 1000));
    refreshTokens.mockResolvedValue({ accessToken: 'new-token', refreshToken: 'new-refresh' });

    const token = await getAccessToken();

    expect(refreshTokens).toHaveBeenCalledTimes(1);
    expect(token).toBe('new-token');
    expect(localStorage.getItem('mm_accessToken')).toBe('new-token');
    expect(localStorage.getItem('mm_refreshToken')).toBe('new-refresh');
  });

  it('refreshes when there is no creation timestamp at all', async () => {
    localStorage.setItem('mm_accessToken', 'stale-token');
    refreshTokens.mockResolvedValue({ accessToken: 'new-token' });

    await getAccessToken();
    expect(refreshTokens).toHaveBeenCalledTimes(1);
  });

  it('accepts PascalCase response fields (AccessToken/RenewalToken)', async () => {
    localStorage.setItem('mm_accessToken', 'stale-token');
    localStorage.setItem('mm_accessTokenCreatedAt', String(Date.now() - 16 * 60 * 1000));
    refreshTokens.mockResolvedValue({ AccessToken: 'pascal-token', RenewalToken: 'pascal-refresh' });

    const token = await getAccessToken();
    expect(token).toBe('pascal-token');
    expect(localStorage.getItem('mm_refreshToken')).toBe('pascal-refresh');
  });

  it('clears auth and returns "" when the refresh call fails', async () => {
    localStorage.setItem('mm_accessToken', 'stale-token');
    localStorage.setItem('mm_accessTokenCreatedAt', String(Date.now() - 16 * 60 * 1000));
    refreshTokens.mockRejectedValue(new Error('refresh failed'));

    const token = await getAccessToken();

    expect(token).toBe('');
    expect(isSignedIn()).toBe(false);
  });
});
