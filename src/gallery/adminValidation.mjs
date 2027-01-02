export const ADMIN_DATA_LIMIT = 64 * 1024;
const encoder = new TextEncoder();
const appFields = 'name icon tagline description version size system website github author license notice store'.split(' ');
const translatedAppFields = 'name tagline description version size system author license notice'.split(' ');
const downloadFields = ['platform', 'platformEn', 'platformZh', 'note', 'noteEn', 'noteZh', 'size', 'sizeZh', 'hash', 'url'];

export const isAdminAppId = (id) => typeof id === 'string' && /^[a-z0-9-]{1,100}$/.test(id);
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isNonEmpty = (value) => typeof value === 'string' && !!value.trim();
const hasOptionalStrings = (value, names) => names.every((name) => !Object.hasOwn(value, name) || typeof value[name] === 'string');

const PREVIEW_HOSTS = new Set([
  'api.classsoftwarehub.cn',
  'classsoftwarehub.cn',
  'www.classsoftwarehub.cn',
  'submit.132614.xyz',
  'cshapi.132614.xyz',
  'classsoftwarehub.132614.xyz',
  'classsoftwarehub.us.ci',
  'classsoftwarehub.xfane.com'
]);

function isPreviewKey(key) {
  return typeof key === 'string' && key.length >= 8 && key.length <= 300
    && key.startsWith('preview/') && !key.includes('..') && !key.includes('//') && !key.includes('%')
    && !/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\?#]/.test(key)
    && key.split('/').every((part) => !!part && part !== '.' && part !== '..');
}

function normalizePreviewUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return '';
  if (/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/.test(trimmed)) return '';
  let url;
  try { url = new URL(trimmed); } catch { return ''; }
  if (url.protocol !== 'https:' || !PREVIEW_HOSTS.has(url.hostname) || url.pathname !== '/api/preview') return '';
  if (url.username || url.password || url.hash) return '';
  const keys = [...url.searchParams.keys()];
  if (keys.length !== 1 || keys[0] !== 'k') return '';
  const key = url.searchParams.get('k');
  return isPreviewKey(key) ? `https://api.classsoftwarehub.cn/api/preview?k=${encodeURIComponent(key)}` : '';
}

function validUrl(value, field) {
  if (value === undefined || value === '') return true;
  if (typeof value !== 'string' || /[\\\u0000-\u0020\u007f]/.test(value)) return false;
  if (field === 'icon' && /^data:image\/(?:png|webp|jpeg|gif);base64,[a-z0-9+/]+=*$/i.test(value)) return true;
  if (field === 'download' && /^oss:\/\/[\p{L}\p{N}_.()/-]+$/u.test(value)) {
    return !value.split('/').some((part) => part === '.' || part === '..');
  }
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validateAdminApp(text, id, categories, platforms) {
  const invalid = (code) => { throw new Error(code); };
  if (typeof text !== 'string') invalid('invalid-json');
  if (encoder.encode(text).length > ADMIN_DATA_LIMIT) invalid('too-large');
  let data;
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { invalid('invalid-json'); }
  if (!isObject(data) || !isAdminAppId(id) || data.id !== id) invalid('invalid-id');
  if (!isNonEmpty(data.name) || !isNonEmpty(data.category) || (categories && !categories.has(data.category))) invalid('invalid-fields');
  const strings = [...appFields, ...translatedAppFields.flatMap((key) => [`${key}En`, `${key}Zh`]), '维护备注'];
  if (!hasOptionalStrings(data, strings) || (Object.hasOwn(data, 'sort') && !Number.isFinite(data.sort))) invalid('invalid-fields');
  if (Object.hasOwn(data, 'platforms') && (!Array.isArray(data.platforms) || !data.platforms.every((key) => isNonEmpty(key) && (!platforms || platforms.has(key))))) invalid('invalid-fields');
  if (!['icon', 'website', 'github', 'store'].every((field) => validUrl(data[field], field))) invalid('invalid-url');
  if (Object.hasOwn(data, 'downloads')) {
    if (!Array.isArray(data.downloads) || !data.downloads.every((item) =>
      isObject(item) && typeof item.platform === 'string' && hasOptionalStrings(item, downloadFields)
      && (!Object.hasOwn(item, 'kind') || ['file', 'store', 'netdisk', 'page'].includes(item.kind)))) invalid('invalid-downloads');
    if (!data.downloads.every((item) => validUrl(item.url, 'download'))) invalid('invalid-url');
    if (!data.downloads.every((item) => !item.hash || /^(?:[a-f0-9]{32}|[a-f0-9]{40}|[a-f0-9]{56}|[a-f0-9]{64}|[a-f0-9]{96}|[a-f0-9]{128})$/i.test(item.hash))) invalid('invalid-hash');
  }
  if (Object.hasOwn(data, 'previews')) {
    if (!Array.isArray(data.previews) || data.previews.length > 5) invalid('invalid-previews');
    const normalized = [];
    for (const item of data.previews) {
      const url = normalizePreviewUrl(item);
      if (!url) invalid('invalid-previews');
      if (!normalized.includes(url)) normalized.push(url);
    }
    data.previews = normalized;
  }
  return data;
}
