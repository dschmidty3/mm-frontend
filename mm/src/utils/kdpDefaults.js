// mm/src/utils/kdpDefaults.js
// Real Amazon KDP paperback formatting rules, sourced directly from KDP's own
// help center (not estimates) — used as the local fallback whenever the
// backend's formatting-rules endpoint is unavailable or returns a partial
// payload. Sources (fetched 2026-12-09):
//   - Set Trim Size, Bleed, and Margins: kdp.amazon.com/en_US/help/topic/GVBQ3CMEQW3W2VL6
//   - Format Front/Body/Back Matter:     kdp.amazon.com/en_US/help/topic/GDDYZG2C7RVF5N9J
//   - Format Images in Your Book:        kdp.amazon.com/en_US/help/topic/G202169030
//   - Paperback Fonts:                   kdp.amazon.com/en_US/help/topic/G202145450
//   - Create a Paperback Cover:          kdp.amazon.com/en_US/help/topic/G201953020
// Shapes mirror what getFormattingRules() in api/formattingRules.js resolves to.

// All trim sizes KDP offers for paperback. DesignStep only exposes 5x8 /
// 5.5x8.5 / 6x9 today, but the full catalog is kept here so a backend rules
// payload (or a future DesignStep option) can reference any of them.
export const TRIM_SIZES = {
  '5x8':       { key: '5x8',       label: '5" x 8"',       widthIn: 5,    heightIn: 8 },
  '5.06x7.81': { key: '5.06x7.81', label: '5.06" x 7.81"', widthIn: 5.06, heightIn: 7.81 },
  '5.25x8':    { key: '5.25x8',    label: '5.25" x 8"',    widthIn: 5.25, heightIn: 8 },
  '5.5x8.5':   { key: '5.5x8.5',   label: '5.5" x 8.5"',   widthIn: 5.5,  heightIn: 8.5 },
  '6x9':       { key: '6x9',       label: '6" x 9"',       widthIn: 6,    heightIn: 9 },
  '6.14x9.21': { key: '6.14x9.21', label: '6.14" x 9.21"', widthIn: 6.14, heightIn: 9.21 },
  '6.69x9.61': { key: '6.69x9.61', label: '6.69" x 9.61"', widthIn: 6.69, heightIn: 9.61 },
  '7x10':      { key: '7x10',      label: '7" x 10"',      widthIn: 7,    heightIn: 10 },
  '7.44x9.69': { key: '7.44x9.69', label: '7.44" x 9.69"', widthIn: 7.44, heightIn: 9.69 },
  '7.5x9.25':  { key: '7.5x9.25',  label: '7.5" x 9.25"',  widthIn: 7.5,  heightIn: 9.25 },
  '8x10':      { key: '8x10',      label: '8" x 10"',      widthIn: 8,    heightIn: 10 },
  '8.25x8.25': { key: '8.25x8.25', label: '8.25" x 8.25"', widthIn: 8.25, heightIn: 8.25 },
  '8.5x8.5':   { key: '8.5x8.5',   label: '8.5" x 8.5"',   widthIn: 8.5,  heightIn: 8.5 },
  '8.5x11':    { key: '8.5x11',    label: '8.5" x 11"',    widthIn: 8.5,  heightIn: 11 },
  '8.27x11.69':{ key: '8.27x11.69',label: '8.27" x 11.69"',widthIn: 8.27, heightIn: 11.69 },
};

export const DEFAULT_TRIM_KEY = '6x9';

export function resolveTrimKey(trim) {
  if (trim && TRIM_SIZES[trim]) return trim;
  // Tolerate alternate spellings seen elsewhere in the app ("55x85" vs "5.5x8.5").
  if (trim === '55x85') return '5.5x8.5';
  return DEFAULT_TRIM_KEY;
}

// KDP's bleed amount — the same 0.125" is used for interior bleed pages and
// for the wraparound cover (top/bottom/outside edges only; the inside/gutter
// edge never bleeds, since that's the bound edge of the book).
export const BLEED_IN = 0.125;

// Overall KDP paperback page-count bounds (implied by the margin table below:
// the inside-margin tiers start at 24 pages and top out at 828).
export const MIN_PAGE_COUNT = 24;
export const MAX_PAGE_COUNT = 828;

// KDP's REAL inside (gutter) margin table — the single most commonly missed
// rule: the gutter margin is driven by page count, not trim size. Top/bottom/
// outside margins have a flat KDP-stated minimum regardless of page count,
// which widens if bleed is enabled (bleed pages need more safety margin so
// trimming doesn't clip live content).
const GUTTER_MARGIN_TABLE = [
  { maxPages: 150, insideIn: 0.375 },
  { maxPages: 300, insideIn: 0.5 },
  { maxPages: 500, insideIn: 0.625 },
  { maxPages: 700, insideIn: 0.75 },
  { maxPages: 828, insideIn: 0.875 },
];

