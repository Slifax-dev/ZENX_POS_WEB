import ApiServices from '../../api/apiServices'

/** Convert API upload paths (for example uploads/logos/store.png) to a URL. */
export default function resolveImageUri(value) {
  if (typeof value !== 'string') return '';
  const path = value.trim();
  if (!path) return '';
  if (/^(https?:|file:|content:|data:|asset:)/i.test(path)) return path;

  const base = String(ApiServices.Base_URL || '').replace(/\/+$/, '');
  const relativePath = path.replace(/^\/+/, '');
  return base ? `${base}/${relativePath}` : path;
}
