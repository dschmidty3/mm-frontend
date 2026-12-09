import { refreshTokens } from '../api/refresh';
import { getFreshAccessToken } from './tokenStore';

jest.mock('../api/refresh');

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});

describe('getFreshAccessToken', () => {
  it('returns "" when signed out', async () => {
    expect(await getFreshAccessToken()).toBe('');
    expect(refreshTokens).not.toHaveBeenCalled();
  });

  it('returns the stored token when fresh', async () => {
    localStorage.setItem('mm_accessToken', 'tok');
    localStorage.setItem('mm_accessTokenCreatedAt', String(Date.now()));
    expect(await getFreshAccessToken()).toBe('tok');
    expect(refreshTokens).not.toHaveBeenCalled();
  });

  it('refreshes a stale token and returns the new access token', async () => {
    localStorage.setItem('mm_accessToken', 'stale');
    localStorage.setItem('mm_accessTokenCreatedAt', String(Date.now() - 16 * 60 * 1000));
    refreshTokens.mockResolvedValue({ accessToken: 'new-tok' });

    expect(await getFreshAccessToken()).toBe('new-tok');
    expect(refreshTokens).toHaveBeenCalledTimes(1);
  });

  it('returns "" if the refresh response has no accessToken field', async () => {
    localStorage.setItem('mm_accessToken', 'stale');
    localStorage.setItem('mm_accessTokenCreatedAt', String(Date.now() - 16 * 60 * 1000));
    refreshTokens.mockResolvedValue({});

    expect(await getFreshAccessToken()).toBe('');
  });
});