const OUTSIDE_MARGIN_MIN_NO_BLEED = 0.25;
const OUTSIDE_MARGIN_MIN_BLEED = 0.375;

/**
 * Resolves KDP's real margin requirements for a given estimated page count.
 * `hasBleed` widens the top/bottom/outside minimums per KDP's bleed guidance.
 * Margins returned are KDP's stated MINIMUMS — a little headroom is added to
 * top/bottom for readability, since KDP only enforces a floor, not an exact value.
 */
export function getMarginsForPageCount(pageCount, { hasBleed = false } = {}) {
  const pages = Math.max(MIN_PAGE_COUNT, Math.min(MAX_PAGE_COUNT, Number(pageCount) || MIN_PAGE_COUNT));
  const tier = GUTTER_MARGIN_TABLE.find((t) => pages <= t.maxPages) || GUTTER_MARGIN_TABLE[GUTTER_MARGIN_TABLE.length - 1];

  const outsideMin = hasBleed ? OUTSIDE_MARGIN_MIN_BLEED : OUTSIDE_MARGIN_MIN_NO_BLEED;

  return {
    insideIn: tier.insideIn,
    outsideIn: outsideMin,
    topIn: outsideMin,
    bottomIn: outsideMin,
    pageCountTier: `${pages <= 150 ? '24–150' : pages <= 300 ? '151–300' : pages <= 500 ? '301–500' : pages <= 700 ? '501–700' : '701–828'} pages`,
  };
}

// KDP's recommended body fonts (from the Paperback Fonts guide) and the hard
// minimum font size KDP will accept for body text — used both as sensible
// defaults and to validate a book's chosen size against KDP's floor.
export const RECOMMENDED_BODY_FONTS = [
  'Centaur', 'Garamond', 'Hightower Text', 'Palatino Linotype',
  'Constantia', 'Cambria', 'Times New Roman', 'Arial',
];
export const MIN_BODY_FONT_SIZE_PT = 7;

const FONT_STACKS = {
  serif: {
    body: `Garamond, 'EB Garamond', Palatino, 'Palatino Linotype', Georgia, 'Times New Roman', serif`,
    heading: `Cambria, Georgia, 'Times New Roman', serif`,
  },
  sans: {
    body: `Arial, 'Helvetica Neue', 'Segoe UI', sans-serif`,
    heading: `Arial, 'Helvetica Neue', 'Segoe UI', sans-serif`,
  },
  hybrid: {
    body: `Garamond, 'EB Garamond', Palatino, 'Palatino Linotype', Georgia, 'Times New Roman', serif`,
    heading: `Arial, 'Helvetica Neue', 'Segoe UI', sans-serif`,
  },
};

const LAYOUT_DENSITY = {
  compact:  { bodySizePt: 10.5, lineHeight: 1.3, paragraphSpacingPt: 2, indentIn: 0.25 },
  standard: { bodySizePt: 11,   lineHeight: 1.45, paragraphSpacingPt: 4, indentIn: 0.3 },
  spacious: { bodySizePt: 11.5, lineHeight: 1.65, paragraphSpacingPt: 8, indentIn: 0.35 },
};

// KDP's image rules (Format Images in Your Book): hard floor of 300 DPI,
// anything under 200 DPI is flagged low-resolution; images must be flattened
// (no layers/transparency) and inserted at 100% size, never scaled up after
// placement. Max upload size applies to the whole manuscript file, not a
// single image, but is kept here since it's the number KDP states.
export const IMAGE_RULES = {
  minDpi: 300,
  lowDpiWarningThreshold: 200,
  maxManuscriptFileSizeMb: 650,
};

// KDP's wraparound-cover spine-width formulas (Create a Paperback Cover),
// in inches per page. Not used for the interior preview, but kept alongside
// the other real rules as the basis for a future cover-export feature.
export const SPINE_WIDTH_PER_PAGE_IN = {
  bwWhite: 0.002252,
  bwCream: 0.0025,
  colorPremium: 0.002347,
  colorStandard: 0.002252,
};
export const SPINE_TEXT_MIN_PAGES = 79;
export const SPINE_TEXT_EDGE_CLEARANCE_IN = 0.0625;
export const COVER_MIN_DPI = 300;

/**
 * KDP's exact wraparound paperback-cover dimensions for a given trim size,
 * page count, and paper type: Cover Width = bleed + back + spine + front + bleed,
 * Cover Height = bleed + trim height + bleed.
 */
