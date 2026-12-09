import { getAccessToken } from '../utils/auth';
import { downloadAndSaveDocuments } from './downloadDocuments';

jest.mock('../utils/auth');

const originalFetch = global.fetch;

beforeEach(() => {
  jest.clearAllMocks();
  window.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
  window.URL.revokeObjectURL = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
  delete window.URL.createObjectURL;
  delete window.URL.revokeObjectURL;
});

function mockResponse({ ok = true, status = 200, headers = {}, blobContent = 'file-bytes', text = '' } = {}) {
  return {
    ok,
    status,
    headers: { get: (name) => headers[name] || null },
    blob: () => Promise.resolve(new Blob([blobContent])),
    text: () => Promise.resolve(text),
  };
}

describe('downloadAndSaveDocuments', () => {
  it('throws when documentId is missing', async () => {
    await expect(downloadAndSaveDocuments('')).rejects.toThrow(/documentId is required/i);
  });

  it('throws when there is no access token', async () => {
    getAccessToken.mockResolvedValue('');
    await expect(downloadAndSaveDocuments('doc1')).rejects.toThrow(/Missing access token/i);
  });

  it('fetches the document with a Bearer token and triggers a browser download', async () => {
    getAccessToken.mockResolvedValue('tok');
    global.fetch = jest.fn().mockResolvedValue(mockResponse());

    let capturedAnchor = null;
    const origAppendChild = document.body.appendChild.bind(document.body);
    jest.spyOn(document.body, 'appendChild').mockImplementation((node) => {
      if (node.tagName === 'A') {
        capturedAnchor = node;
        jest.spyOn(node, 'click').mockImplementation(() => {});
      }
      return origAppendChild(node);
    });

    const result = await downloadAndSaveDocuments('doc1', 'fallback.pdf');

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('documentId=doc1'),
      expect.objectContaining({ headers: { Authorization: 'Bearer tok' } })
    );
    expect(capturedAnchor.click).toHaveBeenCalledTimes(1);
    expect(capturedAnchor.download).toBe('fallback.pdf');
    expect(result).toEqual({ success: true });

    document.body.appendChild.mockRestore();
  });

  it('prefers the filename from Content-Disposition over the fallback', async () => {
    getAccessToken.mockResolvedValue('tok');
    global.fetch = jest.fn().mockResolvedValue(
      mockResponse({ headers: { 'Content-Disposition': 'attachment; filename="real-name.pdf"' } })
    );

    let capturedAnchor = null;
    const origAppendChild = document.body.appendChild.bind(document.body);
    jest.spyOn(document.body, 'appendChild').mockImplementation((node) => {
      if (node.tagName === 'A') {
        capturedAnchor = node;
        jest.spyOn(node, 'click').mockImplementation(() => {});
      }
      return origAppendChild(node);
    });

    await downloadAndSaveDocuments('doc1', 'fallback.pdf');
    expect(capturedAnchor.download).toBe('real-name.pdf');

    document.body.appendChild.mockRestore();
  });

  it('throws the backend error text when the response is not ok', async () => {
    getAccessToken.mockResolvedValue('tok');
    global.fetch = jest.fn().mockResolvedValue(mockResponse({ ok: false, status: 404, text: 'not found' }));

    await expect(downloadAndSaveDocuments('doc1')).rejects.toThrow('not found');
  });

  it('wraps a network-level failure in a generic error message', async () => {
    getAccessToken.mockResolvedValue('tok');
    global.fetch = jest.fn().mockRejectedValue(new Error('fetch failed'));

    await expect(downloadAndSaveDocuments('doc1')).rejects.toThrow('fetch failed');
  });
});
