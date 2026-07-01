// mm/src/api/uploadDocuments.js
// Uploads a single manuscript file with metadata to the backend.
// Called by CompleteOrderStep during checkout, and by AccountPage for standalone uploads.
import axios from 'axios';
import { withAuthRetry } from './refresh';
import { getAccessToken } from '../utils/auth';

// Fall back to the production URL if no env override is set
const DEFAULT_API_BASE = 'https://manuscriptmagic.ai/services';
const API_BASE = process.env.REACT_APP_API_BASE_URL || DEFAULT_API_BASE;

/**
 * Upload a single document file to the backend.
 *
 * Endpoint: uploadDocument.php
 * Expects multipart/form-data:
 *   - document: File (binary)
 *   - tagOptionId, categoryOptionId, subcategoryOptionId
 *   - ageOptionId, demographicOptionId, channelOptionId, experienceOptionId
 *   - authorPrefix, authorFirstName, authorMiddleName, authorLastName, authorSuffix
 *   - subtitle, description, primaryLanguage
 */
// Upload a single document with metadata fields to uploadDocument.php.
// Input: file (File blob), onProgress(pct) callback, fields object with all metadata IDs.
// Output: { success: true, data, status } on success; { success: false, error, status } on failure.
export async function uploadDocuments(file, onProgress, fields = {}) {
  const url = `${API_BASE}/uploadDocument.php`;

  const form = new FormData();
  form.append('document', file);

  // Always append all metadata fields — send empty string for missing optional fields
  // so the backend receives every key it expects (avoids PHP undefined index errors).
  const fieldKeys = [
    'tagOptionId',
    'categoryOptionId',
    'subcategoryOptionId',
    'ageOptionId',
    'demographicOptionId',
    'channelOptionId',
    'experienceOptionId',
    'authorPrefix',
    'authorFirstName',
    'authorMiddleName',
    'authorLastName',
    'authorSuffix',
    'subtitle',
    'description',
    'primaryLanguage',
  ];

  const sent = {};
  fieldKeys.forEach((key) => {
    const val = fields[key] ?? '';
    form.append(key, String(val));
    sent[key] = String(val);
  });
  console.log('[upload] FormData fields being sent:', sent);

  try {
    // withAuthRetry will re-fetch the token and retry once if the server returns 401
    const response = await withAuthRetry(async () => {
      const accessToken = await getAccessToken();
      if (!accessToken) throw new Error('Missing access token');

      return axios.post(url, form, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        // Report upload progress as a 0–100 percentage via the optional callback
        onUploadProgress: (evt) => {
          if (!onProgress) return;
          const total = evt.total || file?.size || 0;
          if (!total) return;
          const pct = Math.min(100, Math.round((evt.loaded * 100) / total));
          onProgress(pct);
        },
      });
    });

    if (onProgress) onProgress(100);

    console.log('uploadDocuments success:', {
      status: response.status,
      filename: file?.name,
      size: file?.size,
      fields,
      data: response.data,
    });

    return {
      success: true,
      data: response.data,
      status: response.status,
    };
  } catch (err) {
    const status = err?.response?.status ?? null;
    const backendData = err?.response?.data;
    const message = err?.message || 'Upload failed';

    // Prefer backend error body over axios message; handle objects and empty strings
    let error;
    if (backendData && typeof backendData === 'object') {
      error = backendData.error || backendData.message || JSON.stringify(backendData);
    } else if (typeof backendData === 'string' && backendData.trim()) {
      error = backendData.trim();
    } else {
      error = message;
    }

    if (status) error = `[HTTP ${status}] ${error}`;

    console.error('uploadDocuments failure:', {
      status,
      backendData,
      error,
      filename: file?.name,
      size: file?.size,
      sentFields: sent,
    });

    return {
      success: false,
      error,
      status,
    };
  }
}
