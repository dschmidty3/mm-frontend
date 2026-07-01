import axios from 'axios';

const DEFAULT_API_BASE = 'https://manuscriptmagic.ai/services';
const API_BASE = process.env.REACT_APP_API_BASE_URL || DEFAULT_API_BASE;

function normalizeOptions(data) {
  const raw = Array.isArray(data) ? data : data?.options || data?.data || [];

  return raw.map((x) => ({
    id: String(x.id ?? x.Id ?? x.ID ?? ''),
    name: String(x.name ?? x.Name ?? ''),
    categoryId: x.categoryId != null ? String(x.categoryId) : x.CategoryId != null ? String(x.CategoryId) : '',
  })).filter((x) => x.id && x.name);
}

async function getOptions(endpoint) {
  const resp = await axios.get(`${API_BASE}/${endpoint}`, {
    headers: {
      Accept: 'application/json',
    }
  });

  console.log(resp.data);

  return normalizeOptions(resp.data);
}

export function getAgeOptions() {
  return getOptions('getAgeOptions.php');
}

export function getCategoryOptions() {
  return getOptions('getCategoryOptions.php');
}

export function getChannelOptions() {
  return getOptions('getChannelOptions.php');
}

export function getDemographicOptions() {
  return getOptions('getDemographicOptions.php');
}

export function getExperienceOptions() {
  return getOptions('getExperienceOptions.php');
}

export function getSubcategoryOptions() {
  return getOptions('getSubcategoryOptions.php');
}

export function getTagOptions() {
  return getOptions('getTagOptions.php');
}

export async function getWorkflowOptions() {
  const [
    ages,
    categories,
    channels,
    demographics,
    experiences,
    subcategories,
    tags,
  ] = await Promise.all([
    getAgeOptions(),
    getCategoryOptions(),
    getChannelOptions(),
    getDemographicOptions(),
    getExperienceOptions(),
    getSubcategoryOptions(),
    getTagOptions(),
  ]);

  return {
    ages,
    categories,
    channels,
    demographics,
    experiences,
    subcategories,
    tags,
  };
}