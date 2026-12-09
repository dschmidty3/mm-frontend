import axios from 'axios';

jest.mock('axios');

const ORIGINAL_ENV = process.env.REACT_APP_API_BASE_URL;

afterEach(() => {
  process.env.REACT_APP_API_BASE_URL = ORIGINAL_ENV;
  jest.resetModules();
  jest.clearAllMocks();
});

describe('createCheckoutSession — dev mock path (no REACT_APP_API_BASE_URL)', () => {
  it('resolves a mock checkoutUrl derived from the payload\'s successUrl', async () => {
    delete process.env.REACT_APP_API_BASE_URL;
    const { createCheckoutSession } = require('./checkout');

    const resp = await createCheckoutSession({ successUrl: `${window.location.origin}/workflow/payment/success` });

    expect(resp.data.mock).toBe(true);
    expect(resp.data.checkoutUrl).toContain('/workflow/payment/success');
    expect(resp.data.checkoutUrl).toContain('mockSession=1');
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('echoes the submitted payload back on the mock response', async () => {
    delete process.env.REACT_APP_API_BASE_URL;
    const { createCheckoutSession } = require('./checkout');

    const resp = await createCheckoutSession({ packageId: 'standard', amount: 99 });
    expect(resp.data.received).toEqual({ packageId: 'standard', amount: 99 });
  });
});

describe('createCheckoutSession — real backend path', () => {
  it('POSTs to {API_BASE}/checkout and returns the axios response', async () => {
    process.env.REACT_APP_API_BASE_URL = 'https://api.test';
    jest.resetModules();
    const { createCheckoutSession } = require('./checkout');
    // jest.resetModules() gives `./checkout` a fresh 'axios' mock instance —
    // re-require it here too so assertions target the same instance it uses.
    const freshAxios = require('axios');

    freshAxios.post.mockResolvedValue({ data: { checkoutUrl: 'https://stripe.test/session' } });

    const resp = await createCheckoutSession({ packageId: 'standard' });

    expect(freshAxios.post).toHaveBeenCalledWith(
      'https://api.test/checkout',
      { packageId: 'standard' },
      expect.objectContaining({ headers: { 'Content-Type': 'application/json' } })
    );
    expect(resp.data.checkoutUrl).toBe('https://stripe.test/session');
  });
});
