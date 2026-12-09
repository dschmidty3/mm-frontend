// mm/src/utils/bookFormatter.js
// Core, backend-agnostic book-formatting engine. Pure functions that turn
// (manuscript HTML + Amazon/KDP formatting rules + book metadata) into the
// final styled HTML/CSS used by BOTH the TinyMCE live preview (PreviewStep)
// and the final export (CompleteOrderStep/DownloadStep) — one code path,
// so what the user previews is exactly what they download.
import {
  resolveTrimKey,
  resolveFontsAndDensity,
  TRIM_SIZES,
  MIN_PAGE_COUNT,
  MAX_PAGE_COUNT,
} from './kdpDefaults';
import { readImageDpi } from './imageDpi';

// ---------- small escaping/parsing helpers ----------

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hasDom() {
  return typeof window !== 'undefined' && typeof window.DOMParser !== 'undefined';
}

function parseFragment(html) {
  if (!hasDom()) return null;
  const doc = new window.DOMParser().parseFromString(`<div id="mm-root">${html}</div>`, 'text/html');
  return doc.getElementById('mm-root');
}

// ---------- plain text -> semantic HTML (used for .txt/.md and PDF text extraction) ----------

// Lines like "Chapter 1", "Chapter One:", "CHAPTER 3 - The Storm" become <h1> chapter headings.
const CHAPTER_LINE_RE = /^\s*(chapter|prologue|epilogue|part)\b[\s:.\-–—]*([a-z0-9ivxlc]*)[\s:.\-–—]*(.*)$/i;

/**
 * Converts raw extracted text (txt/md/pdf) into semantic chapter/paragraph HTML.
 * - Blank-line-separated blocks become paragraphs.
 * - A short line matching "Chapter N" / "Prologue" / "Part II" becomes an <h1>.
 * - Markdown-style "# Heading" / "## Heading" lines become <h1>/<h2>.
 */
