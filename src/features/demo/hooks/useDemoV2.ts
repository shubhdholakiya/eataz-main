import { useState, useEffect, useCallback, useMemo, createContext, useContext, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import { createDemoAwareClient } from '@/integrations/supabase/client';
import { computeDemoKpis, subtotalAndTaxCents, type DemoOrder, type DemoOrderItem } from '@/lib/kpis/demoKpis';

export interface DemoContextType {
  // Demo state
  isDemo: boolean;
  demoRestaurantId: string | null;
  slug: string | null;
  demoJWT: string | null;
  demoToken: string | null;
  expiresAt: string | null;
  restaurantName: string | null;

  // Status
  isLoading: boolean;
  timeLeft: number;
  timeLeftFormatted: string;
  isExpired: boolean;

  // Demo data (in-memory exposure)
  orders: DemoOrder[];
  menuItems: DemoMenuItem[];
  ready: boolean;

  // KPIs derived from orders
  orderCount: number;
  todayOrdersCount: number;
  revenueCents: number;
  kitchenQueue: number;
  demoTables: Array<{ id: string; number: string; qr_slug?: string }>;

  // Actions
  createDemo: (name: string, desiredSlug: string, locationName?: string) => Promise<{ success: boolean; data?: Record<string, unknown>; error?: string }>;
  endDemo: () => Promise<void>;
  refreshDemo: () => Promise<void>;
  updateDemoOrderStatus: (orderId: string, newStatus: string) => Promise<void>;
  createCounterOrder: (input: {
    tableNumber: string;
    items: Array<{ id?: string; name: string; price_cents?: number; qty: number; modifiers?: Array<{ name: string; price_delta_cents?: number }> }>;
    guests?: number;
    notes?: string;
  }) => Promise<{ id: string; code: string }>;

  // QR codes
  sampleQRs: DemoQR[];
}

export interface DemoQR {
  table_id?: string;
  table_number?: string;
  qr_slug?: string;
  url?: string;
}

export interface DemoMenuItem {
  id: string;
  name: string;
  description?: string;
  price_snapshot_cents?: number;
  price_cents?: number;
  price?: number;
  category?: string;
  is_available?: boolean;
  prep_minutes?: number;
  rating?: number;
}

interface SeedMenuItem {
  id: string;
  name: string;
  price_snapshot_cents: number;
}

// Demo context
export const DemoContext = createContext<DemoContextType | null>(null);

const DEMO_STORAGE_KEYS = {
  JWT: 'eataz:demo_jwt_v2',
  RESTAURANT_ID: 'eataz:demo_restaurant_id_v2',
  SLUG: 'eataz:demo_slug_v2',
  EXPIRES_AT: 'eataz:demo_expires_at_v2',
  RESTAURANT_NAME: 'eataz:demo_restaurant_name_v2',
  SAMPLE_QRS: 'eataz:demo_sample_qrs_v2',
} as const;

// Demo orders/session keys
const ORDERS_V2 = 'eataz:demo_orders_v2';
const ORDERS_LEGACY = 'eataz:demo_orders';
const SESSION_ID = 'eataz:demo_session_id_v2';
const SEEDED_FLAG = 'eataz:demo_seeded_v2';

function parseJSON<T>(raw: string | null, label: string): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch (error) {
    logDevError(`failed to parse ${label}`, error);
    return null;
  }
}

function logDevError(context: string, error: unknown): void {
  if (import.meta.env?.DEV) {
    console.debug(`[useDemoV2] ${context}`, error);
  }
}

function safeRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    logDevError(`remove ${key} failed`, error);
  }
}

function safeSet(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    logDevError(`set ${key} failed`, error);
  }
}

function ensureOrderTotals(orders: DemoOrder[]): { orders: DemoOrder[]; updated: number } {
  let updated = 0;
  const normalized = orders.map((order) => {
    if (!order) return order;
    const items = order.order_items || order.demo_order_items || order.items || [];
    const totalsMissing = (order.total_cents ?? 0) <= 0;
    if (!totalsMissing || !Array.isArray(items) || items.length === 0) {
      return order;
    }
    const totals = subtotalAndTaxCents(order);
    updated += 1;
    return {
      ...order,
      subtotal_cents: totals.subtotal_cents,
      tax_cents: totals.tax_cents,
      total_cents: totals.total_cents,
      total_amount: totals.total_cents / 100,
    };
  });
  return { orders: normalized, updated };
}

function persistOrders(orders: DemoOrder[]): void {
  safeSet(ORDERS_V2, orders);
  safeSet(ORDERS_LEGACY, orders);
}