export function getCoverDimensions({ trim, pageCount, paperType = 'bwWhite' } = {}) {
  const trimKey = resolveTrimKey(trim);
  const { widthIn, heightIn } = TRIM_SIZES[trimKey];
  const perPage = SPINE_WIDTH_PER_PAGE_IN[paperType] ?? SPINE_WIDTH_PER_PAGE_IN.bwWhite;
  const pages = Math.max(MIN_PAGE_COUNT, Number(pageCount) || MIN_PAGE_COUNT);
  const spineWidthIn = Number((pages * perPage).toFixed(4));

  return {
    trimKey,
    spineWidthIn,
    spineTextAllowed: pages >= SPINE_TEXT_MIN_PAGES,
    coverWidthIn: Number((BLEED_IN + widthIn + spineWidthIn + widthIn + BLEED_IN).toFixed(4)),
    coverHeightIn: Number((BLEED_IN + heightIn + BLEED_IN).toFixed(4)),
    bleedIn: BLEED_IN,
  };
}

// Front/body/back-matter structure, straight from KDP's own suggested order
// (Format Front Matter, Body Matter, and Back Matter). `pageBreak` is always
// true (each section starts a fresh page) — KDP calls for right-facing-page
// starts specifically, which plain CSS @page print rules can't guarantee;
// see bookFormatter.js for how closely this gets approximated in HTML/CSS.
export const FRONT_MATTER_ORDER = [
  { id: 'halfTitle', label: 'Half-Title Page', hasPageNumber: false, hasHeader: false },
  { id: 'titlePage', label: 'Title Page', hasPageNumber: false, hasHeader: false },
  { id: 'copyright', label: 'Copyright Page', hasPageNumber: false, hasHeader: false },
  { id: 'dedication', label: 'Dedication', hasPageNumber: false, hasHeader: false, optional: true },
  { id: 'toc', label: 'Table of Contents', hasPageNumber: false, hasHeader: false },
];

export const BODY_MATTER_RULES = {
  firstChapterStartsRightPage: true,
  chapterHeaderSuppressed: true, // chapter opening pages carry no running header
  openingParagraphIndent: false, // first paragraph after a heading is never indented
  justified: true,
  pageNumberFormat: 'arabic',
};

// Resolves the font stack + layout density for a typography/layout combo,
// independent of trim/page count — exposed so utils/bookFormatter.js can use
// the exact same body-size/line-height numbers when estimating page count
// (margins depend on page count, so page count must be estimated first).
export function resolveFontsAndDensity(typography, layout) {
  const fontKey = FONT_STACKS[typography] ? typography : 'hybrid';
  return {
    fonts: FONT_STACKS[fontKey],
    density: LAYOUT_DENSITY[layout] || LAYOUT_DENSITY.standard,
  };
}

/**
 * Builds a full default rules object for a given trim/typography/layout
 * combo and an estimated page count (margins depend on page count per KDP).
 */
export function getDefaultFormattingRules({ trim, typography, layout, pageCount, hasBleed = false } = {}) {
  const trimKey = resolveTrimKey(trim);
  const trimSize = TRIM_SIZES[trimKey];
  const { fonts, density } = resolveFontsAndDensity(typography, layout);
  const margins = getMarginsForPageCount(pageCount, { hasBleed });

  return {
    source: 'default',
    trimSize,
    margins,
    bleed: { enabled: hasBleed, bleedIn: BLEED_IN },
    fonts: {
      body: { family: fonts.body, sizePt: density.bodySizePt, lineHeight: density.lineHeight, minSizePt: MIN_BODY_FONT_SIZE_PT },
      heading: { family: fonts.heading, weight: 700 },
      chapterTitle: { sizePt: 26, spaceBelowPt: 18 },
    },
    paragraph: {
      indentIn: density.indentIn,
      spaceAfterPt: density.paragraphSpacingPt,
      alignment: BODY_MATTER_RULES.justified ? 'justify' : 'left',
    },
    images: {
      maxWidthPercent: 100,
      minDpi: IMAGE_RULES.minDpi,
      lowDpiWarningThreshold: IMAGE_RULES.lowDpiWarningThreshold,
      colorMode: 'rgb',
      centered: true,
      captionFontSizePt: 9.5,
    },
    pageNumbers: { enabled: true, position: 'bottom-center', format: BODY_MATTER_RULES.pageNumberFormat, startAfterFrontMatter: true },
    runningHeaders: { enabled: true, leftPage: 'authorName', rightPage: 'bookTitle' },
    coverPage: { required: true, bleedIn: BLEED_IN },
    frontMatter: {
      includeHalfTitle: true,
      includeTitlePage: true,
      includeCopyrightPage: true,
      includeDedication: false,
      order: FRONT_MATTER_ORDER.map((s) => s.id),
    },
    bodyMatter: BODY_MATTER_RULES,
    tableOfContents: { enabled: true, title: 'Table of Contents', maxDepth: 2 },
  };
}
