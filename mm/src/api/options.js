// mm/src/api/options.js
// Fetches all dropdown option lists (ages, categories, channels, etc.) used throughout the workflow.
// Consumed exclusively by workflowContext.js via getWorkflowOptions().
import axios from 'axios';

// Fall back to production base URL when no env variable is set
const DEFAULT_API_BASE = 'https://manuscriptmagic.ai/services';
const API_BASE = process.env.REACT_APP_API_BASE_URL || DEFAULT_API_BASE;

// ── ID resolution ─────────────────────────────────────────────────────────────
// The backend returns endpoint-specific PascalCase ID fields
// (e.g. CategoryOptionId, AgeOptionId, SubcategoryOptionId).
// We find them with a case-insensitive /OptionId$/ regex so we don't need to
// hard-code every endpoint name.

// Extract the canonical numeric/string id from an option object.
// The regex /optionid$/i matches any field ending in "OptionId" case-insensitively.
function resolveId(x) {
  // Spec says "returns id and name" — try standard names first
  if (x.id != null) return String(x.id);
  if (x.Id != null) return String(x.Id);
  if (x.ID != null) return String(x.ID);

  const entries = Object.entries(x);

  // For subcategories: prefer any *OptionId key whose prefix isn't "Category"
  // (e.g. SubcategoryOptionId wins over CategoryOptionId)
  const nonCat = entries.find(([k]) => /optionid$/i.test(k) && !/^category/i.test(k));
  if (nonCat) return String(nonCat[1]);

  // Fall back to any *OptionId key (covers getCategoryOptions itself)
  const any = entries.find(([k]) => /optionid$/i.test(k));
  if (any) return String(any[1]);

  return '';
}

// Find the parent category id on a subcategory record.
// Avoids returning the record's own id by comparing against ownId.
function resolveCategoryId(x, ownId) {
  if (x.categoryId != null) return String(x.categoryId);
  if (x.CategoryId != null) return String(x.CategoryId);
  if (x.category_id != null) return String(x.category_id);

  // Subcategory records carry a CategoryOptionId that points to the parent.
  // Detect it by checking it's present AND different from the record's own id.
  if (x.CategoryOptionId != null && String(x.CategoryOptionId) !== ownId) {
    return String(x.CategoryOptionId);
  }

  return '';
}

// Tolerates both bare-array responses and wrapped objects like { success: true, categoryoptions: [] }
function extractArray(data) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [];

  // Backend wraps results as { success: true, categoryoptions: [...] }
  // Find the first property whose value is an array.
  for (const val of Object.values(data)) {
    if (Array.isArray(val)) return val;
  }
  return [];
}

// Normalize raw API data into a uniform array of { id, name, categoryId } objects.
// Entries with a missing id or name are filtered out to prevent broken dropdowns.
function normalizeOptions(data) {
  const raw = extractArray(data);

  return raw
    .map((x) => {
      const id = resolveId(x);
      const name = String(x.name ?? x.Name ?? '');
      const categoryId = resolveCategoryId(x, id);
      return { id, name, categoryId };
    })
    .filter((x) => x.id && x.name);
}

// ── Fetcher ───────────────────────────────────────────────────────────────────

// Generic fetcher for a single options endpoint; normalizes and logs the result.
// Input: endpoint string (e.g. "getAgeOptions.php")
// Output: normalized array of { id, name, categoryId }
async function getOptions(endpoint) {
  const resp = await axios.get(`${API_BASE}/${endpoint}`, {
    headers: { Accept: 'application/json' },
  });

  console.log(`[options] ${endpoint} raw:`, resp.data);

  const result = normalizeOptions(resp.data);

  console.log(`[options] ${endpoint} normalized (${result.length}):`, result);

  return result;
}

// ── Exports ───────────────────────────────────────────────────────────────────

export function getAgeOptions()          { return getOptions('getAgeOptions.php'); }
export function getCategoryOptions()     { return getOptions('getCategoryOptions.php'); }
export function getChannelOptions()      { return getOptions('getChannelOptions.php'); }
export function getDemographicOptions()  { return getOptions('getDemographicOptions.php'); }
export function getExperienceOptions()   { return getOptions('getExperienceOptions.php'); }
export function getSubcategoryOptions()  { return getOptions('getSubcategoryOptions.php'); }
export function getTagOptions()          { return getOptions('getTagOptions.php'); }

// Fetches all seven option lists in parallel using Promise.allSettled.
// Failed individual endpoints degrade gracefully to [] rather than crashing the whole workflow.
// Returns: { ages, categories, channels, demographics, experiences, subcategories, tags }
export async function getWorkflowOptions() {
  const keys = ['ages', 'categories', 'channels', 'demographics', 'experiences', 'subcategories', 'tags'];

  const fetchers = [
    getAgeOptions(),
    getCategoryOptions(),
    getChannelOptions(),
    getDemographicOptions(),
    getExperienceOptions(),
    getSubcategoryOptions(),
    getTagOptions(),
  ];

  const results = await Promise.allSettled(fetchers);

  const output = Object.fromEntries(
    keys.map((key, i) => {
      const r = results[i];
      if (r.status === 'rejected') {
        console.warn(`[options] ${key} failed:`, r.reason?.message || r.reason);
        return [key, []];
      }
      return [key, r.value];
    })
  );

  console.log('[options] getWorkflowOptions result:', output);
  return output;
}