export function useDemoV2(): DemoContextType {
  const ctx = useContext(DemoContext);
  if (!ctx) {
    return {
      isDemo: false,
      demoRestaurantId: null,
      slug: null,
      demoJWT: null,
      demoToken: null,
      expiresAt: null,
      restaurantName: null,
      isLoading: false,
      timeLeft: 0,
      timeLeftFormatted: '00:00',
      isExpired: false,
      orders: [],
      menuItems: [],
      ready: false,
      orderCount: 0,
      todayOrdersCount: 0,
      revenueCents: 0,
      kitchenQueue: 0,
      demoTables: [],
      createDemo: async () => ({ success: false, error: 'Demo provider not available' }),
      endDemo: async () => {},
      refreshDemo: async () => {},
      updateDemoOrderStatus: async () => {},
      createCounterOrder: async () => ({ id: '', code: '' }),
      sampleQRs: [],
    };
  }
  return ctx;
}

export function useDemoProvider(): DemoContextType {
  const { toast } = useToast();

  const [isDemo, setIsDemo] = useState(false);
  const [demoRestaurantId, setDemoRestaurantId] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [demoJWT, setDemoJWT] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState<string | null>(null);
  const [sampleQRs, setSampleQRs] = useState<DemoQR[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [orders, setOrders] = useState<DemoOrder[]>([]);
  const [menuItems, setMenuItems] = useState<DemoMenuItem[]>([]);
  const [ready, setReady] = useState(false);
  const [dbDemoTables, setDbDemoTables] = useState<Array<{ id: string; table_number: string; qr_slug?: string }>>([]);
  const seededOnceRef = useRef(false);
  const ordersRef = useRef<DemoOrder[]>([]);
  const initialDbHandledRef = useRef(false);
  const keepSeedsRef = useRef(false);
  const topUpSeedsRef = useRef(false);
  const dbEmptyLoggedRef = useRef(false);
  const topUpLoggedRef = useRef(false);
  useEffect(() => { ordersRef.current = orders; }, [orders]);

  const timeLeftFormatted = useMemo(() => {
    const h = Math.floor(timeLeft / 3600);
    const m = Math.floor((timeLeft % 3600) / 60).toString().padStart(2, '0');
    const s = (timeLeft % 60).toString().padStart(2, '0');
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  }, [timeLeft]);
  const isExpired = isDemo && timeLeft <= 0;

  const loadDemoSession = useCallback(() => {
    try {
      const jwt = localStorage.getItem(DEMO_STORAGE_KEYS.JWT);
      const restaurantId = localStorage.getItem(DEMO_STORAGE_KEYS.RESTAURANT_ID);
      const demoSlug = localStorage.getItem(DEMO_STORAGE_KEYS.SLUG);
      const expires = localStorage.getItem(DEMO_STORAGE_KEYS.EXPIRES_AT);
      const name = localStorage.getItem(DEMO_STORAGE_KEYS.RESTAURANT_NAME);
      const qrs = localStorage.getItem(DEMO_STORAGE_KEYS.SAMPLE_QRS);
      if (jwt && restaurantId && demoSlug && expires) {
        const expMs = new Date(expires).getTime();
        const now = Date.now();
        if (expMs > now) {
          setIsDemo(true);
          setDemoJWT(jwt);
          setDemoRestaurantId(restaurantId);
          setSlug(demoSlug);
          setExpiresAt(expires);
          setRestaurantName(name);
          const parsedQRs = parseJSON<DemoQR[]>(qrs, 'sample_qrs');
          if (parsedQRs) {
            setSampleQRs(parsedQRs);
          }
          setTimeLeft(Math.floor((expMs - now) / 1000));
        } else {
          setIsDemo(false);
        }
      } else {
        setIsDemo(false);
      }
    } catch (error) {
      if (import.meta.env?.DEV) {
        console.debug('[useDemoV2] loadDemoSession failed', error);
      }
      setIsDemo(false);
    }
  }, []);

  // Initialize session + timer
  useEffect(() => { loadDemoSession(); }, [loadDemoSession]);
  useEffect(() => {
    if (!isDemo || !expiresAt) return;
    const id = setInterval(() => {
      const expMs = new Date(expiresAt).getTime();
      const now = Date.now();
      setTimeLeft(Math.max(0, Math.floor((expMs - now) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [isDemo, expiresAt]);

  // Load orders/menu from LS and subscribe to updates
  useEffect(() => {
    try {
      const lsOrdersRaw = localStorage.getItem(ORDERS_V2) || localStorage.getItem(ORDERS_LEGACY);
      const lsMenuRaw = localStorage.getItem('eataz:demo_menu_items_v2') || localStorage.getItem('eataz:demo_menu_items');
      const parsedOrders = parseJSON<DemoOrder[]>(lsOrdersRaw, 'orders');
      if (parsedOrders) {
        const { orders: normalizedOrders, updated } = ensureOrderTotals(parsedOrders);
        if (updated > 0) {
          persistOrders(normalizedOrders);
          if (import.meta.env?.DEV) {
            console.debug('[revenue] backfilled totals for', { count: updated });
          }
          window.dispatchEvent(new CustomEvent('demoOrdersUpdated', { detail: { orders: normalizedOrders, meta: { source: 'backfill' } } }));
        }
        ordersRef.current = normalizedOrders;
        setOrders(normalizedOrders);
      }
      const parsedMenu = parseJSON<DemoMenuItem[]>(lsMenuRaw, 'menu');
      if (parsedMenu) {
        setMenuItems(parsedMenu);
      }
    } catch (error) {
      if (import.meta.env?.DEV) {
        console.debug('[useDemoV2] failed to hydrate from localStorage', error);
      }
    }
    setReady(true);

    const applyOrders = (list: DemoOrder[] | undefined) => {
      const baseList = Array.isArray(list) ? list : [];
      const { orders: normalizedOrders, updated } = ensureOrderTotals(baseList);
      if (updated > 0) {
        persistOrders(normalizedOrders);
        if (import.meta.env?.DEV) {
          console.debug('[revenue] backfilled totals for', { count: updated });
        }
        window.dispatchEvent(new CustomEvent('demoOrdersUpdated', { detail: { orders: normalizedOrders, meta: { source: 'backfill' } } }));
      } else {
        persistOrders(normalizedOrders);
      }
      ordersRef.current = normalizedOrders;
      setOrders(normalizedOrders);
      setReady(true);
      if (import.meta.env?.DEV) {
        console.debug('[orders] event -> state updated', { count: normalizedOrders.length });
      }
    };

    const onOrders = (event: Event) => {
      const detail = (event as CustomEvent<{ orders?: DemoOrder[]; meta?: { source?: string } }>).detail;
      if (detail?.meta?.source === 'backfill') {
        return;
      }
      const incomingRaw = detail?.orders;
      const seededActive = localStorage.getItem(SEEDED_FLAG) === '1';
      const incoming = Array.isArray(incomingRaw) ? incomingRaw : undefined;
      const incomingHasSeed = Array.isArray(incoming)
        ? incoming.some((order) => String(order?.id ?? '').startsWith('seed_'))
        : false;
      const isSeedPayload = seededActive && Array.isArray(incoming)
        ? incoming.length > 0 && incoming.every((order) => String(order?.id ?? '').startsWith('seed_'))
        : false;

      if (!initialDbHandledRef.current && seededActive && !isSeedPayload) {
        initialDbHandledRef.current = true;
        if (!incoming || incoming.length === 0) {
          keepSeedsRef.current = true;
        } else if (incoming.length < 7) {
          topUpSeedsRef.current = true;
          topUpLoggedRef.current = false;
        }
      }

      if (
        initialDbHandledRef.current &&
        seededActive &&
        !keepSeedsRef.current &&
        !topUpSeedsRef.current &&
        Array.isArray(incoming) &&
        incoming.length > 0 &&
        incoming.length < 7 &&
        !incomingHasSeed
      ) {
        topUpSeedsRef.current = true;
        topUpLoggedRef.current = false;
      }

      if (keepSeedsRef.current && seededActive) {
        if (!incoming || incoming.length === 0) {
          if (import.meta.env?.DEV && !dbEmptyLoggedRef.current) {
            console.debug('[demo] DB empty - keeping seeds');
            dbEmptyLoggedRef.current = true;
          }
          const snapshot = ordersRef.current || [];
          persistOrders(snapshot);
          applyOrders(snapshot);
          return;
        }
        keepSeedsRef.current = false;
        dbEmptyLoggedRef.current = false;
        if (incoming.length < 7) {
          topUpSeedsRef.current = true;
          topUpLoggedRef.current = false;
        }
      }

      if (topUpSeedsRef.current && seededActive) {
        if (!incoming || incoming.length < 7 || incomingHasSeed) {
          const base: DemoOrder[] = Array.isArray(incoming)
            ? incoming.filter((order) => !String(order?.id ?? '').startsWith('seed_'))
            : [];
          const seenCodes = new Set(base.map((order) => order.order_code ?? order.orderCode ?? order.id));
          let added = 0;
          const seedSource = (ordersRef.current || []).filter((order) => String(order?.id ?? '').startsWith('seed_'));
          for (const seed of seedSource) {
            const code = seed?.order_code || seed?.orderCode || seed?.id;
            if (!seenCodes.has(code)) {
              base.push(seed);
              seenCodes.add(code);
              added++;
            }
            if (base.length >= 7) break;
          }
          if (import.meta.env?.DEV && !topUpLoggedRef.current) {
            console.debug('[demo] DB <7 - topping up with', added, 'seeded');
            topUpLoggedRef.current = true;
          }
          applyOrders(base);
          return;
        }
        topUpSeedsRef.current = false;
        topUpLoggedRef.current = false;
      }

      applyOrders(Array.isArray(incoming) ? incoming : []);
    };
    const onMenu = (event: Event) => {
      const detail = (event as CustomEvent<{ menuItems?: DemoMenuItem[] }>).detail;
      if (Array.isArray(detail?.menuItems)) {
        setMenuItems(detail.menuItems);
      }
      setReady(true);
    };
    window.addEventListener('demoOrdersUpdated', onOrders);
    window.addEventListener('demoMenuUpdated', onMenu);
    return () => {
      window.removeEventListener('demoOrdersUpdated', onOrders);
      window.removeEventListener('demoMenuUpdated', onMenu);
    };
  }, []);

  // Helper: seed fallback demo orders (at least minCount)
  const seedFallbackOrders = useCallback((minCount: number = 7): DemoOrder[] => {
    try {
      const now = Date.now();
      const hasMenu = Array.isArray(menuItems) && menuItems.length > 0;
      const fallbackMenu: SeedMenuItem[] = [
        { id: 'item_1', name: 'Margherita Pizza', price_snapshot_cents: 1299 },
        { id: 'item_2', name: 'Lemonade', price_snapshot_cents: 350 },
        { id: 'item_3', name: 'Caesar Salad', price_snapshot_cents: 999 },
        { id: 'item_4', name: 'Garlic Bread', price_snapshot_cents: 499 },
      ];
      const sourceMenu: SeedMenuItem[] = hasMenu
        ? menuItems.map((item) => ({
            id: item.id,
            name: item.name,
            price_snapshot_cents:
              typeof item.price_snapshot_cents === 'number'
                ? item.price_snapshot_cents
                : typeof item.price_cents === 'number'
                ? item.price_cents
                : typeof item.price === 'number'
                ? Math.round(item.price * 100)
                : 0,
          }))
        : fallbackMenu;

      let tables: string[] = [];
      const qrsRaw = localStorage.getItem(DEMO_STORAGE_KEYS.SAMPLE_QRS);
      const parsedQrs = parseJSON<DemoQR[]>(qrsRaw, 'seed sample_qrs');
      if (parsedQrs) {
        tables = parsedQrs
          .map((qr) => qr.table_number || '')
          .filter((value): value is string => Boolean(value));
      }
      if (tables.length === 0) {
        tables = Array.from({ length: 12 }, (_, i) => String(i + 1));
      }

      const pickItems = (count: number): DemoOrderItem[] => {
        const selections: DemoOrderItem[] = [];
        for (let i = 0; i < count; i += 1) {
          const menuEntry = sourceMenu[(i + Math.floor(Math.random() * sourceMenu.length)) % sourceMenu.length];
          const qty = 1 + (i % 2 === 0 ? 0 : 1);
          selections.push({
            item_id: menuEntry.id,
            item_name: menuEntry.name,
            quantity: qty,
            price_snapshot_cents: menuEntry.price_snapshot_cents,
          });
        }
        return selections;
      };

      const statusPlan = ['SERVED', 'SERVED', 'READY', 'PREPARING', 'PREPARING', 'NEW', 'NEW'];
      while (statusPlan.length < minCount) {
        statusPlan.push('NEW');
      }

      const seeded: DemoOrder[] = statusPlan.slice(0, Math.max(minCount, 7)).map((status, idx) => {
        const placedAt = new Date(now - (idx + 2) * 5 * 60 * 1000).toISOString();
        const orderItems = pickItems(1 + (idx % 3));
        const totals = subtotalAndTaxCents(orderItems);
        const tableNumber = tables[idx % tables.length] || '1';
        const seededOrder: DemoOrder = {
          id: `seed_${now}_${idx}`,
          order_code: `SEED-${(now + idx).toString(36).toUpperCase()}`,
          status,
          table_number: tableNumber,
          items: orderItems,
          placed_at: placedAt,
          created_at: placedAt,
          updated_at: placedAt,
          payment_method: 'CARD_TEST',
          notes: '',
          subtotal_cents: totals.subtotal_cents,
          tax_cents: totals.tax_cents,
          total_cents: totals.total_cents,
          total_amount: totals.total_cents / 100,
        };
        return seededOrder;
      });

      persistOrders(seeded);
      localStorage.setItem(SEEDED_FLAG, '1');
      ordersRef.current = seeded;
      setOrders(seeded);
      window.dispatchEvent(new CustomEvent('demoOrdersUpdated', { detail: { orders: seeded } }));
      if (import.meta.env?.DEV && !seededOnceRef.current) {
        console.debug('[demo] seeded', seeded.length, 'orders');
        seededOnceRef.current = true;
      }
      return seeded;
    } catch (error) {
      logDevError('seedFallbackOrders failed', error);
      return [];
    }
  }, [menuItems]);

  // Attempt to load demo tables from DB (DB-first when available)
  useEffect(() => {
    (async () => {
      try {
        if (!isDemo || !demoRestaurantId) return;
        const client = createDemoAwareClient(demoJWT || undefined);
        const { data, error } = await client
          .from('demo_tables')
          .select('id, table_number, qr_slug')
          .eq('demo_restaurant_id', demoRestaurantId)
          .eq('is_active', true)
          .order('table_number');
        if (!error && Array.isArray(data)) {
          const mapped = data
            .map((row) => ({
              id: String(row.id),
              table_number: String(row.table_number),
              qr_slug: row.qr_slug ?? undefined,
            }))
            .filter((row) => row.id && row.table_number);
          setDbDemoTables(mapped);
        }
      } catch (error) {
        logDevError('load demo tables failed', error);
      }
    })();
  }, [isDemo, demoRestaurantId, demoJWT]);

  // New session detection + first-boot seeding
  useEffect(() => {
    try {
      if (!isDemo) return;
      const jwt = demoJWT || localStorage.getItem(DEMO_STORAGE_KEYS.JWT) || '';
      const restId = demoRestaurantId || localStorage.getItem(DEMO_STORAGE_KEYS.RESTAURANT_ID) || '';
      if (!jwt) return; // not ready
      const currentSessionId = restId ? `${restId}:${jwt}` : jwt;
      const prev = localStorage.getItem(SESSION_ID);
      if (prev !== currentSessionId) {
        // Brand-new demo session: clear demo order keys + seeded flag
        safeRemove(ORDERS_V2);
        safeRemove(ORDERS_LEGACY);
        safeRemove(SEEDED_FLAG);
        safeRemove(SESSION_ID);
        initialDbHandledRef.current = false;
        keepSeedsRef.current = false;
        topUpSeedsRef.current = false;
        dbEmptyLoggedRef.current = false;
        topUpLoggedRef.current = false;
        localStorage.setItem(SESSION_ID, currentSessionId);
        // Seed initial orders
        seedFallbackOrders(7);
      } else {
        // Same session: if already seeded, don't reseed
        const seeded = localStorage.getItem(SEEDED_FLAG) === '1';
        if (seeded) {
          if (import.meta.env?.DEV) console.debug('[useDemoV2] session unchanged; seeded flag present');
        }
      }
    } catch (error) {
      logDevError('session guard failed', error);
    }
  }, [isDemo, demoJWT, demoRestaurantId, seedFallbackOrders]);

  // KPI selectors
  const { orderCount, todayOrdersCount, kitchenQueueCount, revenueTodayCents } = useMemo(
    () => computeDemoKpis(orders),
    [orders]
  );
  const revenueCents = revenueTodayCents;
  const kitchenQueue = kitchenQueueCount;

  // Demo tables selector: sample_qrs -> DB -> fallback 12
  const [demoTablesLogged, setDemoTablesLogged] = useState(false);
  const demoTablesMemo = useMemo(() => {
    let src: 'sample_qrs' | 'db' | 'fallback' = 'fallback';
    const qrsRaw = localStorage.getItem('eataz:demo_sample_qrs_v2');
    const parsedQrs = parseJSON<DemoQR[]>(qrsRaw, 'demoTables sample_qrs');
    if (parsedQrs && parsedQrs.length > 0) {
      const list = parsedQrs
        .filter((qr) => qr.table_number)
        .map((qr) => ({
          id: qr.qr_slug || qr.table_id || qr.table_number || '',
          number: String(qr.table_number ?? ''),
          qr_slug: qr.qr_slug,
        }))
        .filter((entry) => entry.id && entry.number);
      if (list.length > 0) {
        src = 'sample_qrs';
        return { list, src };
      }
    }
    if (dbDemoTables.length > 0) {
      src = 'db';
      return { list: dbDemoTables.map((t) => ({ id: t.id, number: String(t.table_number), qr_slug: t.qr_slug })), src };
    }
    // Fallback synthesized 12 tables
    const list = Array.from({ length: 12 }, (_, i) => ({ id: `table-${i + 1}`, number: String(i + 1) }));
    return { list, src };
  }, [dbDemoTables]);
  const demoTables = demoTablesMemo.list;
  useEffect(() => {
    if (import.meta.env?.DEV && !demoTablesLogged) {
      console.debug(`[useDemoV2] demoTables source=${demoTablesMemo.src} count=`, demoTables.length);
      setDemoTablesLogged(true);
    }
  }, [demoTablesLogged, demoTablesMemo, demoTables.length]);

  const refreshDemo = useCallback(async () => { loadDemoSession(); }, [loadDemoSession]);

  const createDemo = useCallback(async (name: string, desiredSlug: string, locationName?: string) => {
    const norm = (desiredSlug || name || 'demo')
      .toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').substring(0, 30);
    const data = {
      demo_jwt: `demo-jwt-${Math.random().toString(36).slice(2)}`,
      demo_restaurant_id: `demo-${Math.random().toString(36).slice(2)}`,
      slug: norm,
      expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      name: name || 'Demo Restaurant',
    };
    try {
      localStorage.setItem(DEMO_STORAGE_KEYS.JWT, data.demo_jwt);
      localStorage.setItem(DEMO_STORAGE_KEYS.RESTAURANT_ID, data.demo_restaurant_id);
      localStorage.setItem(DEMO_STORAGE_KEYS.SLUG, data.slug);
      localStorage.setItem(DEMO_STORAGE_KEYS.EXPIRES_AT, data.expires_at);
      localStorage.setItem(DEMO_STORAGE_KEYS.RESTAURANT_NAME, data.name);
      loadDemoSession();
      toast({ title: 'Demo Created!', description: `Your demo restaurant "${data.name}" is ready!` });
      return { success: true, data };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      return { success: false, error: message };
    }
  }, [loadDemoSession, toast]);

  const endDemo = useCallback(async () => {
    Object.values(DEMO_STORAGE_KEYS).forEach((k) => safeRemove(k));
    safeRemove(ORDERS_V2);
    safeRemove(ORDERS_LEGACY);
    safeRemove(SEEDED_FLAG);
    safeRemove(SESSION_ID);
    initialDbHandledRef.current = false;
    keepSeedsRef.current = false;
    topUpSeedsRef.current = false;
    dbEmptyLoggedRef.current = false;
    topUpLoggedRef.current = false;
    seededOnceRef.current = false;
    ordersRef.current = [];
    setOrders([]);
    window.dispatchEvent(new CustomEvent('demoOrdersUpdated', { detail: { orders: [] } }));
    if (import.meta.env?.DEV) console.debug('[demo] cleared local demo data');
    setIsDemo(false);
  }, []);

  const updateDemoOrderStatus = useCallback(async (orderId: string, newStatus: string) => {
    const nowIso = new Date().toISOString();
    const client = createDemoAwareClient(demoJWT || undefined);
    try {
      if (demoRestaurantId) {
        const { error } = await client
          .from('demo_orders')
          .update({ status: newStatus, updated_at: nowIso })
          .eq('id', orderId)
          .eq('demo_restaurant_id', demoRestaurantId);
        if (error) throw error;
        return;
      }
      throw new Error('No demo_restaurant_id');
    } catch (error) {
      logDevError('updateDemoOrderStatus fallback', error);
      const keyV2 = ORDERS_V2;
      const keyLegacy = ORDERS_LEGACY;
      const raw = localStorage.getItem(keyV2) || localStorage.getItem(keyLegacy);
      const parsed = parseJSON<DemoOrder[]>(raw, 'orders fallback update') || [];
      const updated = parsed.map((order) =>
        order.id === orderId ? { ...order, status: newStatus, updated_at: nowIso } : order
      );
      safeSet(keyV2, updated);
      safeSet(keyLegacy, updated);
      setOrders(updated);
      window.dispatchEvent(new CustomEvent('demoOrdersUpdated', { detail: { orders: updated } }));
    }
  }, [demoJWT, demoRestaurantId]);

  // Private helper: optimistically append order to state and localStorage
  const appendDemoOrderLocal = useCallback((orderDraft: {
    tableNumber: string;
    items: Array<{ id?: string; name: string; price_cents?: number; qty: number; modifiers?: Array<{ name: string; price_delta_cents?: number }> }>;
    guests?: number;
    notes?: string;
  }) => {
    const nowIso = new Date().toISOString();
    const toCents = (value?: number) => (typeof value === 'number' ? value : 0);
    const tableLabel = orderDraft.tableNumber || 'Counter';

    // Build order items with proper structure
    const orderItems = orderDraft.items.map((it) => ({
      id: `oi-${Math.random().toString(36).substring(2)}`,
      item_id: it.id || '',
      name_snapshot: it.name,
      quantity: it.qty,
      price_snapshot_cents: toCents(it.price_cents),
      notes: '', // Leave modifiers optional for now
    }));

    // Compute totals in cents (same way as util does)
    const subtotal_cents = orderItems.reduce((sum, item) => {
      const itemTotal = (item.price_snapshot_cents || 0) * (item.quantity || 0);
      return sum + itemTotal;
    }, 0);
    
    const tax_cents = 0; // Fine for fallback
    const total_cents = subtotal_cents + tax_cents;

    // Build minimal order object that list pages understand
    const newOrder: DemoOrder = {
      id: `optimistic-${Math.random().toString(36).substring(2)}`,
      order_code: `ORD-${Date.now()}`,
      status: 'NEW',
      placed_at: nowIso,
      restaurant_id: demoRestaurantId || '',
      table_number: tableLabel,
      order_items: orderItems,
      items: orderItems, // Also set items for compatibility
      subtotal_cents,
      tax_cents,
      total_cents,
      total_amount: total_cents / 100,
      payment_method: 'CARD_TEST',
      notes: orderDraft.notes || '',
      created_at: nowIso,
      updated_at: nowIso,
      source: 'COUNTER',
    };

    // Optimistically update state
    setOrders(prev => {
      const updated = [newOrder, ...prev];
      // Mirror to LS in both keys
      safeSet(ORDERS_V2, updated);
      safeSet(ORDERS_LEGACY, updated);
      // Dispatch event for other components
      window.dispatchEvent(new CustomEvent('demoOrdersUpdated', { detail: { orders: updated } }));
      // Update ref for consistency
      ordersRef.current = updated;
      return updated;
    });

    // Dev breadcrumb
    if (import.meta.env?.DEV) {
      console.debug('[createCounterOrder] optimistic append', { 
        code: newOrder.order_code, 
        items: orderDraft.items?.length || 0 
      });
    }

    return newOrder;
  }, [demoRestaurantId]);

  // Create counter order (truly optimistic and resilient)
  const createCounterOrder = useCallback(async (draft: {
    tableNumber?: string;
    table_number?: string;
    items: Array<{ 
      id?: string; 
      name?: string; 
      name_snapshot?: string;
      price_cents?: number; 
      price_snapshot_cents?: number;
      price?: number;
      qty?: number;
      quantity?: number;
      notes?: string;
      modifiers?: Array<{ name: string; price_delta_cents?: number }> 
    }>;
    guests?: number;
    notes?: string;
  }): Promise<{ id: string; code: string }> => {
    // Demo path only
    if (!isDemo) {
      throw new Error('createCounterOrder only works in demo mode');
    }

    const nowIso = new Date().toISOString();
    const tableLabel = String(draft.tableNumber || draft.table_number || '1');

    // Build optimistic order items with flexible fields
    const orderItems = (draft.items || []).map((item) => ({
      id: `oi-${Math.random().toString(36).substring(2)}`,
      name_snapshot: item.name || item.name_snapshot || 'Unknown Item',
      price_snapshot_cents: item.price_snapshot_cents ?? item.price_cents ?? Math.round((item.price || 0) * 100),
      quantity: Number(item.quantity || item.qty || 1),
      notes: item.notes || ''
    }));

    // Totals in cents
    const subtotal_cents = orderItems.reduce((sum, item) => {
      return sum + (item.price_snapshot_cents * item.quantity);
    }, 0);
    const tax_cents = 0;
    const total_cents = subtotal_cents + tax_cents;

    const optimisticOrder: DemoOrder = {
      id: `optimistic-${Math.random().toString(36).substring(2)}`,
      code: `ORD-${Date.now()}`,
      order_code: `ORD-${Date.now()}`,
      status: 'NEW',
      placed_at: nowIso,
      restaurant_id: demoRestaurantId || '',
      table_number: tableLabel,
      order_items: orderItems,
      items: orderItems,
      subtotal_cents,
      tax_cents,
      total_cents,
      total_amount: total_cents / 100,
      payment_method: 'CARD_TEST',
      notes: draft.notes || '',
      created_at: nowIso,
      updated_at: nowIso,
      source: 'COUNTER',
    };

    // Immediately update state
    setOrders(prev => {
      const updated = [optimisticOrder, ...prev];
      // Mirror to both LS keys
      safeSet(ORDERS_V2, updated);
      safeSet(ORDERS_LEGACY, updated);
      // Dispatch event
      window.dispatchEvent(new CustomEvent('demoOrdersUpdated', { detail: { orders: updated } }));
      // Update ref
      ordersRef.current = updated;
      return updated;
    });

    // Dev log
    if (import.meta.env?.DEV) {
      console.debug('[createCounterOrder] optimistic append', optimisticOrder.code);
    }

    // Return immediately (don't await DB)
    const result = { id: optimisticOrder.id, code: optimisticOrder.code };

    // Fire DB insert in background (demo-aware client with x-demo-token)
    if (demoRestaurantId && demoJWT) {
      try {
        const client = createDemoAwareClient(demoJWT);
        const { data: locData } = await client
          .from('demo_locations')
          .select('id')
          .eq('demo_restaurant_id', demoRestaurantId)
          .limit(1)
          .single();
        const { data: tblData } = await client
          .from('demo_tables')
          .select('id')
          .eq('demo_restaurant_id', demoRestaurantId)
          .eq('table_number', tableLabel)
          .limit(1)
          .maybeSingle();

        const insertOrder = {
          demo_restaurant_id: demoRestaurantId,
          table_id: tblData?.id || null,
          location_id: locData?.id || null,
          order_code: optimisticOrder.code,
          status: 'NEW',
          guest_count: draft.guests ?? 1,
          subtotal_cents,
          tax_cents,
          service_charge_cents: 0,
          tip_cents: 0,
          total_cents,
          notes: draft.notes || null,
          placed_at: nowIso,
          source: 'COUNTER',
        };

        const { data: orderRows, error: orderErr } = await client
          .from('demo_orders')
          .insert(insertOrder)
          .select('id, order_code')
          .limit(1);
        
        if (orderErr) throw orderErr;
        const orderId = orderRows?.[0]?.id as string;

        if (orderId) {
          const itemsRows = orderItems.map((item) => ({
            order_id: orderId,
            item_id: null,
            quantity: item.quantity,
            price_snapshot_cents: item.price_snapshot_cents,
            name_snapshot: item.name_snapshot,
            modifiers_json: JSON.stringify([]),
          }));
          await client.from('demo_order_items').insert(itemsRows);
        }

        // On success: find optimistic entry by code, replace with DB row
        setOrders(prev => {
          const updated = prev.map(order => 
            order.order_code === optimisticOrder.code 
              ? { 
                  ...order, 
                  id: orderId, // Update with real DB ID
                }
              : order
          );
          // Update both LS mirrors
          safeSet(ORDERS_V2, updated);
          safeSet(ORDERS_LEGACY, updated);
          // Re-dispatch event
          window.dispatchEvent(new CustomEvent('demoOrdersUpdated', { detail: { orders: updated } }));
          // Update ref
          ordersRef.current = updated;
          return updated;
        });

        // Dev log
        if (import.meta.env?.DEV) {
          console.debug('[createCounterOrder] DB success — reconciled by code', optimisticOrder.code);
        }

      } catch (e) {
        // On any error: keep optimistic entry
        if (import.meta.env?.DEV) {
          console.warn('[createCounterOrder] DB failed — kept optimistic', optimisticOrder.code);
        }
      }
    }

    return result;
  }, [isDemo, demoRestaurantId, demoJWT]);
  return {
    isDemo,
    demoRestaurantId,
    slug,
    demoJWT,
    demoToken: demoJWT,
    expiresAt,
    restaurantName,
    isLoading,
    timeLeft,
    timeLeftFormatted,
    isExpired,
    orders,
    menuItems,
    ready,
    orderCount,
    todayOrdersCount,
    revenueCents,
    kitchenQueue,
    demoTables,
    createDemo,
    endDemo,
    refreshDemo,
    updateDemoOrderStatus,
    createCounterOrder,
    sampleQRs,
  };
}
