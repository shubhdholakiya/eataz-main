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

export type OrderStatus = 'NEW' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED';

export interface OrderSummary {
  id: string;
  code?: string;
  table?: string | null;
  tableId?: string | null;
  status: OrderStatus;
  type?: string;
  totalCents?: number;
  placedAt?: string;
  createdAt?: string;
  items?: Array<{
    id?: string;
    name: string;
    quantity: number;
    priceCents?: number;
    notes?: string | null;
  }>;
  customerName?: string | null;
  customerPhone?: string | null;
  paymentMethod?: string | null;
}

export interface FetchOrdersParams {
  status?: OrderStatus | 'ALL';
  limit?: number;
  sort?: 'asc' | 'desc';
  search?: string;
}

export interface FetchOrdersResponse {
  orders: OrderSummary[];
}

export async function fetchOrders(params: FetchOrdersParams = {}, signal?: AbortSignal): Promise<FetchOrdersResponse> {
  const query = new URLSearchParams();

  if (params.status && params.status !== 'ALL') {
    query.set('status', params.status);
  }

  if (typeof params.limit === 'number') {
    query.set('limit', params.limit.toString());
  }

  if (params.sort) {
    query.set('sort', params.sort);
  }

  if (params.search) {
    query.set('search', params.search);
  }

  const path = `/api/orders${query.toString() ? `?${query.toString()}` : ''}`;
  return requestJson<FetchOrdersResponse>(path, { signal });
}

export interface UpdateOrderStatusPayload {
  status: Exclude<OrderStatus, 'NEW'>;
}

export async function updateOrderStatus(orderId: string, payload: UpdateOrderStatusPayload): Promise<{ order: OrderSummary }> {
  return requestJson<{ order: OrderSummary }>(`/api/orders/${orderId}/status`, {
    method: 'PUT',
    body: payload,
  });
}

export interface CreateOrderItemPayload {
  itemId: string;
  quantity: number;
  notes?: string;
}

export interface CreateOrderPayload {
  type: 'dine-in' | 'takeout' | 'delivery';
  tableId?: string;
  customerName?: string;
  customerPhone?: string;
  items: CreateOrderItemPayload[];
  payment?: {
    method: 'card' | 'cash';
    tipCents?: number;
  };
  notes?: string;
}

export async function createOrder(payload: CreateOrderPayload): Promise<{ order: OrderSummary }> {
  return requestJson<{ order: OrderSummary }>('/api/orders', {
    method: 'POST',
    body: payload,
  });
}

export interface SubscribeRealtimeOptions {
  onInserted?: (order: OrderSummary) => void;
  onUpdated?: (order: OrderSummary) => void;
}

export type RealtimeUnsubscribe = () => void;

export interface RealtimeChannelLike {
  unsubscribe: () => void;
}

export type RealtimeFactory = () => RealtimeChannelLike | null;

export function createOrdersRealtimeSubscription(factory: RealtimeFactory, { onInserted, onUpdated }: SubscribeRealtimeOptions = {}): RealtimeUnsubscribe {
  const channel = factory();

  if (!channel) {
    return () => {};
  }

  const safeOnInserted = onInserted ?? (() => {});
  const safeOnUpdated = onUpdated ?? (() => {});

  // Consumers must wire event handlers on the created channel
  // This helper simply normalises the teardown for callers.
  return () => {
    try {
      void safeOnInserted;
      void safeOnUpdated;
      channel.unsubscribe();
    } catch (error) {
      console.warn('[ordersRealtime] unsubscribe failed', error);
    }
  };
}

export interface KitchenOrderItem {
  id: string;
  name: string;
  quantity: number;
  notes?: string | null;
}

export interface KitchenOrder {
  id: string;
  code?: string;
  table?: string | null;
  status: OrderStatus;
  placedAt?: string;
  createdAt?: string;
  items: KitchenOrderItem[];
}

export interface FetchKitchenOrdersParams {
  status?: OrderStatus | 'ALL';
}

export interface FetchKitchenOrdersResponse {
  orders: KitchenOrder[];
}

export async function fetchKitchenOrders(params: FetchKitchenOrdersParams = {}, signal?: AbortSignal): Promise<FetchKitchenOrdersResponse> {
  const query = new URLSearchParams();
  if (params.status && params.status !== 'ALL') {
    query.set('status', params.status);
  }
  const path = `/api/kds/orders${query.toString() ? `?${query.toString()}` : ''}`;
  return requestJson<FetchKitchenOrdersResponse>(path, { signal });
}

export interface KitchenStatusTransitionPayload {
  status: OrderStatus;
}

export async function updateKitchenOrderStatus(orderId: string, payload: KitchenStatusTransitionPayload): Promise<{ order: KitchenOrder }> {
  return requestJson<{ order: KitchenOrder }>(`/api/kds/orders/${orderId}/status`, {
    method: 'PUT',
    body: payload,
  });
}


