import { buildApiUrl } from './utils';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
};

async function requestJson<T>(path: string, { method = 'GET', body, signal }: RequestOptions = {}): Promise<T> {
  const response = await fetch(buildApiUrl(path), {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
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

export interface MenuItemModifier {
  id: string;
  itemId?: string;
  name: string;
  priceDeltaCents?: number;
  createdAt?: number;
}

export interface MenuItem {
  id: string;
  name: string;
  description?: string | null;
  priceCents: number;
  taxRateBps?: number;
  isEightySixed?: boolean;
  categoryId: string;
  modifiers?: MenuItemModifier[];
  tags?: string[];
}

export interface MenuCategory {
  id: string;
  name: string;
  position: number;
  items: MenuItem[];
}

export interface FetchMenuResponse {
  categories: MenuCategory[];
}

export interface FetchMenuOptions {
  signal?: AbortSignal;
  includeInactive?: boolean;
}

export async function fetchMenu(options: FetchMenuOptions = {}): Promise<FetchMenuResponse> {
  const params = new URLSearchParams();
  if (!options.includeInactive) {
    params.set('activeOnly', 'true');
  }

  const path = params.size > 0 ? `/api/menu?${params.toString()}` : '/api/menu';
  return requestJson<FetchMenuResponse>(path, { signal: options.signal });
}

export interface ToggleItemEightySixResponse {
  item: MenuItem;
}

export async function toggleItemEightySix(itemId: string, isEightySixed: boolean): Promise<ToggleItemEightySixResponse> {
  return requestJson<ToggleItemEightySixResponse>(`/api/items/${itemId}/86`, {
    method: 'PATCH',
    body: { isEightySixed },
  });
}

export interface CategorySummary {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: number;
}

export async function fetchCategories(): Promise<CategorySummary[]> {
  const response = await requestJson<{ categories: CategorySummary[] }>('/api/categories');
  return response.categories;
}

export interface CreateCategoryInput {
  name: string;
  sortOrder?: number;
}

export async function createCategory(payload: CreateCategoryInput): Promise<CategorySummary> {
  const response = await requestJson<{ category: CategorySummary }>('/api/categories', {
    method: 'POST',
    body: payload,
  });
  return response.category;
}

export interface FetchItemsOptions {
  signal?: AbortSignal;
  activeOnly?: boolean;
}

export async function fetchItems(options: FetchItemsOptions = {}): Promise<MenuItem[]> {
  const params = new URLSearchParams();
  if (options.activeOnly) {
    params.set('activeOnly', 'true');
  }
  const path = params.size > 0 ? `/api/items?${params.toString()}` : '/api/items';
  const response = await requestJson<{ items: MenuItem[] }>(path, { signal: options.signal });
  return response.items;
}

export interface CreateMenuItemInput {
  categoryId: string;
  name: string;
  description?: string;
  priceCents: number;
  taxRateBps?: number;
  isActive?: boolean;
}

export async function createMenuItem(payload: CreateMenuItemInput): Promise<MenuItem> {
  const response = await requestJson<{ item: MenuItem }>('/api/items', {
    method: 'POST',
    body: payload,
  });
  return response.item;
}

export interface FetchModifiersOptions {
  itemId?: string;
  signal?: AbortSignal;
}

export async function fetchModifiers(options: FetchModifiersOptions = {}): Promise<MenuItemModifier[]> {
  const params = new URLSearchParams();
  if (options.itemId) {
    params.set('itemId', options.itemId);
  }
  const path = params.size > 0 ? `/api/modifiers?${params.toString()}` : '/api/modifiers';
  const response = await requestJson<{ modifiers: MenuItemModifier[] }>(path, {
    signal: options.signal,
  });
  return response.modifiers;
}

export interface CreateModifierInput {
  itemId: string;
  name: string;
  priceDeltaCents?: number;
}

export async function createModifier(payload: CreateModifierInput): Promise<MenuItemModifier> {
  const response = await requestJson<{ modifier: MenuItemModifier }>('/api/modifiers', {
    method: 'POST',
    body: payload,
  });
  return response.modifier;
}
