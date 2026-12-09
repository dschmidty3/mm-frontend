// mm/src/api/formattingRules.js
// Fetches Amazon/KDP book-formatting rules (margins, fonts, image constraints, etc.)
// from the backend. Consumed by utils/bookFormatter.js for both the live preview
// (PreviewStep) and the final download (CompleteOrderStep/DownloadStep), so both
// surfaces are guaranteed to format the book identically.
import axios from 'axios';
import { getDefaultFormattingRules, resolveTrimKey } from '../utils/kdpDefaults';

const DEFAULT_API_BASE = 'https://manuscriptmagic.ai/services';
const API_BASE = process.env.REACT_APP_API_BASE_URL || DEFAULT_API_BASE;

// Deep-merges backend-provided rules over the local defaults so a backend response
// that only specifies a few fields (e.g. just margins) doesn't blow away the rest.
function deepMerge(base, override) {
  if (!override || typeof override !== 'object' || Array.isArray(override)) {
    return override === undefined ? base : override;
  }
  const out = { ...base };
  Object.keys(override).forEach((key) => {
    const baseVal = base?.[key];
    const overrideVal = override[key];
    if (
      baseVal && typeof baseVal === 'object' && !Array.isArray(baseVal) &&
      overrideVal && typeof overrideVal === 'object' && !Array.isArray(overrideVal)
    ) {
      out[key] = deepMerge(baseVal, overrideVal);
    } else if (overrideVal !== undefined && overrideVal !== null) {
      out[key] = overrideVal;
    }
  });
  return out;
}

// Backend may wrap the payload (e.g. { success: true, formattingRules: {...} }).
function unwrapRulesPayload(data) {
  if (!data || typeof data !== 'object') return null;
  if (data.margins || data.trimSize || data.fonts) return data;
  for (const val of Object.values(data)) {
    if (val && typeof val === 'object' && (val.margins || val.trimSize || val.fonts)) {
      return val;
    }
  }
  return null;
}

/**
 * Resolves the Amazon KDP formatting rules for a book.
 *
 * Input: { trim, typography, layout, bookType, pageCount, hasBleed } —
 * trim/typography/layout mirror workflowContext's `design` state; bookType
 * defaults to 'paperback'. `pageCount` should be an estimate from
 * bookFormatter.estimatePageCount — KDP's inside/gutter margin requirement
 * depends on page count, not just trim size, so it's required to resolve
 * accurate local-default margins (see kdpDefaults.getMarginsForPageCount).
 *
 * Output: a fully-populated rules object (see kdpDefaults.getDefaultFormattingRules
 * for the shape). Always resolves — backend failures fall back to local defaults
 * rather than rejecting, so preview/export never breaks because of this call.
 */
export async function getAmazonFormattingRules({ trim, typography, layout, bookType = 'paperback', pageCount, hasBleed = false } = {}) {
  const trimKey = resolveTrimKey(trim);
  const defaults = getDefaultFormattingRules({ trim: trimKey, typography, layout, pageCount, hasBleed });

  try {
    const resp = await axios.get(`${API_BASE}/getFormattingRules.php`, {
      params: { trimSize: trimKey, bookType, typography, layout, pageCount, hasBleed },
      headers: { Accept: 'application/json' },
    });

    const backendRules = unwrapRulesPayload(resp.data);
    if (!backendRules) {
      console.warn('[formattingRules] backend response had no recognizable rules; using defaults.');
      return defaults;
    }

    const merged = deepMerge(defaults, backendRules);
    merged.source = 'backend';
    return merged;
  } catch (err) {
    console.warn('[formattingRules] getFormattingRules.php unavailable, using local KDP defaults:', err?.message || err);
    return defaults;
  }
}
