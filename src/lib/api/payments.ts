import { buildApiUrl } from './utils';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
};

async function requestJson<T>(path: string, { method = 'GET', body, signal, headers = {} }: RequestOptions = {}): Promise<T> {
  const response = await fetch(buildApiUrl(path), {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...headers,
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

export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded' | 'voided';

export interface PaymentRecord {
  id: string;
  orderId: string;
  amountCents: number;
  tipCents?: number | null;
  method: string;
  status: PaymentStatus;
  currency?: string;
  createdAt: string;
  capturedAt?: string | null;
  refundedAt?: string | null;
  customerName?: string | null;
  customerRating?: number | null;
}

export interface PaymentsSummary {
  totalCount: number;
  totalAmountCents: number;
  totalTipCents: number;
  refundedCount: number;
  refundedAmountCents: number;
}

export interface FetchPaymentsParams {
  from?: string;
  to?: string;
  status?: PaymentStatus | 'all';
  limit?: number;
}

export interface FetchPaymentsResponse {
  ok?: boolean;
  payments: PaymentRecord[];
  data?: PaymentRecord[];
  summary?: PaymentsSummary;
}

export async function fetchPayments(params: FetchPaymentsParams = {}, signal?: AbortSignal): Promise<FetchPaymentsResponse> {
  const query = new URLSearchParams();

  if (params.from) {
    query.set('from', params.from);
  }

  if (params.to) {
    query.set('to', params.to);
  }

  if (params.status && params.status !== 'all') {
    query.set('status', params.status);
  }

  if (typeof params.limit === 'number') {
    query.set('limit', params.limit.toString());
  }

  const search = query.toString();
  const path = `/api/payments${search ? `?${search}` : ''}`;
  const response = await requestJson<FetchPaymentsResponse>(path, { signal });

  if (!response.payments) {
    response.payments = response.data ?? [];
  }

  return response;
}

export interface ExportPaymentsCsvParams {
  from?: string;
  to?: string;
}

export async function exportPaymentsCsv(params: ExportPaymentsCsvParams = {}): Promise<Blob> {
  const query = new URLSearchParams();

  if (params.from) {
    query.set('from', params.from);
  }

  if (params.to) {
    query.set('to', params.to);
  }

  query.set('format', 'csv');

  const response = await fetch(buildApiUrl(`/api/reports/sales?${query.toString()}`), {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'text/csv,application/octet-stream',
    },
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(errorText || `CSV export failed with status ${response.status}`);
  }

  return await response.blob();
}
