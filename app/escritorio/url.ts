export function urlSegura(valor: unknown): string {
  if (typeof valor !== 'string') return '';
  const t = valor.trim();
  if (!t || t.length > 600) return '';
  try {
    const u = new URL(t);
    return u.protocol === 'https:' ? u.toString() : '';
  } catch {
    return '';
  }
}
