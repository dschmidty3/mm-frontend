import {
  escapeHtml,
  textToManuscriptHtml,
  estimateWordCount,
  estimatePageCount,
  applyImageRules,
  collectImageWarnings,
  generateTableOfContents,
  generateHalfTitlePageHtml,
  generateTitlePageHtml,
  generateCopyrightPageHtml,
  generateDedicationPageHtml,
  buildPageCss,
  buildContentStyle,
  validateFormattingRules,
  assembleBook,
} from './bookFormatter';
import { getDefaultFormattingRules } from './kdpDefaults';
import { readImageDpi } from './imageDpi';

jest.mock('./imageDpi');

const rules = getDefaultFormattingRules({ trim: '6x9', typography: 'hybrid', layout: 'standard', pageCount: 100 });

describe('escapeHtml', () => {
  it('escapes all five HTML-significant characters', () => {
    expect(escapeHtml(`<a href="x">&'test'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&#39;test&#39;&lt;/a&gt;'
    );
  });

  it('coerces non-string input (numbers, null, undefined) safely', () => {
    expect(escapeHtml(42)).toBe('42');
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });
});

describe('textToManuscriptHtml', () => {
  it('returns an empty string for empty/whitespace-only input', () => {
    expect(textToManuscriptHtml('')).toBe('');
    expect(textToManuscriptHtml('   \n\n  ')).toBe('');
    expect(textToManuscriptHtml(null)).toBe('');
  });

  it('splits blank-line-separated blocks into paragraphs', () => {
    const html = textToManuscriptHtml('First paragraph.\n\nSecond paragraph.');
    expect(html).toBe('<p>First paragraph.</p>\n<p>Second paragraph.</p>');
  });

  it('turns "Chapter N" lines into <h1> headings', () => {
    const html = textToManuscriptHtml('Chapter 1\n\nBody text here.');
    expect(html).toContain('<h1>Chapter 1</h1>');
    expect(html).toContain('<p>Body text here.</p>');
  });

  it('recognizes Prologue/Epilogue/Part markers as headings too', () => {
    expect(textToManuscriptHtml('Prologue\n\ntext')).toContain('<h1>Prologue</h1>');
    expect(textToManuscriptHtml('Epilogue\n\ntext')).toContain('<h1>Epilogue</h1>');
    expect(textToManuscriptHtml('Part II\n\ntext')).toContain('<h1>Part II</h1>');
  });

  it('does not treat a long line containing "chapter" as a heading', () => {
    const longLine = 'chapter '.repeat(15); // > 80 chars
    const html = textToManuscriptHtml(longLine);
    expect(html).not.toContain('<h1>');
    expect(html).toContain('<p>');
  });

  it('converts markdown-style headings (#, ##) to h1/h2, collapsing ### into h2', () => {
    const html = textToManuscriptHtml('# Title\n\n## Subtitle\n\n### Still h2');
    expect(html).toContain('<h1>Title</h1>');
    expect(html).toContain('<h2>Subtitle</h2>');
    expect(html).toContain('<h2>Still h2</h2>');
  });

  it('escapes HTML-significant characters inside paragraph text', () => {
    const html = textToManuscriptHtml('She said <hello> & "goodbye".');
    expect(html).toContain('&lt;hello&gt;');
    expect(html).toContain('&amp;');
    expect(html).not.toContain('<hello>');
  });

  it('joins multiple lines within one block with <br/>', () => {
    const html = textToManuscriptHtml('line one\nline two');
    expect(html).toBe('<p>line one<br/>line two</p>');
  });
});

describe('estimateWordCount', () => {
  it('counts words in plain HTML text content', () => {
    expect(estimateWordCount('<p>one two three</p>')).toBe(3);
  });

  it('returns 0 for empty input', () => {
    expect(estimateWordCount('')).toBe(0);
    expect(estimateWordCount(null)).toBe(0);
  });

  it('counts across multiple elements', () => {
    // A newline between block tags mirrors textToManuscriptHtml's real output —
    // textContent concatenates adjacent elements with no inserted whitespace.
    expect(estimateWordCount('<h1>Chapter One</h1>\n<p>Some body text here</p>')).toBe(6);
  });
});

describe('estimatePageCount', () => {
  it('increases with word count', () => {
    const small = estimatePageCount({ wordCount: 100, trim: '6x9', typography: 'hybrid', layout: 'standard' });
    const large = estimatePageCount({ wordCount: 100000, trim: '6x9', typography: 'hybrid', layout: 'standard' });
    expect(large).toBeGreaterThan(small);
  });

  it('never goes below KDP\'s minimum page count', () => {
    expect(estimatePageCount({ wordCount: 0, trim: '6x9' })).toBeGreaterThanOrEqual(24);
  });

  it('never exceeds KDP\'s maximum page count', () => {
    expect(estimatePageCount({ wordCount: 10_000_000, trim: '6x9' })).toBeLessThanOrEqual(828);
  });

  it('a smaller trim size at the same word count yields more (or equal) pages than a larger trim', () => {
    const small = estimatePageCount({ wordCount: 50000, trim: '5x8' });
    const large = estimatePageCount({ wordCount: 50000, trim: '8.5x11' });
    expect(small).toBeGreaterThanOrEqual(large);
  });

  it('a more compact layout fits more words per page than a spacious layout', () => {
    const compact = estimatePageCount({ wordCount: 50000, trim: '6x9', layout: 'compact' });
    const spacious = estimatePageCount({ wordCount: 50000, trim: '6x9', layout: 'spacious' });
    expect(compact).toBeLessThanOrEqual(spacious);
  });
});

describe('applyImageRules', () => {
  it('returns the input unchanged for empty html', () => {
    expect(applyImageRules('', rules)).toBe('');
  });

  it('constrains image width/centering and marks images lazy-loaded', () => {
    const html = '<p>intro</p><img src="data:image/png;base64,abc" alt="">';
    const out = applyImageRules(html, rules);
    expect(out).toContain('max-width: 100%');
    expect(out).toContain('margin-left: auto');
    expect(out).toContain('loading="lazy"');
  });

  it('wraps an image with alt text in a figure/figcaption', () => {
    const html = '<img src="data:image/png;base64,abc" alt="A lovely sunset">';
    const out = applyImageRules(html, rules);
    expect(out).toContain('class="mm-figure"');
    expect(out).toContain('class="mm-figcaption"');
    expect(out).toContain('A lovely sunset');
  });

  it('does not wrap an image with no alt text', () => {
    const html = '<img src="data:image/png;base64,abc">';
    const out = applyImageRules(html, rules);
    expect(out).not.toContain('mm-figure');
  });

  it('does not double-wrap an image already inside a figure', () => {
    const html = '<figure><img src="data:image/png;base64,abc" alt="caption"><figcaption>caption</figcaption></figure>';
    const out = applyImageRules(html, rules);
    expect((out.match(/mm-figure/g) || []).length).toBe(0); // pre-existing figure isn't retagged with our class
    expect((out.match(/<figure/g) || []).length).toBe(1); // and not duplicated
  });
});

describe('collectImageWarnings', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns [] when there are no images', () => {
    expect(collectImageWarnings('<p>no images here</p>', rules)).toEqual([]);
  });

  it('ignores non-data-URI images (can\'t inspect remote/blob sources)', () => {
    readImageDpi.mockReturnValue(72);
    const warnings = collectImageWarnings('<img src="https://example.com/a.png">', rules);
    expect(warnings).toEqual([]);
    expect(readImageDpi).not.toHaveBeenCalled();
  });

  it('does not warn when DPI is unknown (null)', () => {
    readImageDpi.mockReturnValue(null);
    const warnings = collectImageWarnings('<img src="data:image/png;base64,abc">', rules);
    expect(warnings).toEqual([]);
  });

  it('flags "low" severity under the 200 DPI threshold', () => {
    readImageDpi.mockReturnValue(72);
    const warnings = collectImageWarnings('<img src="data:image/png;base64,abc">', rules);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].severity).toBe('low');
    expect(warnings[0].dpi).toBe(72);
  });

  it('flags "warn" severity between the low threshold and the 300 DPI minimum', () => {
    readImageDpi.mockReturnValue(250);
    const warnings = collectImageWarnings('<img src="data:image/png;base64,abc">', rules);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].severity).toBe('warn');
  });

  it('does not warn when DPI meets the minimum', () => {
    readImageDpi.mockReturnValue(300);
    const warnings = collectImageWarnings('<img src="data:image/png;base64,abc">', rules);
    expect(warnings).toEqual([]);
  });
});

describe('generateTableOfContents', () => {
  it('returns an empty tocHtml when there are no headings', () => {
    const { tocHtml, bodyHtml } = generateTableOfContents('<p>no headings</p>', rules);
    expect(tocHtml).toBe('');
    expect(bodyHtml).toBe('<p>no headings</p>');
  });

  it('assigns stable ids to h1/h2 and builds matching anchor links', () => {
    const { tocHtml, bodyHtml } = generateTableOfContents('<h1>Chapter 1</h1><p>x</p><h2>Section</h2>', rules);
    expect(bodyHtml).toContain('id="mm-chapter-1"');
    expect(bodyHtml).toContain('id="mm-chapter-2"');
    expect(tocHtml).toContain('href="#mm-chapter-1"');
    expect(tocHtml).toContain('href="#mm-chapter-2"');
    expect(tocHtml).toContain('Chapter 1');
    expect(tocHtml).toContain('Section');
  });

  it('nests h2 entries with a level-2 class, h1 with level-1', () => {
    const { tocHtml } = generateTableOfContents('<h1>One</h1><h2>Two</h2>', rules);
    expect(tocHtml).toContain('mm-toc-level-1');
    expect(tocHtml).toContain('mm-toc-level-2');
  });

  it('only includes h1 when maxDepth is 1', () => {
    const shallowRules = { ...rules, tableOfContents: { ...rules.tableOfContents, maxDepth: 1 } };
    const { tocHtml } = generateTableOfContents('<h1>One</h1><h2>Two</h2>', shallowRules);
    expect(tocHtml).toContain('One');
    expect(tocHtml).not.toContain('Two');
  });

  it('uses the configured TOC title', () => {
    const customRules = { ...rules, tableOfContents: { ...rules.tableOfContents, title: 'Contents' } };
    const { tocHtml } = generateTableOfContents('<h1>One</h1>', customRules);
    expect(tocHtml).toContain('Contents');
  });
});

describe('front matter generators', () => {
  it('generateHalfTitlePageHtml renders only the title', () => {
    const html = generateHalfTitlePageHtml({ title: 'My Book' });
    expect(html).toContain('My Book');
    expect(html).not.toContain('Unknown Author');
  });

  it('generateHalfTitlePageHtml falls back to placeholder title', () => {
    expect(generateHalfTitlePageHtml({})).toContain('Untitled Book');
  });

  it('generateTitlePageHtml renders title, subtitle, and author', () => {
    const html = generateTitlePageHtml({ title: 'My Book', subtitle: 'A Subtitle', author: 'Jane Doe' });
    expect(html).toContain('My Book');
    expect(html).toContain('A Subtitle');
    expect(html).toContain('Jane Doe');
  });

  it('generateTitlePageHtml omits the subtitle element when absent', () => {
    const html = generateTitlePageHtml({ title: 'My Book', author: 'Jane Doe' });
    expect(html).not.toContain('mm-cover-subtitle');
  });

  it('generateCopyrightPageHtml includes title, author, and current year by default', () => {
    const html = generateCopyrightPageHtml({ title: 'My Book', author: 'Jane Doe' });
    expect(html).toContain('My Book');
    expect(html).toContain('Jane Doe');
    expect(html).toContain(String(new Date().getFullYear()));
  });

  it('generateCopyrightPageHtml uses an explicit year when given', () => {
    const html = generateCopyrightPageHtml({ title: 'My Book', author: 'Jane Doe', year: 1999 });
    expect(html).toContain('1999');
  });

  it('generateDedicationPageHtml returns "" for empty/missing text', () => {
    expect(generateDedicationPageHtml('')).toBe('');
    expect(generateDedicationPageHtml('   ')).toBe('');
    expect(generateDedicationPageHtml(undefined)).toBe('');
  });

  it('generateDedicationPageHtml renders trimmed, escaped text', () => {
    const html = generateDedicationPageHtml('  For my <family>  ');
    expect(html).toContain('For my &lt;family&gt;');
  });
});

describe('buildPageCss', () => {
  it('emits an @page rule sized to the trim and margins', () => {
    const css = buildPageCss(rules);
    expect(css).toContain('@page');
    expect(css).toContain(`${rules.trimSize.widthIn}in ${rules.trimSize.heightIn}in`);
    expect(css).toContain(`${rules.margins.insideIn}in`);
  });

  it('falls back to sane defaults when rules is missing fields', () => {
    expect(() => buildPageCss({})).not.toThrow();
    expect(buildPageCss({})).toContain('@page');
  });
});

describe('buildContentStyle', () => {
  it('includes the resolved body/heading font families', () => {
    const css = buildContentStyle(rules);
    expect(css).toContain(rules.fonts.body.family);
    expect(css).toContain(rules.fonts.heading.family);
  });

  it('includes paragraph justification and indent from rules', () => {
    const css = buildContentStyle(rules);
    expect(css).toContain(`text-align: ${rules.paragraph.alignment}`);
    expect(css).toContain(`text-indent: ${rules.paragraph.indentIn}in`);
  });

  it('forces a page break before every h1 (chapter) except within front matter', () => {
    const css = buildContentStyle(rules);
    expect(css).toMatch(/\.mm-book-body h1\s*\{[^}]*page-break-before:\s*always/);
    expect(css).toMatch(/\.mm-front-matter h1[^{]*\{[^}]*page-break-before:\s*avoid\s*!important/);
  });

  it('does not throw when given an empty rules object', () => {
    expect(() => buildContentStyle({})).not.toThrow();
  });
});

describe('validateFormattingRules', () => {
  it('returns [] when body font size meets the KDP minimum', () => {
    expect(validateFormattingRules(rules)).toEqual([]);
  });

  it('warns when body font size is below the configured minimum', () => {
    const badRules = { ...rules, fonts: { ...rules.fonts, body: { ...rules.fonts.body, sizePt: 5, minSizePt: 7 } } };
    const warnings = validateFormattingRules(badRules);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/5pt/);
    expect(warnings[0]).toMatch(/7pt/);
  });

  it('does not throw / warn when font fields are missing entirely', () => {
    expect(validateFormattingRules({})).toEqual([]);
  });
});

describe('assembleBook', () => {
  beforeEach(() => jest.clearAllMocks());

  it('assembles front matter in KDP\'s suggested order: half-title, title, copyright, toc, chapters', () => {
    const { html } = assembleBook({
      bookDetails: { title: 'My Book', author: 'Jane Doe' },
      manuscriptHtml: '<h1>Chapter 1</h1><p>Some text.</p>',
      rules,
    });

    const halfTitleIdx = html.indexOf('mm-half-title-page');
    const titlePageIdx = html.indexOf('mm-title-page');
    const copyrightIdx = html.indexOf('mm-copyright-page');
    const tocIdx = html.indexOf('mm-toc-page');
    const chaptersIdx = html.indexOf('mm-chapters');

    expect(halfTitleIdx).toBeGreaterThanOrEqual(0);
    expect(halfTitleIdx).toBeLessThan(titlePageIdx);
    expect(titlePageIdx).toBeLessThan(copyrightIdx);
    expect(copyrightIdx).toBeLessThan(tocIdx);
    expect(tocIdx).toBeLessThan(chaptersIdx);
  });

  it('omits the dedication page when frontMatter.includeDedication is not set', () => {
    const { html } = assembleBook({ bookDetails: {}, manuscriptHtml: '<p>x</p>', rules });
    expect(html).not.toContain('mm-dedication-page');
  });

  it('includes the dedication page when explicitly enabled with text', () => {
    const rulesWithDedication = {
      ...rules,
      frontMatter: { ...rules.frontMatter, includeDedication: true, dedicationText: 'To my family' },
    };
    const { html } = assembleBook({ bookDetails: {}, manuscriptHtml: '<p>x</p>', rules: rulesWithDedication });
    expect(html).toContain('mm-dedication-page');
    expect(html).toContain('To my family');
  });

  it('omits the table of contents when disabled in rules', () => {
    const noTocRules = { ...rules, tableOfContents: { ...rules.tableOfContents, enabled: false } };
    const { html, tocHtml } = assembleBook({ bookDetails: {}, manuscriptHtml: '<h1>Ch1</h1><p>x</p>', rules: noTocRules });
    expect(tocHtml).toBe('');
    expect(html).not.toContain('mm-toc-page');
  });

  it('returns both html and css, with css containing the page/content styles', () => {
    const { css } = assembleBook({ bookDetails: {}, manuscriptHtml: '<p>x</p>', rules });
    expect(css).toContain('@page');
    expect(css).toContain('mm-book-body');
  });

  it('surfaces image warnings from the raw manuscript html', () => {
    readImageDpi.mockReturnValue(72);
    const { imageWarnings } = assembleBook({
      bookDetails: {},
      manuscriptHtml: '<img src="data:image/png;base64,abc">',
      rules,
    });
    expect(imageWarnings).toHaveLength(1);
    expect(imageWarnings[0].severity).toBe('low');
  });

  it('surfaces rule warnings (e.g. font below KDP minimum)', () => {
    const badRules = { ...rules, fonts: { ...rules.fonts, body: { ...rules.fonts.body, sizePt: 5, minSizePt: 7 } } };
    const { ruleWarnings } = assembleBook({ bookDetails: {}, manuscriptHtml: '<p>x</p>', rules: badRules });
    expect(ruleWarnings).toHaveLength(1);
  });

  it('handles a completely empty manuscript without throwing', () => {
    expect(() => assembleBook({ bookDetails: {}, manuscriptHtml: '', rules })).not.toThrow();
    const { html } = assembleBook({ bookDetails: {}, manuscriptHtml: '', rules });
    expect(html).toContain('mm-chapters');
  });
});
