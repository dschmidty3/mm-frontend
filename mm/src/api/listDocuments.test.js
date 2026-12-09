import axios from 'axios';
import { getAccessToken } from '../utils/auth';
import { listDocuments } from './listDocuments';

jest.mock('axios');
jest.mock('../utils/auth');

beforeEach(() => jest.clearAllMocks());

describe('listDocuments', () => {
  it('returns a clear failure when there is no access token', async () => {
    getAccessToken.mockResolvedValue('');
    const result = await listDocuments();
    expect(result).toEqual({ success: false, error: 'Missing access token', status: null });
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('normalizes a bare array of PascalCase documents', async () => {
    getAccessToken.mockResolvedValue('tok');
    axios.get.mockResolvedValue({
      status: 200,
      data: [{ DocumentId: 'd1', OrigionalFileName: 'Book.docx', FileSize: 1024, CreatedAt: '2026-01-01' }],
    });

    const result = await listDocuments();

    expect(result.success).toBe(true);
    expect(result.data.documents).toHaveLength(1);
    expect(result.data.documents[0]).toMatchObject({
      documentId: 'd1',
      filename: 'Book.docx',
      size: 1024,
      uploadedAt: '2026-01-01',
    });
  });

  it('unwraps a { documents: [...] } wrapped response', async () => {
    getAccessToken.mockResolvedValue('tok');
    axios.get.mockResolvedValue({ status: 200, data: { documents: [{ documentId: 'd2', filename: 'x.pdf' }] } });

    const result = await listDocuments();
    expect(result.data.documents[0].documentId).toBe('d2');
  });

  it('defaults to [] when the response has neither a bare array nor a documents array', async () => {
    getAccessToken.mockResolvedValue('tok');
    axios.get.mockResolvedValue({ status: 200, data: { success: true } });

    const result = await listDocuments();
    expect(result.data.documents).toEqual([]);
  });

  it('returns success:false with the backend error payload on failure', async () => {
    getAccessToken.mockResolvedValue('tok');
    axios.get.mockRejectedValue({ response: { status: 403, data: { error: 'forbidden' } } });

    const result = await listDocuments();
    expect(result.success).toBe(false);
    expect(result.status).toBe(403);
    expect(result.error).toEqual({ error: 'forbidden' });
  });

  it('sends the Authorization header and accessToken query param', async () => {
    getAccessToken.mockResolvedValue('tok123');
    axios.get.mockResolvedValue({ status: 200, data: [] });

    await listDocuments();

    expect(axios.get).toHaveBeenCalledWith(
      expect.stringContaining('listDocuments.php'),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer tok123' }),
        params: { accessToken: 'tok123' },
      })
    );
  });
});
