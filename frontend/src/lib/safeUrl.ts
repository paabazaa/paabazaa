/**
 * URL guard for user-supplied links. Only http(s) (and mailto when allowed) or
 * relative paths survive; javascript:, data:, vbscript: and friends become ''.
 */
export function safeHref(raw: unknown, opts: { mailto?: boolean } = {}): string {
  if (typeof raw !== 'string') return '';
  // Browsers ignore tabs/newlines/control chars inside a scheme, so remove them before checking.
  const url = raw.replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, '');
  if (!url) return '';
  const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(url);
  if (!scheme) {
    // Relative URL; reject protocol-relative "//host" only when it hides a backslash trick.
    return url.startsWith('\\') ? '' : raw.trim();
  }
  const s = scheme[1].toLowerCase();
  if (s === 'http' || s === 'https' || (opts.mailto && s === 'mailto')) return raw.trim();
  return '';
}
