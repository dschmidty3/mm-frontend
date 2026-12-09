import {
  TRIM_SIZES,
  DEFAULT_TRIM_KEY,
  resolveTrimKey,
  getMarginsForPageCount,
  resolveFontsAndDensity,
  getDefaultFormattingRules,
  getCoverDimensions,
  MIN_PAGE_COUNT,
  MAX_PAGE_COUNT,
  MIN_BODY_FONT_SIZE_PT,
  SPINE_TEXT_MIN_PAGES,
  BLEED_IN,
} from './kdpDefaults';

describe('resolveTrimKey', () => {
  it('returns a known trim key unchanged', () => {
    expect(resolveTrimKey('5x8')).toBe('5x8');
    expect(resolveTrimKey('6x9')).toBe('6x9');
  });

  it('tolerates the legacy "55x85" spelling', () => {
    expect(resolveTrimKey('55x85')).toBe('5.5x8.5');
  });

  it('falls back to the default trim for unknown/missing values', () => {
    expect(resolveTrimKey('not-a-trim')).toBe(DEFAULT_TRIM_KEY);
    expect(resolveTrimKey(undefined)).toBe(DEFAULT_TRIM_KEY);
    expect(resolveTrimKey(null)).toBe(DEFAULT_TRIM_KEY);
  });

  it('every trim key resolves to a real TRIM_SIZES entry', () => {
    Object.keys(TRIM_SIZES).forEach((key) => {
      expect(TRIM_SIZES[resolveTrimKey(key)]).toBeDefined();
    });
  });
});

describe('getMarginsForPageCount — KDP real margin table', () => {
  it('uses the 0.375" gutter tier for 24-150 pages', () => {
    expect(getMarginsForPageCount(24).insideIn).toBe(0.375);
    expect(getMarginsForPageCount(150).insideIn).toBe(0.375);
  });

  it('uses the 0.5" gutter tier for 151-300 pages', () => {
    expect(getMarginsForPageCount(151).insideIn).toBe(0.5);
    expect(getMarginsForPageCount(300).insideIn).toBe(0.5);
  });

  it('uses the 0.625" gutter tier for 301-500 pages', () => {
    expect(getMarginsForPageCount(301).insideIn).toBe(0.625);
    expect(getMarginsForPageCount(500).insideIn).toBe(0.625);
  });

  it('uses the 0.75" gutter tier for 501-700 pages', () => {
    expect(getMarginsForPageCount(501).insideIn).toBe(0.75);
    expect(getMarginsForPageCount(700).insideIn).toBe(0.75);
  });

  it('uses the 0.875" gutter tier for 701-828 pages', () => {
    expect(getMarginsForPageCount(701).insideIn).toBe(0.875);
    expect(getMarginsForPageCount(828).insideIn).toBe(0.875);
  });

  it('clamps below MIN_PAGE_COUNT and above MAX_PAGE_COUNT', () => {
    expect(getMarginsForPageCount(1).insideIn).toBe(getMarginsForPageCount(MIN_PAGE_COUNT).insideIn);
    expect(getMarginsForPageCount(5000).insideIn).toBe(getMarginsForPageCount(MAX_PAGE_COUNT).insideIn);
  });

  it('defaults outside/top/bottom margins to KDP\'s 0.25" no-bleed minimum', () => {
    const m = getMarginsForPageCount(100, { hasBleed: false });
    expect(m.outsideIn).toBe(0.25);
    expect(m.topIn).toBe(0.25);
    expect(m.bottomIn).toBe(0.25);
  });

  it('widens outside/top/bottom margins to 0.375" when bleed is enabled', () => {
    const m = getMarginsForPageCount(100, { hasBleed: true });
    expect(m.outsideIn).toBe(0.375);
    expect(m.topIn).toBe(0.375);
    expect(m.bottomIn).toBe(0.375);
  });

  it('reports a human-readable page-count tier label', () => {
    expect(getMarginsForPageCount(50).pageCountTier).toMatch(/24.*150/);
    expect(getMarginsForPageCount(800).pageCountTier).toMatch(/701.*828/);
  });
});

