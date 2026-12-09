import axios from 'axios';
import { getAccessToken } from '../utils/auth';
import { uploadDocuments } from './uploadDocuments';

jest.mock('axios');
jest.mock('../utils/auth');

beforeEach(() => jest.clearAllMocks());

function makeFile(name = 'book.txt') {
  return new File(['content'], name, { type: 'text/plain' });
}

describe('uploadDocuments', () => {
  it('fails fast with a clear error when there is no access token', async () => {
    getAccessToken.mockResolvedValue('');
    const result = await uploadDocuments(makeFile(), undefined, {});
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/Missing access token/i);
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('sends every metadata field, substituting "" for anything missing', async () => {
    getAccessToken.mockResolvedValue('tok');
    axios.post.mockResolvedValue({ data: { ok: true }, status: 200 });

    await uploadDocuments(makeFile(), undefined, { tagOptionId: '5', authorFirstName: 'Jane' });

    const [, form] = axios.post.mock.calls[0];
    expect(form.get('tagOptionId')).toBe('5');
    expect(form.get('authorFirstName')).toBe('Jane');
    // Fields not provided are still sent, as empty strings (backend expects every key).
    expect(form.get('categoryOptionId')).toBe('');
    expect(form.get('subtitle')).toBe('');
  });

  it('appends the file itself under the "document" field', async () => {
    getAccessToken.mockResolvedValue('tok');
    axios.post.mockResolvedValue({ data: {}, status: 200 });

    const file = makeFile('manuscript.docx');
    await uploadDocuments(file, undefined, {});

    const [, form] = axios.post.mock.calls[0];
    expect(form.get('document').name).toBe('manuscript.docx');
  });

  it('calls onProgress with upload percentage and a final 100', async () => {
    getAccessToken.mockResolvedValue('tok');
    let capturedOnUploadProgress;
    let resolvePost;
    // Hold the post promise open so the test controls exactly when
    // onUploadProgress fires relative to the request finishing.
    axios.post.mockImplementation((url, form, config) => {
      capturedOnUploadProgress = config.onUploadProgress;
      return new Promise((resolve) => {
        resolvePost = resolve;
      });
    });

    const onProgress = jest.fn();
    const promise = uploadDocuments(makeFile(), onProgress, {});

    // Unlike upload.js, uploadDocuments awaits getAccessToken() (through
    // withAuthRetry) before calling axios.post — a macrotask tick reliably
    // drains that chain so capturedOnUploadProgress is set before we use it.
    await new Promise((resolve) => setTimeout(resolve, 0));
    capturedOnUploadProgress({ loaded: 50, total: 100 });
    resolvePost({ data: {}, status: 200 });
    await promise;

    expect(onProgress).toHaveBeenCalledWith(50);
    expect(onProgress).toHaveBeenLastCalledWith(100);
  });

  it('returns { success: true, data, status } on success', async () => {
    getAccessToken.mockResolvedValue('tok');
    axios.post.mockResolvedValue({ data: { documentId: 'd1' }, status: 201 });

    const result = await uploadDocuments(makeFile(), undefined, {});
    expect(result).toEqual({ success: true, data: { documentId: 'd1' }, status: 201 });
  });

  it('extracts a structured backend error object', async () => {
    getAccessToken.mockResolvedValue('tok');
    axios.post.mockRejectedValue({ response: { status: 422, data: { error: 'Bad file' } } });

    const result = await uploadDocuments(makeFile(), undefined, {});
    expect(result.success).toBe(false);
    expect(result.status).toBe(422);
    expect(result.error).toContain('[HTTP 422]');
    expect(result.error).toContain('Bad file');
  });

  it('falls back to the axios error message when there is no backend error body', async () => {
    getAccessToken.mockResolvedValue('tok');
    axios.post.mockRejectedValue(new Error('Network Error'));

    const result = await uploadDocuments(makeFile(), undefined, {});
    expect(result.success).toBe(false);
    expect(result.error).toBe('Network Error');
    expect(result.status).toBeNull();
  });
});
