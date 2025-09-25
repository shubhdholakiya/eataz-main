import { buildApiUrl } from './utils';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function requestJson<T>(path: string, { method = 'GET', body, signal }: { method?: HttpMethod; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const response = await fetch(buildApiUrl(path), {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(errorText || `Request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export interface RestaurantTable {
  id: string;
  tableNumber: string;
  name?: string | null;
  location?: string | null;
  seats?: number | null;
  qrCodeSlug: string;
  status?: 'OPEN' | 'OCCUPIED' | 'RESERVED';
  lastOrderAt?: string | null;
}

export interface FetchTablesResponse {
  tables: RestaurantTable[];
}

export async function fetchTables(signal?: AbortSignal): Promise<FetchTablesResponse> {
  return requestJson<FetchTablesResponse>('/api/tables', { signal });
}

export interface GenerateQrResponse {
  ok: boolean;
  table: {
    id: string;
    qrCodeSlug: string;
    deepLink: string;
  };
  assets: {
    svg: string;
    pngDataUrl: string;
  };
}

export async function generateTableQr(tableId: string): Promise<GenerateQrResponse> {
  return requestJson<GenerateQrResponse>(`/api/tables/${tableId}/qr`, {
    method: 'POST',
  });
}


