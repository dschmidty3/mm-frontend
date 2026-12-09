// mm/src/__mocks__/pdfjs-dist.js
// Manual Jest mock for pdfjs-dist. The real package ships ESM-only builds
// (no CJS "main" fallback that CRA's jsdom test environment can resolve),
// so it's redirected here via package.json's jest.moduleNameMapper instead
// of ever touching the real package during tests. Tests that need specific
// PDF text content should set `__mockPdfPages` on this module before the
// code under test calls getDocument().
let mockPages = ['Mock PDF page text.'];

export function __setMockPdfPages(pages) {
  mockPages = pages;
}

export const GlobalWorkerOptions = { workerSrc: '' };
export const version = '0.0.0-mock';

export function getDocument() {
  return {
    promise: Promise.resolve({
      numPages: mockPages.length,
      getPage: (pageNum) =>
        Promise.resolve({
          getTextContent: () =>
            Promise.resolve({
              items: [{ str: mockPages[pageNum - 1] || '' }],
            }),
        }),
    }),
  };
}