export function textToManuscriptHtml(rawText) {
  const text = (rawText || '').replace(/\r\n/g, '\n').trim();
  if (!text) return '';

  const blocks = text.split(/\n{2,}/);
  const html = blocks
    .map((block) => {
      const line = block.trim();
      if (!line) return '';

      const mdHeading = line.match(/^(#{1,3})\s+(.*)$/);
      if (mdHeading) {
        const level = Math.min(2, mdHeading[1].length); // collapse ###+ into h2
        return `<h${level}>${escapeHtml(mdHeading[2])}</h${level}>`;
      }

      // Treat short, single-line blocks that look like a chapter marker as a heading.
      if (!line.includes('\n') && line.length <= 80 && CHAPTER_LINE_RE.test(line)) {
        return `<h1>${escapeHtml(line)}</h1>`;
      }

      const paragraphLines = line.split('\n').map((l) => escapeHtml(l.trim())).filter(Boolean);
      return `<p>${paragraphLines.join('<br/>')}</p>`;
    })
    .filter(Boolean)
    .join('\n');

  return html;
}

// ---------- page-count estimation ----------
// KDP's inside (gutter) margin requirement depends on the book's PAGE COUNT,
// not just its trim size (see kdpDefaults.getMarginsForPageCount) — so before
// final margins can be resolved, the pipeline needs a page-count estimate.
// KDP doesn't publish an exact words-per-page formula, so this is a
// transparent heuristic (scaled off a commonly-cited ~300 words/page for a
// 6"x9" trade paperback at 11pt/1.45 line-height), not an authoritative count.

export function estimateWordCount(html) {
  if (!html) return 0;
  const root = parseFragment(html);
  const text = root ? root.textContent : html.replace(/<[^>]+>/g, ' ');
  return (text.match(/\S+/g) || []).length;
}

const BASELINE_WORDS_PER_PAGE = 300; // ~6"x9", 11pt body, 1.45 line-height
const BASELINE_TRIM_AREA_SQIN = 6 * 9;
const ESTIMATED_FRONT_MATTER_PAGES = 6; // half-title, title, copyright, TOC

/**
 * Estimates total page count from manuscript word count + the trim size and
 * type density the book will actually be rendered at. Used only to pick the
 * correct KDP margin tier — never claimed as an exact pagination count.
 */
export function estimatePageCount({ wordCount, trim, typography, layout }) {
  const trimKey = resolveTrimKey(trim);
  const { widthIn, heightIn } = TRIM_SIZES[trimKey];
  const { density } = resolveFontsAndDensity(typography, layout);

  const areaFactor = (widthIn * heightIn) / BASELINE_TRIM_AREA_SQIN;
  const fontFactor = 11 / (density.bodySizePt || 11);
  const lineHeightFactor = 1.45 / (density.lineHeight || 1.45);
  const wordsPerPage = Math.max(150, Math.round(BASELINE_WORDS_PER_PAGE * areaFactor * fontFactor * lineHeightFactor));

  const bodyPages = Math.ceil((wordCount || 0) / wordsPerPage);
  const total = bodyPages + ESTIMATED_FRONT_MATTER_PAGES;

  return Math.max(MIN_PAGE_COUNT, Math.min(MAX_PAGE_COUNT, total));
}

// ---------- image rules ----------

/**
 * Walks manuscript HTML and applies Amazon/KDP-style image constraints:
 * centers images, caps their width to the printable area, and wraps any
 * image that has alt text in a <figure>/<figcaption> so captions render
 * consistently in both the preview and the export.
 */
export function applyImageRules(html, rules) {
  if (!html) return html;
  const root = parseFragment(html);
  if (!root) return html; // SSR/non-DOM environment: return unmodified

  const maxWidthPercent = rules?.images?.maxWidthPercent ?? 100;
  const images = Array.from(root.querySelectorAll('img'));

  images.forEach((img) => {
    img.style.maxWidth = `${maxWidthPercent}%`;
    img.style.height = 'auto';
    img.style.display = 'block';
    img.style.marginLeft = 'auto';
    img.style.marginRight = 'auto';
    img.setAttribute('loading', 'lazy');

    const alt = img.getAttribute('alt');
    const alreadyCaptioned = img.closest('figure');
    if (alt && alt.trim() && !alreadyCaptioned) {
      const figure = img.ownerDocument.createElement('figure');
      figure.className = 'mm-figure';
      const caption = img.ownerDocument.createElement('figcaption');
      caption.className = 'mm-figcaption';
      caption.textContent = alt.trim();
      img.replaceWith(figure);
      figure.appendChild(img);
      figure.appendChild(caption);
    }
  });

  return root.innerHTML;
}

/**
 * Scans manuscript HTML for embedded (data: URI) images and flags any whose
 * DPI metadata is readable and below KDP's stated thresholds (300 DPI
 * required; under 200 DPI is explicitly called out as low-resolution).
 * Images with no density metadata at all (very common) are skipped — their
 * DPI is unknown, not a violation, so they're never flagged.
 */
export function collectImageWarnings(html, rules) {
  if (!html) return [];
  const root = parseFragment(html);
  if (!root) return [];

  const minDpi = rules?.images?.minDpi ?? 300;
  const lowDpiThreshold = rules?.images?.lowDpiWarningThreshold ?? 200;
  const warnings = [];

  Array.from(root.querySelectorAll('img')).forEach((img, i) => {
    const src = img.getAttribute('src') || '';
    if (!src.startsWith('data:')) return; // can't inspect remote/blob images here

    const dpi = readImageDpi(src);
    if (dpi == null) return; // no density metadata present — unknown, not a violation

    if (dpi < lowDpiThreshold) {
      warnings.push({ index: i, dpi, severity: 'low', message: `Image ${i + 1} is ${dpi} DPI — below KDP's low-resolution threshold of ${lowDpiThreshold} DPI.` });
    } else if (dpi < minDpi) {
      warnings.push({ index: i, dpi, severity: 'warn', message: `Image ${i + 1} is ${dpi} DPI — KDP requires at least ${minDpi} DPI for print.` });
    }
  });

  return warnings;
}

// ---------- table of contents / index ----------

/**
 * Scans the manuscript body for h1/h2 headings, assigns each a stable id,
 * and returns both the id-annotated body HTML and a linked TOC built from it.
 * Used to generate the book's front-matter index.
 */
export function generateTableOfContents(bodyHtml, rules) {
  const root = parseFragment(bodyHtml);
  const tocTitle = rules?.tableOfContents?.title || 'Table of Contents';

  if (!root) {
    return { bodyHtml, tocHtml: '' };
  }

  const maxDepth = rules?.tableOfContents?.maxDepth ?? 2;
  const selector = maxDepth >= 2 ? 'h1, h2' : 'h1';
  const headings = Array.from(root.querySelectorAll(selector));

  if (headings.length === 0) {
    return { bodyHtml: root.innerHTML, tocHtml: '' };
  }

  const entries = headings.map((h, i) => {
    const id = `mm-chapter-${i + 1}`;
    h.id = id;
    const level = h.tagName === 'H1' ? 1 : 2;
    return { id, level, text: h.textContent.trim() };
  });

  const items = entries
    .map((e) => `<li class="mm-toc-item mm-toc-level-${e.level}"><a href="#${e.id}">${escapeHtml(e.text)}</a></li>`)
    .join('\n');

  const tocHtml = `
    <section class="mm-toc-page mm-front-matter mm-page-break">
      <h1 class="mm-toc-title">${escapeHtml(tocTitle)}</h1>
      <ul class="mm-toc-list">${items}</ul>
    </section>
  `;

  return { bodyHtml: root.innerHTML, tocHtml };
}

// ---------- front matter ----------
// Order and content follow KDP's own "Format Front Matter, Body Matter, and
// Back Matter" guide: half-title (title only) -> title page (title/subtitle/
// author) -> copyright -> optional dedication -> TOC. None of these carry a
// page number or running header per KDP's rule.

export function generateHalfTitlePageHtml({ title } = {}) {
  return `
    <section class="mm-half-title-page mm-front-matter">
      <h1 class="mm-half-title">${escapeHtml(title || 'Untitled Book')}</h1>
    </section>
  `;
}

export function generateTitlePageHtml({ title, author, subtitle } = {}) {
  return `
    <section class="mm-title-page mm-front-matter mm-page-break">
      <h1 class="mm-cover-title">${escapeHtml(title || 'Untitled Book')}</h1>
      ${subtitle ? `<h2 class="mm-cover-subtitle">${escapeHtml(subtitle)}</h2>` : ''}
      <div class="mm-cover-author">${escapeHtml(author || 'Unknown Author')}</div>
    </section>
  `;
}

export function generateCopyrightPageHtml({ title, author, year } = {}) {
  const y = year || new Date().getFullYear();
  return `
    <section class="mm-copyright-page mm-front-matter mm-page-break">
      <p>${escapeHtml(title || 'Untitled Book')}</p>
      <p>Copyright &copy; ${y} ${escapeHtml(author || 'Unknown Author')}</p>
      <p>All rights reserved. No part of this publication may be reproduced, distributed, or
      transmitted in any form or by any means without the prior written permission of the author,
      except in the case of brief quotations embodied in critical reviews and certain other
      noncommercial uses permitted by copyright law.</p>
    </section>
  `;
}

export function generateDedicationPageHtml(dedicationText) {
  if (!dedicationText || !dedicationText.trim()) return '';
  return `
    <section class="mm-dedication-page mm-front-matter mm-page-break">
      <p>${escapeHtml(dedicationText.trim())}</p>
    </section>
  `;
}

// ---------- CSS generation ----------

// `@page` print rules: trim size + margins, applied when exporting/printing.
export function buildPageCss(rules) {
  const w = rules?.trimSize?.widthIn ?? 6;
  const h = rules?.trimSize?.heightIn ?? 9;
  const m = rules?.margins || {};
  const top = m.topIn ?? 0.75;
  const bottom = m.bottomIn ?? 0.75;
  const inside = m.insideIn ?? 0.75;
  const outside = m.outsideIn ?? 0.5;

  return `
    @page {
      size: ${w}in ${h}in;
      margin-top: ${top}in;
      margin-bottom: ${bottom}in;
      margin-left: ${inside}in;
      margin-right: ${outside}in;
    }
  `;
}

// Content styling shared by the TinyMCE editor iframe AND the final exported
// document — fonts, paragraph rules, headings, images, cover/TOC layout.
// This is the single source of truth for "what the book looks like".
export function buildContentStyle(rules) {
  const body = rules?.fonts?.body || {};
  const heading = rules?.fonts?.heading || {};
  const chapterTitle = rules?.fonts?.chapterTitle || {};
  const para = rules?.paragraph || {};
  const w = rules?.trimSize?.widthIn ?? 6;
  const h = rules?.trimSize?.heightIn ?? 9;
  const m = rules?.margins || {};

  return `
    html, body {
      background: #fff;
      color: #1a1a1a;
    }
    body.mm-book-body {
      font-family: ${body.family || 'Georgia, serif'};
      font-size: ${body.sizePt || 11}pt;
      line-height: ${body.lineHeight || 1.45};
      max-width: ${w}in;
      margin: 0 auto;
      padding: ${m.topIn ?? 0.75}in ${m.outsideIn ?? 0.5}in ${m.bottomIn ?? 0.75}in ${m.insideIn ?? 0.75}in;
      box-sizing: border-box;
    }
    .mm-page-break { page-break-before: always; break-before: page; }

    .mm-book-body h1, .mm-book-body h2, .mm-book-body h3 {
      font-family: ${heading.family || 'Helvetica, Arial, sans-serif'};
      font-weight: ${heading.weight || 700};
      color: #111;
    }
    .mm-book-body h1 {
      font-size: ${chapterTitle.sizePt || 26}pt;
      margin-top: 0.6em;
      margin-bottom: ${(chapterTitle.spaceBelowPt || 18) / 12}em;
      text-align: center;
      page-break-before: always;
      break-before: page;
    }
    .mm-book-body h2 { font-size: 1.3em; margin-top: 1.2em; }

    .mm-book-body p {
      text-align: ${para.alignment || 'justify'};
      text-indent: ${para.indentIn ?? 0.3}in;
      margin: 0 0 ${(para.spaceAfterPt ?? 4) / 12}em 0;
      orphans: 2;
      widows: 2;
    }
    .mm-book-body p:first-of-type,
    .mm-book-body h1 + p,
    .mm-book-body h2 + p {
      text-indent: 0;
    }

    .mm-book-body img { max-width: 100%; height: auto; display: block; margin: 1em auto; }
    .mm-figure { margin: 1.2em auto; text-align: center; }
    .mm-figcaption {
      font-family: ${heading.family || 'Helvetica, Arial, sans-serif'};
      font-size: ${rules?.images?.captionFontSizePt || 9.5}pt;
      color: #555;
      margin-top: 0.4em;
    }

    .mm-half-title-page, .mm-title-page {
      page-break-after: always; break-after: page;
      min-height: ${h}in;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 1in;
      box-sizing: border-box;
    }
    .mm-half-title {
      font-family: ${heading.family || 'Helvetica, Arial, sans-serif'};
      font-size: 24pt;
      font-weight: 700;
    }
    .mm-cover-title {
      font-family: ${heading.family || 'Helvetica, Arial, sans-serif'};
      font-size: 32pt;
      font-weight: 800;
      margin-bottom: 0.3em;
    }
    .mm-cover-subtitle {
      font-family: ${body.family || 'Georgia, serif'};
      font-style: italic;
      font-size: 16pt;
      color: #444;
      margin-bottom: 1.2em;
    }
    .mm-cover-author {
      font-family: ${body.family || 'Georgia, serif'};
      font-size: 14pt;
      color: #333;
    }

    .mm-copyright-page, .mm-dedication-page {
      page-break-after: always; break-after: page;
      font-size: 9pt;
      color: #444;
      padding-top: 3in;
      text-align: center;
    }
    .mm-dedication-page { font-style: italic; font-size: 11pt; padding-top: 3.5in; }
    .mm-copyright-page p, .mm-dedication-page p { text-indent: 0; margin-bottom: 1em; }
    .mm-front-matter h1, .mm-front-matter h2 {
      page-break-before: avoid !important;
      break-before: avoid !important;
    }

    .mm-toc-page { page-break-after: always; break-after: page; }
    .mm-toc-title {
      text-align: center;
      page-break-before: avoid !important;
    }
    .mm-toc-list { list-style: none; padding: 0; margin: 1.5em 0; }
    .mm-toc-item { margin-bottom: 0.6em; }
    .mm-toc-item a { color: #1a1a1a; text-decoration: none; }
    .mm-toc-level-2 { margin-left: 1.2em; font-size: 0.95em; }
  `;
}

// ---------- rules validation ----------

/**
 * Checks the resolved rules against KDP's hard requirements (not just
 * house defaults) and returns plain-language warnings — e.g. a backend
 * override that sets body text under KDP's 7pt floor. Returns [] when
 * everything resolved is within KDP's stated bounds.
 */
export function validateFormattingRules(rules) {
  const warnings = [];
  const bodySize = rules?.fonts?.body?.sizePt;
  const minSize = rules?.fonts?.body?.minSizePt;

  if (bodySize != null && minSize != null && bodySize < minSize) {
    warnings.push(`Body font is ${bodySize}pt, below KDP's ${minSize}pt minimum for print.`);
  }

  return warnings;
}

// ---------- top-level assembly ----------

/**
 * Assembles the full, formatted book document from raw manuscript HTML,
 * following KDP's suggested front/body matter order: half-title -> title
 * page -> copyright -> optional dedication -> table of contents -> chapters.
 * Returns { html, css, bodyHtml, tocHtml, imageWarnings, ruleWarnings } —
 * `html` is ready to hand to the TinyMCE viewer for preview, or to the
 * exporter for the final download.
 */
export function assembleBook({ bookDetails = {}, manuscriptHtml = '', rules }) {
  const imageWarnings = collectImageWarnings(manuscriptHtml, rules);
  const ruleWarnings = validateFormattingRules(rules);

  const imagedHtml = applyImageRules(manuscriptHtml, rules);
  const { bodyHtml, tocHtml } = rules?.tableOfContents?.enabled !== false
    ? generateTableOfContents(imagedHtml, rules)
    : { bodyHtml: imagedHtml, tocHtml: '' };

  const fm = rules?.frontMatter || {};

  const halfTitleHtml = fm.includeHalfTitle !== false
    ? generateHalfTitlePageHtml(bookDetails)
    : '';

  const titlePageHtml = fm.includeTitlePage !== false
    ? generateTitlePageHtml(bookDetails)
    : '';

  const copyrightHtml = fm.includeCopyrightPage !== false
    ? generateCopyrightPageHtml(bookDetails)
    : '';

  const dedicationHtml = fm.includeDedication
    ? generateDedicationPageHtml(fm.dedicationText || bookDetails?.dedication)
    : '';

  const chapterSectionHtml = `<section class="mm-chapters mm-page-break">${bodyHtml}</section>`;

  const html = [halfTitleHtml, titlePageHtml, copyrightHtml, dedicationHtml, tocHtml, chapterSectionHtml]
    .filter(Boolean)
    .join('\n');
  const css = `${buildPageCss(rules)}\n${buildContentStyle(rules)}`;

  return { html, css, bodyHtml, tocHtml, imageWarnings, ruleWarnings };
}
