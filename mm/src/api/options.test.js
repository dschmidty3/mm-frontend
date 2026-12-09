import axios from 'axios';
import {
  getAgeOptions,
  getCategoryOptions,
  getChannelOptions,
  getDemographicOptions,
  getExperienceOptions,
  getSubcategoryOptions,
  getTagOptions,
  getWorkflowOptions,
} from './options';

jest.mock('axios');

beforeEach(() => jest.clearAllMocks());

describe('individual option fetchers', () => {
  it('normalizes a bare array response with standard id/name fields', async () => {
    axios.get.mockResolvedValue({ data: [{ id: '1', name: 'Fiction' }, { id: '2', name: 'Non-Fiction' }] });
    const result = await getCategoryOptions();
    expect(result).toEqual([
      { id: '1', name: 'Fiction', categoryId: '' },
      { id: '2', name: 'Non-Fiction', categoryId: '' },
    ]);
  });

  it('unwraps a response wrapped as { success, categoryoptions: [...] }', async () => {
    axios.get.mockResolvedValue({ data: { success: true, categoryoptions: [{ id: '1', name: 'Fiction' }] } });
    const result = await getCategoryOptions();
    expect(result).toEqual([{ id: '1', name: 'Fiction', categoryId: '' }]);
  });

  it('resolves PascalCase *OptionId fields when id/Id/ID are absent', async () => {
    axios.get.mockResolvedValue({ data: [{ AgeOptionId: 42, Name: 'Teen' }] });
    const result = await getAgeOptions();
    expect(result).toEqual([{ id: '42', name: 'Teen', categoryId: '' }]);
  });

  it('for subcategories, prefers a non-"Category" *OptionId over CategoryOptionId for its own id', async () => {
    axios.get.mockResolvedValue({
      data: [{ SubcategoryOptionId: 7, CategoryOptionId: 3, Name: 'Thriller' }],
    });
    const result = await getSubcategoryOptions();
    expect(result).toEqual([{ id: '7', name: 'Thriller', categoryId: '3' }]);
  });

  it('filters out entries missing a usable id or name', async () => {
    axios.get.mockResolvedValue({ data: [{ id: '1', name: 'Good' }, { id: '', name: 'No id' }, { id: '2', name: '' }] });
    const result = await getChannelOptions();
    expect(result).toEqual([{ id: '1', name: 'Good', categoryId: '' }]);
  });

  it('returns [] for a response with no array anywhere in it', async () => {
    axios.get.mockResolvedValue({ data: { success: true } });
    expect(await getDemographicOptions()).toEqual([]);
  });

  it('hits the expected endpoint for each fetcher', async () => {
    axios.get.mockResolvedValue({ data: [] });
    await getAgeOptions();
    await getExperienceOptions();
    await getTagOptions();
    expect(axios.get).toHaveBeenNthCalledWith(1, expect.stringContaining('getAgeOptions.php'), expect.anything());
    expect(axios.get).toHaveBeenNthCalledWith(2, expect.stringContaining('getExperienceOptions.php'), expect.anything());
    expect(axios.get).toHaveBeenNthCalledWith(3, expect.stringContaining('getTagOptions.php'), expect.anything());
  });
});

describe('getWorkflowOptions', () => {
  it('fetches all seven lists in parallel and assembles them under the right keys', async () => {
    axios.get.mockResolvedValue({ data: [{ id: '1', name: 'X' }] });

    const result = await getWorkflowOptions();

    expect(Object.keys(result).sort()).toEqual(
      ['ages', 'categories', 'channels', 'demographics', 'experiences', 'subcategories', 'tags'].sort()
    );
    expect(result.ages).toEqual([{ id: '1', name: 'X', categoryId: '' }]);
    expect(axios.get).toHaveBeenCalledTimes(7);
  });

  it('degrades a single failed endpoint to [] without failing the whole call', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('getTagOptions')) return Promise.reject(new Error('tags down'));
      return Promise.resolve({ data: [{ id: '1', name: 'ok' }] });
    });

    const result = await getWorkflowOptions();

    expect(result.tags).toEqual([]);
    expect(result.ages).toEqual([{ id: '1', name: 'ok', categoryId: '' }]);
  });

  it('never rejects even if every endpoint fails', async () => {
    axios.get.mockRejectedValue(new Error('all down'));
    await expect(getWorkflowOptions()).resolves.toBeDefined();
    const result = await getWorkflowOptions();
    Object.values(result).forEach((list) => expect(list).toEqual([]));
  });
});
