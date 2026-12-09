// mm/src/utils/buildFormattedBook.js
// Single composed pipeline: stored manuscript file -> extracted HTML ->
// estimated page count -> Amazon/KDP formatting rules -> fully assembled,
// styled book. Both PreviewStep (live preview) and the download/order step
// call this exact function so what the user previews and what they
// download are identical.
import { getAmazonFormattingRules } from '../api/formattingRules';
import { extractManuscriptHtml } from './extractManuscript';
import { assembleBook, estimateWordCount, estimatePageCount } from './bookFormatter';
import { MIN_PAGE_COUNT } from './kdpDefaults';

// Picks which stored IndexedDB file to format: prefers the one tagged/ordered
// as the main manuscript, falls back to the first file available.
export function selectManuscriptFile(storedFiles, manuscriptFiles) {
  if (!storedFiles || storedFiles.length === 0) return null;

  const mainMeta =
    manuscriptFiles?.find((f) => f.tag === 'Main Manuscript') || manuscriptFiles?.[0];

  return (
    storedFiles.find((f) => f.id === mainMeta?.id) ||
    storedFiles.find((f) => f.tag === 'Main Manuscript') ||
    storedFiles[0]
  );
}

/**
 * Input: { storedFiles, manuscriptFiles, bookDetails, design }
 *   - storedFiles: IndexedDB records from utils/fileStore.loadWorkflowFiles()
 *   - manuscriptFiles / bookDetails / design: workflowContext state
 *
 * Output: { html, css, rules, selectedFile, warning, wordCount, pageCountEstimate,
 *           imageWarnings, ruleWarnings }
 *   - html/css: ready to hand to TinyMceBookViewer or utils/exportBook.
 *   - rules: the resolved Amazon/KDP formatting rules (for display/debugging).
 *   - pageCountEstimate: used to pick KDP's page-count-dependent gutter margin
 *     (see kdpDefaults.getMarginsForPageCount) — an estimate, not a real count.
 *   - warning: non-fatal extraction message (e.g. unsupported file), if any.
 */
export async function buildFormattedBook({ storedFiles, manuscriptFiles, bookDetails, design }) {
  const selectedFile = selectManuscriptFile(storedFiles, manuscriptFiles);

  if (!selectedFile?.file) {
    const rules = await getAmazonFormattingRules({
      trim: design?.trim,
      typography: design?.typography,
      layout: design?.layout,
      pageCount: MIN_PAGE_COUNT,
    });
    const { html, css } = assembleBook({ bookDetails, manuscriptHtml: '', rules });
    return {
      html, css, rules, selectedFile: null,
      warning: 'No manuscript file uploaded yet.',
      wordCount: 0, pageCountEstimate: MIN_PAGE_COUNT,
      imageWarnings: [], ruleWarnings: [],
    };
  }

  const { html: manuscriptHtml, warning } = await extractManuscriptHtml(selectedFile.file);

  // KDP's inside/gutter margin depends on page count, so it must be estimated
  // BEFORE the final rules (and their margins) are resolved.
  const wordCount = estimateWordCount(manuscriptHtml);
  const pageCountEstimate = estimatePageCount({
    wordCount,
    trim: design?.trim,
    typography: design?.typography,
    layout: design?.layout,
  });

  const rules = await getAmazonFormattingRules({
    trim: design?.trim,
    typography: design?.typography,
    layout: design?.layout,
    pageCount: pageCountEstimate,
  });

  const { html, css, imageWarnings, ruleWarnings } = assembleBook({ bookDetails, manuscriptHtml, rules });

  return { html, css, rules, selectedFile, warning, wordCount, pageCountEstimate, imageWarnings, ruleWarnings };
}
