// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// jsdom (CRA's test environment) doesn't define TextEncoder/TextDecoder —
// react-router v7 needs them at import time. Polyfill from Node's `util`.
import { TextEncoder, TextDecoder } from 'util';
if (typeof global.TextEncoder === 'undefined') global.TextEncoder = TextEncoder;
if (typeof global.TextDecoder === 'undefined') global.TextDecoder = TextDecoder;

// jsdom also doesn't define structuredClone (fake-indexeddb's FDBObjectStore.put
// uses it to clone values on insertion, including File/Blob records). A real
// browser's structured-clone algorithm produces a distinct-but-equivalent
// Blob/File; since File/Blob content is immutable, handing back the same
// reference is behaviorally identical for test purposes. Plain objects/arrays
// are still deep-cloned recursively so mutation-after-save tests behave correctly.
if (typeof global.structuredClone === 'undefined') {
  global.structuredClone = function structuredCloneShim(value) {
    if (value instanceof Blob || value instanceof Date || value === null || typeof value !== 'object') {
      return value;
    }
    if (Array.isArray(value)) return value.map(structuredCloneShim);
    const out = {};
    Object.keys(value).forEach((key) => {
      out[key] = structuredCloneShim(value[key]);
    });
    return out;
  };
}

// jsdom's Blob/File implementation predates the standard .text()/.arrayBuffer()
// methods the app relies on (utils/extractManuscript.js, uploadDocuments.js).
// Polyfill both via jsdom's FileReader, which IS implemented.
if (typeof Blob !== 'undefined' && typeof Blob.prototype.text !== 'function') {
  Blob.prototype.text = function text() {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(this);
    });
  };
}
// jsdom doesn't define global.crypto either (upload.js/DetailsStep.js use
// crypto.randomUUID()). Node's own `crypto` module exposes the same
// browser-spec Web Crypto API via `.webcrypto`.
if (typeof global.crypto === 'undefined' || typeof global.crypto.randomUUID !== 'function') {
  global.crypto = require('crypto').webcrypto;
}

if (typeof Blob !== 'undefined' && typeof Blob.prototype.arrayBuffer !== 'function') {
  Blob.prototype.arrayBuffer = function arrayBuffer() {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(this);
    });
  };
}
