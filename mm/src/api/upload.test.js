import axios from 'axios';

jest.mock('axios');

const ORIGINAL_ENV = process.env.REACT_APP_API_BASE_URL;

afterEach(() => {
  process.env.REACT_APP_API_BASE_URL = ORIGINAL_ENV;
  jest.resetModules();
  jest.clearAllMocks();
});

function makeFile(name = 'a.txt', size = 1024) {
  return new File([new Uint8Array(size)], name, { type: 'text/plain' });
}

describe('uploadFile — dev mock path', () => {
  it('reports progress up to 100 and resolves with mock file metadata', async () => {
    delete process.env.REACT_APP_API_BASE_URL;
    const { uploadFile } = require('./upload');

    const progressUpdates = [];
    const file = makeFile('book.txt', 1200);

    const resp = await new Promise((resolve) => {
      uploadFile(file, (pct) => progressUpdates.push(pct)).then(resolve);
    });

    expect(progressUpdates.length).toBeGreaterThan(0);
    expect(progressUpdates[progressUpdates.length - 1]).toBe(100);
    expect(resp.data.filename).toBe('book.txt');
    expect(resp.data.size).toBe(1200);
    expect(resp.data.mock).toBe(true);
    expect(axios.post).not.toHaveBeenCalled();
  }, 10000);
});

describe('uploadFile — real backend path', () => {
  it('POSTs multipart/form-data to {API_BASE}/upload', async () => {
    process.env.REACT_APP_API_BASE_URL = 'https://api.test';
    jest.resetModules();
    const { uploadFile } = require('./upload');
    // jest.resetModules() gives `./upload` a fresh 'axios' mock instance —
    // re-require it here too so assertions target the same instance it uses.
    const freshAxios = require('axios');

    freshAxios.post.mockResolvedValue({ data: { id: '1', filename: 'book.txt' } });

    const file = makeFile('book.txt');
    const resp = await uploadFile(file, jest.fn());

    expect(freshAxios.post).toHaveBeenCalledWith(
      'https://api.test/upload',
      expect.any(FormData),
      expect.objectContaining({ headers: { 'Content-Type': 'multipart/form-data' } })
    );
    expect(resp.data.filename).toBe('book.txt');
  });

  it('reports upload progress via onUploadProgress', async () => {
    process.env.REACT_APP_API_BASE_URL = 'https://api.test';
    jest.resetModules();
    const { uploadFile } = require('./upload');
    const freshAxios = require('axios');

    let capturedOnUploadProgress;
    freshAxios.post.mockImplementation((url, form, config) => {
      capturedOnUploadProgress = config.onUploadProgress;
      return Promise.resolve({ data: {} });
    });

    const onProgress = jest.fn();
    await uploadFile(makeFile(), onProgress);

    capturedOnUploadProgress({ loaded: 50, total: 200 });
    expect(onProgress).toHaveBeenCalledWith(25);
  });
});
