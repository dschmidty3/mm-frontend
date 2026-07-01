// mm/src/api/listDocuments.js
// Fetches the authenticated user's uploaded documents from the backend.
// Used by AccountPage and DocumentsDashboard to populate the documents list.
import axios from 'axios';
import { withAuthRetry } from './refresh';
import { getAccessToken } from '../utils/auth';

// Fall back to the production URL if no env override is set
const DEFAULT_API_BASE = 'https://manuscriptmagic.ai/services';
const API_BASE = process.env.REACT_APP_API_BASE_URL || DEFAULT_API_BASE;

/**
 * Backend example:
 * [
 *   {
 *     DocumentId: "abc",
 *     OrigionalFileName: "MyBook.docx",
 *     FileSize: 12345,
 *     CreatedAt: "2026-02-27 ..."
 *   }
 * ]
 */
// Maps a raw backend document object to a consistent camelCase shape.
// Handles both PascalCase and camelCase keys since the backend schema may evolve.
// Output: { documentId, filename, size, uploadedAt, filePath, ageOptionId, ... }
function normalizeDocument(raw = {}) {
  const documentId = raw.DocumentId || raw.documentId || raw.id || null;

  const filename =
    raw.OrigionalFileName || // (backend currently uses this misspelling)
    raw.OriginalFileName ||  // just in case backend spelling changes later
    raw.filename ||
    raw.name ||
    null;

  const size = raw.FileSize ?? raw.size ?? null;

  const uploadedAt =
    raw.CreatedAt ||
    raw.createdAt ||
    raw.uploadedAt ||
    null;

  const filePath = raw.FilePath || raw.filePath || null;

  return {
    documentId,
    filename,
    size,
    uploadedAt,
    filePath,

    // option IDs returned by the updated endpoint
    ageOptionId:          raw.AgeOptionId          ?? raw.ageOptionId          ?? null,
    demographicOptionId:  raw.DemographicOptionId  ?? raw.demographicOptionId  ?? null,
    channelOptionId:      raw.ChannelOptionId       ?? raw.channelOptionId       ?? null,
    experienceOptionId:   raw.ExperienceOptionId   ?? raw.experienceOptionId   ?? null,
    tagOptionId:          raw.TagOptionId           ?? raw.tagOptionId           ?? null,
    categoryOptionId:     raw.CategoryOptionId      ?? raw.categoryOptionId      ?? null,
    subcategoryOptionId:  raw.SubcategoryOptionId  ?? raw.subcategoryOptionId  ?? null,

    // author fields
    authorPrefix:      raw.AuthorPrefix      || raw.authorPrefix      || '',
    authorFirstName:   raw.AuthorFirstName   || raw.authorFirstName   || '',
    authorMiddleName:  raw.AuthorMiddleName  || raw.authorMiddleName  || '',
    authorLastName:    raw.AuthorLastName    || raw.authorLastName    || '',
    authorSuffix:      raw.AuthorSuffix      || raw.authorSuffix      || '',

    // book metadata
    subtitle:        raw.Subtitle        || raw.subtitle        || '',
    description:     raw.Description     || raw.description     || '',
    primaryLanguage: raw.PrimaryLanguage || raw.primaryLanguage || '',

    raw,
  };
}

// GET listDocuments.php — returns all documents for the authenticated user.
// Output: { success: true, data: { documents: [...] }, status } or { success: false, error, status }
export async function listDocuments() {
  const url = `${API_BASE}/listDocuments.php`;

  const token = await getAccessToken();
  const tokenPrefix = token ? `${token.slice(0, 10)}...` : '';
  console.log('listDocuments request:', { url, tokenPrefix });

  if (!token) {
    return {
      success: false,
      error: 'Missing access token',
      status: null,
    };
  }

  try {
    const response = await withAuthRetry(() =>
      axios.get(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        params: { accessToken: token },
      })
    );

    const rawData = response.data;
    // Backend may return a bare array or wrap it in { documents: [] }; handle both
    const rawDocs = Array.isArray(rawData)
      ? rawData
      : Array.isArray(rawData?.documents)
      ? rawData.documents
      : [];

    const documents = rawDocs.map(normalizeDocument);

    console.log('listDocuments success:', {
      status: response.status,
      rawType: typeof rawData,
      rawData,
      count: documents.length,
      documents,
    });

    return {
      success: true,
      data: { documents },
      status: response.status,
    };
  } catch (err) {
    const status = err?.response?.status ?? null;
    const backendError = err?.response?.data ?? null;
    const error = backendError || err?.message || 'Failed to list documents';

    console.error('listDocuments failed:', { status, error });

    return {
      success: false,
      error,
      status,
    };
  }
}