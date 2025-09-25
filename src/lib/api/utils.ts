export const buildApiUrl = (path: string): string => {
  const base = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!base) {
    return path;
  }
  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base;
  return `${normalizedBase}${path}`;
};
