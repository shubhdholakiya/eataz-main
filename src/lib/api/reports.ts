import { buildApiUrl } from './utils';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type ReportFormat = 'json' | 'csv';

async function request(path: string, { method = 'GET', format = 'json', signal }: { method?: HttpMethod; format?: ReportFormat; signal?: AbortSignal } = {}): Promise<Response> {
  return fetch(buildApiUrl(path), {
    method,
    credentials: 'include',
    headers: {
      'Accept': format === 'csv' ? 'text/csv' : 'application/json',
    },
    signal,
  });
}

async function requestJson<T>(path: string, options?: { method?: HttpMethod; signal?: AbortSignal }): Promise<T> {
  const response = await request(path, { ...options, format: 'json' });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(errorText || `Request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

async function requestCsv(path: string, options?: { method?: HttpMethod; signal?: AbortSignal }): Promise<string> {
  const response = await request(path, { ...options, format: 'csv' });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(errorText || `Request failed with status ${response.status}`);
  }

  return await response.text();
}

export interface SalesKpi {
  date: string;
  totalOrders: number;
  revenueCents: number;
  averageOrderCents?: number;
}

export interface SalesReportResponse {
  summary: {
    totalOrders: number;
    revenueCents: number;
    averageOrderCents: number;
  };
  series?: SalesKpi[];
}

export interface SalesReportParams {
  from: string;
  to: string;
}

export async function fetchSalesReport(params: SalesReportParams, signal?: AbortSignal): Promise<SalesReportResponse> {
  const query = new URLSearchParams({ from: params.from, to: params.to });
  return requestJson<SalesReportResponse>(`/api/reports/sales?${query.toString()}`, { signal });
}

export async function downloadSalesReportCsv(params: SalesReportParams, signal?: AbortSignal): Promise<string> {
  const query = new URLSearchParams({ from: params.from, to: params.to, format: 'csv' });
  return requestCsv(`/api/reports/sales?${query.toString()}`, { signal });
}

export interface ItemSalesRow {
  itemId: string;
  name: string;
  quantity: number;
  revenueCents: number;
}

export interface ItemsReportResponse {
  rows: ItemSalesRow[];
}

export async function fetchItemsReport(params: SalesReportParams, signal?: AbortSignal): Promise<ItemsReportResponse> {
  const query = new URLSearchParams({ from: params.from, to: params.to });
  return requestJson<ItemsReportResponse>(`/api/reports/items?${query.toString()}`, { signal });
}

export async function downloadItemsReportCsv(params: SalesReportParams, signal?: AbortSignal): Promise<string> {
  const query = new URLSearchParams({ from: params.from, to: params.to, format: 'csv' });
  return requestCsv(`/api/reports/items?${query.toString()}`, { signal });
}

export interface InventoryItem {
  id: string;
  name: string;
  onHand: number;
  reorderPoint: number;
  unit?: string;
}

export interface LowStockResponse {
  items: InventoryItem[];
}

export async function fetchLowStock(signal?: AbortSignal): Promise<LowStockResponse> {
  return requestJson<LowStockResponse>('/api/inventory/low-stock', { signal });
}
