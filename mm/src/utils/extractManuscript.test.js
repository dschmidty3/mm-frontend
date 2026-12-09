import mammoth from 'mammoth';
import { __setMockPdfPages } from 'pdfjs-dist';
import { extractManuscriptHtml } from './extractManuscript';

jest.mock('mammoth');

function makeFile(name, content = 'text', type = '') {
  return new File([content], name, { type });
}

beforeEach(() => {
  jest.clearAllMocks();
  __setMockPdfPages(['Mock PDF page text.']);
});

describe('extractManuscriptHtml', () => {
  it('returns a warning and empty html when no file is given', async () => {
    const { html, warning } = await extractManuscriptHtml(null);
    expect(html).toBe('');
    expect(warning).toMatch(/No manuscript file/i);
  });

  it('extracts .txt files as semantic HTML via textToManuscriptHtml', async () => {
    const file = makeFile('book.txt', 'Chapter 1\n\nSome body text.');
    const { html, warning } = await extractManuscriptHtml(file);
    expect(html).toContain('<h1>Chapter 1</h1>');
    expect(html).toContain('<p>Some body text.</p>');
    expect(warning).toBe('');
  });

  it('extracts .md files the same way as .txt', async () => {
    const file = makeFile('book.md', '# Title\n\nBody.');
    const { html } = await extractManuscriptHtml(file);
    expect(html).toContain('<h1>Title</h1>');
  });

  it('extracts .docx files via mammoth.convertToHtml, preserving its output as-is', async () => {
    mammoth.convertToHtml.mockResolvedValue({ value: '<h1>Chapter One</h1><p>Docx body.</p>' });

    const file = makeFile('book.docx', 'ignored-binary-content');
    const { html, warning } = await extractManuscriptHtml(file);

    expect(mammoth.convertToHtml).toHaveBeenCalledTimes(1);
    expect(html).toBe('<h1>Chapter One</h1><p>Docx body.</p>');
    expect(warning).toBe('');
  });

  it('applies a Word-heading style map so Heading 1/2/Title map to h1/h2', async () => {
    mammoth.convertToHtml.mockResolvedValue({ value: '<p>x</p>' });
    await extractManuscriptHtml(makeFile('book.docx'));

    const [, options] = mammoth.convertToHtml.mock.calls[0];
    expect(options.styleMap.join('\n')).toMatch(/Heading 1.*h1/);
    expect(options.styleMap.join('\n')).toMatch(/Heading 2.*h2/);
    expect(options.styleMap.join('\n')).toMatch(/Title.*h1/);
  });

  it('warns (without throwing) when a .docx extracts to no content', async () => {
    mammoth.convertToHtml.mockResolvedValue({ value: '' });
    const { html, warning } = await extractManuscriptHtml(makeFile('empty.docx'));
    expect(html).toBe('');
    expect(warning).toMatch(/No readable content/i);
  });

  it('extracts .pdf files by concatenating per-page text via pdfjs-dist', async () => {
    __setMockPdfPages(['Chapter 1', 'More text on page two.']);
    const { html, warning } = await extractManuscriptHtml(makeFile('book.pdf'));
    expect(html).toContain('<h1>Chapter 1</h1>');
    expect(html).toContain('<p>More text on page two.</p>');
    expect(warning).toBe('');
  });

  it('warns when a PDF yields no extractable text (scanned/image-only PDF)', async () => {
    __setMockPdfPages(['']);
    const { html, warning } = await extractManuscriptHtml(makeFile('scanned.pdf'));
    expect(html).toBe('');
    expect(warning).toMatch(/scanned\/image-only/i);
  });

  it('returns a warning for unsupported file extensions', async () => {
    const { html, warning } = await extractManuscriptHtml(makeFile('book.epub'));
    expect(html).toBe('');
    expect(warning).toMatch(/Unsupported file type/i);
  });

  it('handles mixed-case extensions', async () => {
    const file = makeFile('book.TXT', 'Chapter 1\n\nBody.');
    const { warning } = await extractManuscriptHtml(file);
    expect(warning).toBe('');
  });

  it('catches an extraction error and returns a friendly warning instead of throwing', async () => {
    mammoth.convertToHtml.mockRejectedValue(new Error('corrupt docx'));
    const { html, warning } = await extractManuscriptHtml(makeFile('bad.docx'));
    expect(html).toBe('');
    expect(warning).toMatch(/Could not read this file/i);
  });
});