describe('resolveFontsAndDensity', () => {
  it('returns the hybrid stack by default for an unknown typography key', () => {
    const { fonts } = resolveFontsAndDensity('nonsense', 'standard');
    expect(fonts.body).toMatch(/Garamond/);
    expect(fonts.heading).toMatch(/Arial|Helvetica/);
  });

  it('returns distinct serif/sans stacks for serif and sans typography', () => {
    const serif = resolveFontsAndDensity('serif', 'standard');
    const sans = resolveFontsAndDensity('sans', 'standard');
    expect(serif.fonts.body).not.toEqual(sans.fonts.body);
  });

  it('falls back to standard density for an unknown layout key', () => {
    const { density } = resolveFontsAndDensity('hybrid', 'nonsense');
    expect(density.bodySizePt).toBe(11);
  });

  it('compact/spacious layouts produce smaller/larger body sizes than standard', () => {
    const compact = resolveFontsAndDensity('hybrid', 'compact').density;
    const standard = resolveFontsAndDensity('hybrid', 'standard').density;
    const spacious = resolveFontsAndDensity('hybrid', 'spacious').density;
    expect(compact.bodySizePt).toBeLessThan(standard.bodySizePt);
    expect(spacious.bodySizePt).toBeGreaterThan(standard.bodySizePt);
  });
});

describe('getDefaultFormattingRules', () => {
  it('resolves a full rules object with all expected sections', () => {
    const rules = getDefaultFormattingRules({ trim: '6x9', typography: 'hybrid', layout: 'standard', pageCount: 100 });
    expect(rules.source).toBe('default');
    expect(rules.trimSize.widthIn).toBe(6);
    expect(rules.trimSize.heightIn).toBe(9);
    expect(rules.margins).toBeDefined();
    expect(rules.fonts.body.sizePt).toBeGreaterThan(0);
    expect(rules.fonts.body.minSizePt).toBe(MIN_BODY_FONT_SIZE_PT);
    expect(rules.images.minDpi).toBe(300);
    expect(rules.tableOfContents.enabled).toBe(true);
    expect(rules.frontMatter.order).toEqual(['halfTitle', 'titlePage', 'copyright', 'dedication', 'toc']);
  });

  it('threads the page-count estimate into margin resolution', () => {
    const small = getDefaultFormattingRules({ trim: '6x9', pageCount: 50 });
    const large = getDefaultFormattingRules({ trim: '6x9', pageCount: 800 });
    expect(small.margins.insideIn).toBe(0.375);
    expect(large.margins.insideIn).toBe(0.875);
  });

  it('bleed flag widens margins consistently with getMarginsForPageCount', () => {
    const noBleed = getDefaultFormattingRules({ trim: '6x9', pageCount: 100, hasBleed: false });
    const bleed = getDefaultFormattingRules({ trim: '6x9', pageCount: 100, hasBleed: true });
    expect(noBleed.bleed.enabled).toBe(false);
    expect(bleed.bleed.enabled).toBe(true);
    expect(bleed.margins.outsideIn).toBeGreaterThan(noBleed.margins.outsideIn);
  });

  it('defaults to a sensible rules object with no arguments at all', () => {
    expect(() => getDefaultFormattingRules()).not.toThrow();
    const rules = getDefaultFormattingRules();
    expect(rules.trimSize.key).toBe(DEFAULT_TRIM_KEY);
  });
});

describe('getCoverDimensions — KDP spine/cover formulas', () => {
  it('computes cover width as bleed + back + spine + front + bleed', () => {
    const { coverWidthIn, spineWidthIn } = getCoverDimensions({ trim: '6x9', pageCount: 200, paperType: 'bwWhite' });
    const expectedSpine = Number((200 * 0.002252).toFixed(4));
    expect(spineWidthIn).toBeCloseTo(expectedSpine, 4);
    expect(coverWidthIn).toBeCloseTo(BLEED_IN + 6 + expectedSpine + 6 + BLEED_IN, 4);
  });

  it('computes cover height as bleed + trim height + bleed', () => {
    const { coverHeightIn } = getCoverDimensions({ trim: '6x9', pageCount: 200 });
    expect(coverHeightIn).toBeCloseTo(BLEED_IN + 9 + BLEED_IN, 4);
  });

  it('flags spine text as disallowed under KDP\'s 79-page minimum', () => {
    expect(getCoverDimensions({ trim: '6x9', pageCount: 50 }).spineTextAllowed).toBe(false);
    expect(getCoverDimensions({ trim: '6x9', pageCount: SPINE_TEXT_MIN_PAGES }).spineTextAllowed).toBe(true);
  });

  it('different paper types produce different spine widths for the same page count', () => {
    const white = getCoverDimensions({ trim: '6x9', pageCount: 300, paperType: 'bwWhite' });
    const premiumColor = getCoverDimensions({ trim: '6x9', pageCount: 300, paperType: 'colorPremium' });
    expect(premiumColor.spineWidthIn).toBeGreaterThan(white.spineWidthIn);
  });
});
