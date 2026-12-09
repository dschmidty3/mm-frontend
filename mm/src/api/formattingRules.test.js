import axios from 'axios';
import { getAmazonFormattingRules } from './formattingRules';
import { getDefaultFormattingRules } from '../utils/kdpDefaults';

jest.mock('axios');

beforeEach(() => jest.clearAllMocks());

describe('getAmazonFormattingRules', () => {
  it('falls back to local KDP defaults when the backend call fails', async () => {
    axios.get.mockRejectedValue(new Error('network error'));

    const rules = await getAmazonFormattingRules({ trim: '6x9', pageCount: 100 });

    expect(rules.source).toBe('default');
    expect(rules).toEqual(getDefaultFormattingRules({ trim: '6x9', pageCount: 100, hasBleed: false }));
  });

  it('falls back to defaults when the backend response has no recognizable rules shape', async () => {
    axios.get.mockResolvedValue({ data: { success: true, unrelated: 'stuff' } });

    const rules = await getAmazonFormattingRules({ trim: '6x9', pageCount: 100 });
    expect(rules.source).toBe('default');
  });

  it('deep-merges a full backend response over the defaults, marking source as "backend"', async () => {
    axios.get.mockResolvedValue({
      data: { margins: { insideIn: 0.9 }, trimSize: { widthIn: 6, heightIn: 9 }, fonts: { body: {} } },
    });

    const rules = await getAmazonFormattingRules({ trim: '6x9', pageCount: 100 });

    expect(rules.source).toBe('backend');
    expect(rules.margins.insideIn).toBe(0.9);
    // Fields the backend didn't specify are preserved from the defaults.
    expect(rules.margins.outsideIn).toBeDefined();
    expect(rules.images.minDpi).toBe(300);
  });

  it('unwraps a nested payload shape (e.g. { success, formattingRules: {...} })', async () => {
    axios.get.mockResolvedValue({
      data: { success: true, formattingRules: { margins: { insideIn: 0.42 } } },
    });

    const rules = await getAmazonFormattingRules({ trim: '6x9', pageCount: 100 });
    expect(rules.source).toBe('backend');
    expect(rules.margins.insideIn).toBe(0.42);
  });

  it('requests the expected query params including pageCount/hasBleed', async () => {
    axios.get.mockRejectedValue(new Error('offline'));

    await getAmazonFormattingRules({ trim: '5x8', typography: 'serif', layout: 'compact', pageCount: 250, hasBleed: true });

    expect(axios.get).toHaveBeenCalledWith(
      expect.stringContaining('getFormattingRules.php'),
      expect.objectContaining({
        params: expect.objectContaining({
          trimSize: '5x8',
          typography: 'serif',
          layout: 'compact',
          pageCount: 250,
          hasBleed: true,
        }),
      })
    );
  });

  it('resolves a legacy/alternate trim spelling to a real trim key', async () => {
    axios.get.mockRejectedValue(new Error('offline'));
    const rules = await getAmazonFormattingRules({ trim: '55x85' });
    expect(rules.trimSize.key).toBe('5.5x8.5');
  });

  it('never rejects, even on repeated backend failures', async () => {
    axios.get.mockRejectedValue(new Error('down'));
    await expect(getAmazonFormattingRules({})).resolves.toBeDefined();
  });
});
