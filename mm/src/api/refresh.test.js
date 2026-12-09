import axios from 'axios';
import { refreshTokens, withAuthRetry } from './refresh';

jest.mock('axios');

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});

describe('refreshTokens', () => {
  it('throws when there is no refresh token available anywhere', async () => {
    await expect(refreshTokens()).rejects.toThrow(/No refresh token/i);
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('uses an explicitly-passed refresh token over localStorage', async () => {
    localStorage.setItem('mm_refreshToken', 'stored-token');
    axios.post.mockResolvedValue({ data: { accessToken: 'a', refreshToken: 'b' } });

    await refreshTokens('explicit-token');

    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('refresh.php'),
      { refreshToken: 'explicit-token' },
      expect.anything()
    );
  });

  it('writes the new access/refresh tokens and a fresh timestamp to localStorage', async () => {
    axios.post.mockResolvedValue({ data: { accessToken: 'new-acc', refreshToken: 'new-ref' } });
    const before = Date.now();

    await refreshTokens('rt');

    expect(localStorage.getItem('mm_accessToken')).toBe('new-acc');
    expect(localStorage.getItem('mm_refreshToken')).toBe('new-ref');
    expect(Number(localStorage.getItem('mm_accessTokenCreatedAt'))).toBeGreaterThanOrEqual(before);
  });

  it('accepts PascalCase response fields (AccessToken/RenewalToken)', async () => {
    axios.post.mockResolvedValue({ data: { AccessToken: 'pa', RenewalToken: 'pr' } });
    const data = await refreshTokens('rt');
    expect(data.AccessToken).toBe('pa');
    expect(localStorage.getItem('mm_accessToken')).toBe('pa');
  });

  it('throws when the backend omits either token', async () => {
    axios.post.mockResolvedValue({ data: { accessToken: 'only-access' } });
    await expect(refreshTokens('rt')).rejects.toThrow(/did not return new tokens/i);
  });
});

describe('withAuthRetry', () => {
  it('returns the result directly when the request succeeds on the first try', async () => {
    const requestFn = jest.fn().mockResolvedValue('ok');
    await expect(withAuthRetry(requestFn)).resolves.toBe('ok');
    expect(requestFn).toHaveBeenCalledTimes(1);
  });

  it('re-throws non-401 errors without retrying', async () => {
    const requestFn = jest.fn().mockRejectedValue({ response: { status: 500 } });
    await expect(withAuthRetry(requestFn)).rejects.toEqual({ response: { status: 500 } });
    expect(requestFn).toHaveBeenCalledTimes(1);
  });

  it('refreshes tokens and retries exactly once on a 401', async () => {
    localStorage.setItem('mm_refreshToken', 'rt');
    axios.post.mockResolvedValue({ data: { accessToken: 'a2', refreshToken: 'r2' } });

    const requestFn = jest.fn()
      .mockRejectedValueOnce({ response: { status: 401 } })
      .mockResolvedValueOnce('ok-after-retry');

    const result = await withAuthRetry(requestFn);

    expect(result).toBe('ok-after-retry');
    expect(requestFn).toHaveBeenCalledTimes(2);
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it('propagates a second failure after the retry (does not loop forever)', async () => {
    localStorage.setItem('mm_refreshToken', 'rt');
    axios.post.mockResolvedValue({ data: { accessToken: 'a2', refreshToken: 'r2' } });

    const requestFn = jest.fn().mockRejectedValue({ response: { status: 401 } });

    await expect(withAuthRetry(requestFn)).rejects.toEqual({ response: { status: 401 } });
    expect(requestFn).toHaveBeenCalledTimes(2);
  });
});
