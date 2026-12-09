import { getAmazonFormattingRules } from '../api/formattingRules';
import { extractManuscriptHtml } from './extractManuscript';
import { selectManuscriptFile, buildFormattedBook } from './buildFormattedBook';
import { getDefaultFormattingRules, MIN_PAGE_COUNT } from './kdpDefaults';

jest.mock('../api/formattingRules');
jest.mock('./extractManuscript');

const rules = getDefaultFormattingRules({ trim: '6x9', pageCount: 100 });

beforeEach(() => {
  jest.clearAllMocks();
  getAmazonFormattingRules.mockResolvedValue(rules);
});

describe('selectManuscriptFile', () => {
  it('returns null when there are no stored files', () => {
    expect(selectManuscriptFile([], [])).toBeNull();
    expect(selectManuscriptFile(null, null)).toBeNull();
  });

  it('prefers the file tagged "Main Manuscript" in manuscriptFiles metadata', () => {
    const storedFiles = [{ id: 'a', name: 'cover.jpg' }, { id: 'b', name: 'book.docx' }];
    const manuscriptFiles = [{ id: 'a', tag: 'Book Cover' }, { id: 'b', tag: 'Main Manuscript' }];
    expect(selectManuscriptFile(storedFiles, manuscriptFiles).id).toBe('b');
  });

  it('falls back to the first manuscriptFiles entry when none is tagged "Main Manuscript"', () => {
    const storedFiles = [{ id: 'a' }, { id: 'b' }];
    const manuscriptFiles = [{ id: 'a', tag: 'Book Cover' }, { id: 'b', tag: 'Book Cover' }];
    expect(selectManuscriptFile(storedFiles, manuscriptFiles).id).toBe('a');
  });

  it('falls back to storedFiles[0] when manuscriptFiles is empty', () => {
    const storedFiles = [{ id: 'x' }, { id: 'y' }];
    expect(selectManuscriptFile(storedFiles, []).id).toBe('x');
  });

  it('falls back to a stored file tagged "Main Manuscript" directly if metadata lookup misses', () => {
    const storedFiles = [{ id: 'a', tag: 'Book Cover' }, { id: 'b', tag: 'Main Manuscript' }];
    expect(selectManuscriptFile(storedFiles, []).id).toBe('b');
  });
});

describe('buildFormattedBook', () => {
  it('builds a skeleton book with a warning when no file has been uploaded', async () => {
    const result = await buildFormattedBook({
      storedFiles: [],
      manuscriptFiles: [],
      bookDetails: { title: 'My Book' },
      design: { trim: '6x9' },
    });

    expect(result.warning).toMatch(/No manuscript file uploaded/i);
    expect(result.selectedFile).toBeNull();
    expect(result.pageCountEstimate).toBe(MIN_PAGE_COUNT);
    expect(result.html).toContain('My Book');
    expect(extractManuscriptHtml).not.toHaveBeenCalled();
  });

  it('requests formatting rules even with no file, using the minimum page count', async () => {
    await buildFormattedBook({ storedFiles: [], manuscriptFiles: [], bookDetails: {}, design: { trim: '5x8' } });
    expect(getAmazonFormattingRules).toHaveBeenCalledWith(
      expect.objectContaining({ trim: '5x8', pageCount: MIN_PAGE_COUNT })
    );
  });

  it('extracts the selected file, estimates page count, and assembles the full book', async () => {
    extractManuscriptHtml.mockResolvedValue({ html: '<h1>Chapter 1</h1><p>Hello world, this is the book.</p>', warning: '' });

    const storedFiles = [{ id: 'f1', name: 'book.txt', file: new File(['x'], 'book.txt'), tag: 'Main Manuscript' }];
    const result = await buildFormattedBook({
      storedFiles,
      manuscriptFiles: [{ id: 'f1', tag: 'Main Manuscript' }],
      bookDetails: { title: 'My Book', author: 'Jane Doe' },
      design: { trim: '6x9', typography: 'hybrid', layout: 'standard' },
    });

    expect(extractManuscriptHtml).toHaveBeenCalledWith(storedFiles[0].file);
    expect(result.selectedFile).toBe(storedFiles[0]);
    expect(result.wordCount).toBeGreaterThan(0);
    expect(result.pageCountEstimate).toBeGreaterThanOrEqual(MIN_PAGE_COUNT);
    expect(result.html).toContain('My Book');
    expect(result.html).toContain('Chapter 1');
    expect(result.css).toContain('@page');
  });

  it('passes the estimated page count through to getAmazonFormattingRules', async () => {
    extractManuscriptHtml.mockResolvedValue({ html: '<p>' + 'word '.repeat(50000) + '</p>', warning: '' });

    const storedFiles = [{ id: 'f1', file: new File(['x'], 'book.txt') }];
    await buildFormattedBook({ storedFiles, manuscriptFiles: [], bookDetails: {}, design: { trim: '6x9' } });

    const callArg = getAmazonFormattingRules.mock.calls[0][0];
    expect(callArg.pageCount).toBeGreaterThan(MIN_PAGE_COUNT);
  });

  it('propagates a non-fatal extraction warning without throwing', async () => {
    extractManuscriptHtml.mockResolvedValue({ html: '', warning: 'This PDF loaded, but no text could be extracted.' });

    const storedFiles = [{ id: 'f1', file: new File(['x'], 'book.pdf') }];
    const result = await buildFormattedBook({ storedFiles, manuscriptFiles: [], bookDetails: {}, design: {} });

    expect(result.warning).toMatch(/no text could be extracted/i);
    expect(result.html).toBeTruthy(); // still assembles cover/copyright/etc.
  });

  it('surfaces image and rule warnings from assembleBook', async () => {
    extractManuscriptHtml.mockResolvedValue({ html: '<img src="data:image/png;base64,abc">', warning: '' });
    getAmazonFormattingRules.mockResolvedValue({
      ...rules,
      fonts: { ...rules.fonts, body: { ...rules.fonts.body, sizePt: 5, minSizePt: 7 } },
    });

    const storedFiles = [{ id: 'f1', file: new File(['x'], 'book.txt') }];
    const result = await buildFormattedBook({ storedFiles, manuscriptFiles: [], bookDetails: {}, design: {} });

    expect(result.ruleWarnings).toHaveLength(1);
    // The image has no readable DPI metadata (plain "abc" payload), so no image warning is expected here —
    // this just confirms the field is always present and array-shaped.
    expect(Array.isArray(result.imageWarnings)).toBe(true);
  });
});
