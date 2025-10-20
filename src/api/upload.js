import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_BASE_URL || '';

export const uploadFile = (file, onProgress) => {
  const url = `${API_BASE}/upload`; // update when backend is available
  const form = new FormData();
  form.append('file', file);

  return axios.post(url, form, {
    headers: {
      'Content-Type': 'multipart/form-data'
    },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        onProgress(percent);
      }
    }
  });
};
