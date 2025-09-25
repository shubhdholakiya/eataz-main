const DEFAULT_PUBLIC_URL = 'https://eataz.com';

const normalizeBaseUrl = (value: string | undefined): string => {
  if (!value || value.trim().length === 0) {
    return DEFAULT_PUBLIC_URL;
  }

  return value.replace(/\/$/, '');
};

export const buildTableDeepLink = (subdomain: string, qrCodeSlug: string): string => {
  const baseUrl = normalizeBaseUrl(process.env.PUBLIC_APP_URL);
  return `${baseUrl}/r/${subdomain}/table/${qrCodeSlug}`;
};
