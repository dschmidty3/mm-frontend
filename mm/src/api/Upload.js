// mm/src/api/upload.js
// Generic single-file upload helper used primarily for dev/mock purposes.
// The production workflow uses api/uploadDocuments.js which includes auth and metadata fields.
import axios from 'axios';

// Empty string when REACT_APP_API_BASE_URL is not set — triggers the mock path
const API_BASE = process.env.REACT_APP_API_BASE_URL || '';

// Upload a file with optional progress callback.
// In dev (no API_BASE): simulates progress over ~1.44s using setInterval at 120ms ticks.
// In prod: POSTs to /upload as multipart/form-data via axios with real onUploadProgress.
// Output: resolves to axios-like response { data: { id, filename, size, mime, url } }
export const uploadFile = (file, onProgress) => {
  // DEV MOCK: no backend configured
  if (!API_BASE) {
    return new Promise((resolve) => {
      const total = file.size || 1024 * 300; // pretend 300KB if unknown
      let loaded = 0;
      const interval = setInterval(() => {
        loaded += total / 12;
        const pct = Math.min(100, Math.round((loaded / total) * 100));
        onProgress && onProgress(pct);
        if (pct >= 100) {
          clearInterval(interval);
          resolve({
            data: {
              id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
              filename: file.name,
              size: file.size,
              mime: file.type,
              mock: true,
              url: `/mock/${encodeURIComponent(file.name)}`,
            },
          });
        }
      }, 120);
    });
  }

  // REAL request
  const url = `${API_BASE}/upload`;
  const form = new FormData();
  form.append('file', file);

  return axios.post(url, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (evt) => {
      if (onProgress && evt.total) {
        const pct = Math.round((evt.loaded * 100) / evt.total);
        onProgress(pct);
      }
    },
  });
};
