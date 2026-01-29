// mm/src/api/downloadDocuments.js
import axios from 'axios';
import { withAuthRetry } from './refresh';

const API_BASE =
  process.env.REACT_APP_API_BASE_URL || 'https://manuscriptmagic.fowkes.xyz/services';

const ACCESS_KEY = 'mm_accessToken';

function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY) || '';
}

/**
 * downloadDocument.php
 * requires: accessToken, documentId
 * returns: document as blob
 */
export const downloadDocument = async (documentId) => {
  if (!documentId) throw new Error('documentId is required');

  // DEV MOCK
  if (!process.env.REACT_APP_API_BASE_URL) {
    const blob = new Blob([`Mock file for ${documentId}`], { type: 'text/plain' });
    return { data: blob, headers: { 'content-type': 'text/plain' } };
  }

  const accessToken = getAccessToken();
  const url = `${API_BASE}/downloadDocuments.php`;

  // Using POST because your endpoint requires documentId
  return withAuthRetry(() =>
    axios.post(
      url,
      { documentId },
      {
        responseType: 'blob',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
      }
    )
  );
};

export const downloadAndSaveDocuments = async (documentId, filename = 'document') => {
  const resp = await downloadDocument(documentId);
  const blob = resp?.data;

  const safeName = filename || `document_${documentId}`;
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};
