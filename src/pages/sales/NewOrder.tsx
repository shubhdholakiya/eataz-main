import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ProtectedRouteV2 } from '@/components/ProtectedRouteV2';
import { BackButton } from '@/components/BackButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useDemoV2 } from '@/features/demo/hooks/useDemoV2';
import { supabase } from '@/integrations/supabase/client';
import { fetchMenu } from '@/lib/api/menu';
import { fetchTables } from '@/lib/api/tables';
import { createOrder } from '@/lib/api/orders';
import { tenantPath, useTenantHref } from '@/lib/urls';
import { useTenantSlug, useTenantStore } from '@/stores/tenantStore';
import { Banknote, CreditCard, Minus, Plus, Search, ShoppingCart, Users } from 'lucide-react';
import type { MenuCategory } from '@/lib/api/menu';

const TAX_RATE = 0.0825;

interface MenuItemShape {
  id: string;
  name: string;
  description?: string;
  price_cents: number;
  category_id: string;
  is_available?: boolean;
}

interface CartItem extends MenuItemShape {
  quantity: number;
  notes?: string;
}

interface TableOption {
  id: string;
  table_number: string;
  qr_slug?: string;
  location?: string | null;
}

const resolvePriceCents = (...values: Array<number | null | undefined>) => {
  for (const raw of values) {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return Math.round(raw);
    }
  }
  return 0;
};

const formatCurrency = (cents: number) => `$${(cents / 100).toFixed(2)}`;

const mapMenuCategory = (category: MenuCategory): MenuItemShape[] =>
  category.items.map((item) => ({
    id: item.id,
    name: item.name,
    description: item.description ?? undefined,
    price_cents: resolvePriceCents(item.priceCents),
    category_id: category.id,
    is_available: item.isEightySixed !== true,
  }));

const NewOrderContent = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { subdomain } = useParams<{ subdomain?: string }>();
  const tenantSlug = useTenantSlug();
  const ordersHref = useTenantHref('orders');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const activeRestaurantId = useTenantStore((state) => state.activeRestaurantId);
  const demoContext = useDemoV2();
  const source = searchParams.get('source') ?? 'counter';

  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [menuItems, setMenuItems] = useState<MenuItemShape[]>([]);
  const [tables, setTables] = useState<TableOption[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedTable, setSelectedTable] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderNotes, setOrderNotes] = useState('');
  const [guests, setGuests] = useState(1);
  const [loading, setLoading] = useState(false);

  const isDemoQuery = searchParams.get('mode') === 'demo';
  const isDemoEffective = isDemoQuery || demoContext.isDemo;

  const invalidateOperationalQueries = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    queryClient.invalidateQueries({ queryKey: ['orders', 'list'] });
    queryClient.invalidateQueries({ queryKey: ['orders', 'recent'] });
    queryClient.invalidateQueries({ queryKey: ['kds', 'orders'] });
    queryClient.invalidateQueries({ queryKey: ['kpis', 'today'] });
    queryClient.invalidateQueries({ queryKey: ['reports', 'sales'] });
    queryClient.invalidateQueries({ queryKey: ['payments', 'list'] });
    queryClient.invalidateQueries({ queryKey: ['tables'] });
    queryClient.invalidateQueries({ queryKey: ['inventory'] });
    queryClient.invalidateQueries({ queryKey: ['inventory', 'low'] });
  }, [queryClient]);

  useEffect(() => {
    if (isDemoEffective) {
      return;
    }

    if (!tenantSlug) {
      return;
    }

    const expectedPath = tenantPath(tenantSlug, 'sales/new');
    if (!subdomain && location.pathname !== expectedPath) {
      navigate(expectedPath, { replace: true });
    }
  }, [isDemoEffective, tenantSlug, subdomain, location.pathname, navigate]);

  useEffect(() => {
    const rawCart = sessionStorage.getItem('pos_preloaded_cart');
    if (!rawCart) {
      return;
    }

    try {
      const parsed = JSON.parse(rawCart) as {
        items?: Array<{ id?: string; name?: string; price_cents?: number; price_snapshot_cents?: number; quantity?: number; notes?: string; category_id?: string }>;
      };

      if (Array.isArray(parsed.items)) {
        const restored = parsed.items.map((item, index) => ({
          id: String(item.id ?? `restored-${index}`),
          name: item.name ?? `Item ${index + 1}`,
          description: undefined,
          price_cents: resolvePriceCents(item.price_cents, item.price_snapshot_cents),
          category_id: item.category_id ?? 'restored',
          is_available: true,
          quantity: Math.max(1, Number(item.quantity) || 1),
          notes: item.notes ?? undefined,
        }));
        setCart(restored);
      }
    } catch (error) {
      console.error('[NewOrder] failed to restore POS cart payload', error);
    } finally {
      sessionStorage.removeItem('pos_preloaded_cart');
    }
  }, []);

  useEffect(() => {
    if (!isDemoEffective) {
      return;
    }

    const demoItems = (demoContext.menuItems ?? []).map((item, index) => ({
      id: item.id ?? `demo-item-${index}`,
      name: item.name ?? `Menu Item ${index + 1}`,
      description: item.description ?? undefined,
      price_cents: resolvePriceCents(
        item.price_cents,
        item.price_snapshot_cents,
        typeof item.price === 'number' ? item.price * 100 : undefined
      ),
      category_id: item.category ? `demo:${item.category}` : 'demo:uncategorized',
      is_available: item.is_available !== false,
    }));

    setMenuItems(demoItems);

    const categoryEntries = Array.from(
      new Set(
        demoItems
          .map((entry) => entry.category_id)
          .filter(Boolean)
      )
    );

    setCategories(
      categoryEntries.map((id) => ({
        id,
        name: id.startsWith('demo:') ? id.slice(5) || 'Uncategorized' : id,
      }))
    );

    const demoTables = (demoContext.demoTables ?? []).map((table, index) => ({
      id: table.id ?? table.number ?? `demo-table-${index + 1}`,
      table_number: table.number ?? `${index + 1}`,
      qr_slug: table.qr_slug,
    }));

    if (demoTables.length > 0) {
      setTables(demoTables);
    } else {
      setTables(
        Array.from({ length: 12 }, (_, index) => ({
          id: `demo-table-${index + 1}`,
          table_number: `${index + 1}`,
        }))
      );
    }
  }, [demoContext.demoTables, demoContext.menuItems, isDemoEffective]);

  useEffect(() => {
    if (!activeRestaurantId || isDemoEffective) {
      return;
    }

    const abortController = new AbortController();

    const load = async () => {
      try {
        const [menuResponse, tablesResponse] = await Promise.allSettled([
          fetchMenu({ signal: abortController.signal }),
          fetchTables(abortController.signal),
        ]);

        if (menuResponse.status === 'fulfilled') {
          const categoriesData = menuResponse.value.categories ?? [];
          setCategories(categoriesData.map((category) => ({ id: category.id, name: category.name })));
          setMenuItems(categoriesData.flatMap(mapMenuCategory));
        }

        if (tablesResponse.status === 'fulfilled') {
          setTables(
            tablesResponse.value.tables.map((table, index) => ({
              id: table.id,
              table_number: table.tableNumber ?? `${index + 1}`,
              qr_slug: table.qrCodeSlug,
              location: table.location ?? null,
            }))
          );
        }
      } catch (error) {
        if (abortController.signal.aborted) {
          return;
        }

        console.error('[NewOrder] failed to load menu/tables', error);
        toast({
          title: 'Unable to load ordering data',
          description: 'Refresh the page or try again shortly.',
          variant: 'destructive',
        });
      }
    };

    load();

    return () => {
      abortController.abort();
    };
  }, [activeRestaurantId, isDemoEffective, toast]);

  useEffect(() => {
    if (source === 'counter') {
      setSelectedTable('');
      return;
    }

    if (tables.length === 0) {
      setSelectedTable('');
      return;
    }

    const tableExists = tables.some((table) => table.id === selectedTable);
    if (!tableExists) {
      setSelectedTable(tables[0].id);
    }
  }, [source, tables, selectedTable]);

  useEffect(() => {
    if (!activeRestaurantId) {
      return;
    }

    const channel = supabase
      .channel(`new-order-live-${activeRestaurantId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${activeRestaurantId}` },
        invalidateOperationalQueries
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'payments', filter: `restaurant_id=eq.${activeRestaurantId}` },
        invalidateOperationalQueries
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventory_items', filter: `restaurant_id=eq.${activeRestaurantId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['inventory'] });
          queryClient.invalidateQueries({ queryKey: ['inventory', 'low'] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeRestaurantId, invalidateOperationalQueries, queryClient]);

  const filteredItems = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return menuItems
      .filter((item) => item.is_available !== false)
      .filter((item) => selectedCategory === 'all' || item.category_id === selectedCategory)
      .filter((item) => {
        if (!normalizedSearch) {
          return true;
        }

        const haystack = `${item.name} ${item.description ?? ''}`.toLowerCase();
        return haystack.includes(normalizedSearch);
      });
  }, [menuItems, searchTerm, selectedCategory]);

  const subtotal = useMemo(
    () => cart.reduce((total, item) => total + item.price_cents * item.quantity, 0),
    [cart]
  );

  const taxAmount = useMemo(() => Math.round(subtotal * TAX_RATE), [subtotal]);
  const total = subtotal + taxAmount;

  const addToCart = useCallback((item: MenuItemShape) => {
    setCart((prev) => {
      const existing = prev.find((entry) => entry.id === item.id);
      if (existing) {
        return prev.map((entry) =>
          entry.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry
        );
      }

      return [...prev, { ...item, quantity: 1 }];
    });
  }, []);

  const updateQuantity = useCallback((itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((entry) =>
          entry.id === itemId
            ? { ...entry, quantity: Math.max(0, entry.quantity + delta) }
            : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  }, []);

  const handleCreateOrder = useCallback(
    async (paymentMethod: 'cash' | 'card') => {
      if (cart.length === 0) {
        toast({
          title: 'Cart is empty',
          description: 'Add at least one item before creating an order.',
          variant: 'destructive',
        });
        return;
      }

      if (!isDemoEffective && source !== 'counter' && !selectedTable) {
        toast({
          title: 'Select a table',
          description: 'Choose a table before submitting the order.',
          variant: 'destructive',
        });
        return;
      }

      if (isDemoEffective) {
        try {
          const tableLabel =
            source === 'counter'
              ? 'COUNTER'
              : tables.find((table) => table.id === selectedTable)?.table_number ?? '1';

          await demoContext.createCounterOrder({
            tableNumber: tableLabel,
            guests,
            notes: orderNotes || undefined,
            items: cart.map((item) => ({
              id: item.id,
              name: item.name,
              price_cents: item.price_cents,
              qty: item.quantity,
            })),
          });

          toast({
            title: 'Order created',
            description: 'Demo order has been placed successfully.',
          });
        } catch (error) {
          console.error('[NewOrder] demo order failed', error);
          toast({
            title: 'Unable to create demo order',
            description: 'Try again in a moment.',
            variant: 'destructive',
          });
          return;
        }

        setCart([]);
        setOrderNotes('');
        setGuests(1);
        setSelectedTable('');
        invalidateOperationalQueries();
        navigate(ordersHref, { replace: true });
        return;
      }

      try {
        setLoading(true);

        const response = await createOrder({
          type: source === 'counter' ? 'takeout' : 'dine-in',
          tableId: source === 'counter' ? undefined : selectedTable || undefined,
          notes: orderNotes || undefined,
          items: cart.map((item) => ({
            itemId: item.id,
            quantity: item.quantity,
            notes: item.notes,
          })),
          payment: {
            method: paymentMethod === 'card' ? 'card' : 'cash',
          },
          customerName: undefined,
        });

        const createdOrder = response.order;

        toast({
          title: 'Order created',
          description: createdOrder?.code
            ? `Order ${createdOrder.code} is now live.`
            : 'Order has been created successfully.',
        });

        setCart([]);
        setOrderNotes('');
        setGuests(1);
        if (source !== 'counter') {
          setSelectedTable('');
        }

        invalidateOperationalQueries();

        if (createdOrder?.id) {
          navigate(tenantPath(tenantSlug ?? undefined, `orders/${createdOrder.id}`), { replace: true });
        } else {
          navigate(ordersHref, { replace: true });
        }
      } catch (error) {
        console.error('[NewOrder] failed to create order', error);
        toast({
          title: 'Order creation failed',
          description: error instanceof Error ? error.message : 'Please try again.',
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    },
    [
      cart,
      demoContext,
      guests,
      invalidateOperationalQueries,
      isDemoEffective,
      navigate,
      orderNotes,
      ordersHref,
      selectedTable,
      source,
      tables,
      tenantSlug,
      toast,
    ]
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6">
        <div className="mb-6 flex flex-col gap-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <BackButton to={ordersHref} text="Back to Orders" />
              <div>
                <h1 className="text-3xl font-bold">
                  {source === 'counter' ? 'New Counter Order' : 'New Table Order'}
                </h1>
                <p className="text-muted-foreground">Create a new order for your guests</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={source === 'counter' ? 'default' : 'secondary'}>
                {source === 'counter' ? 'Counter Service' : 'Table Service'}
              </Badge>
              {isDemoEffective && <Badge variant="outline">Demo Mode</Badge>}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Menu Items</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-4">
                  <div className="flex-1">
                    <Label htmlFor="search">Search Items</Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="search"
                        placeholder="Search menu items..."
                        value={searchTerm}
                        onChange={(event) => setSearchTerm(event.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>
                  <div className="w-48">
                    <Label htmlFor="category">Category</Label>
                    <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                      <SelectTrigger>
                        <SelectValue placeholder="All Categories" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        {categories.map((category) => (
                          <SelectItem key={category.id} value={category.id}>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {filteredItems.length === 0 ? (
                    <div className="col-span-full rounded-lg border border-dashed border-muted-foreground/40 p-6 text-center text-sm text-muted-foreground">
                      No menu items found for this search.
                    </div>
                  ) : (
                    filteredItems.map((item) => (
                      <Card
                        key={item.id}
                        className="cursor-pointer transition hover:bg-accent"
                        onClick={() => addToCart(item)}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <h3 className="font-semibold">{item.name}</h3>
                              {item.description && (
                                <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                              )}
                              <p className="mt-2 text-lg font-bold text-primary">
                                {formatCurrency(item.price_cents)}
                              </p>
                            </div>
                            <Button size="sm" variant="secondary">
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  Order Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {source !== 'counter' && (
                  <div>
                    <Label htmlFor="table">Table</Label>
                    <Select value={selectedTable} onValueChange={setSelectedTable}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select Table" />
                      </SelectTrigger>
                      <SelectContent>
                        {tables.map((table) => (
                          <SelectItem key={table.id} value={table.id}>
                            Table {table.table_number}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div>
                  <Label htmlFor="guests">Number of Guests</Label>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setGuests((prev) => Math.max(1, prev - 1))}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="flex items-center gap-1 px-4">
                      <Users className="h-4 w-4" />
                      {guests}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setGuests((prev) => prev + 1)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div>
                  <Label htmlFor="notes">Order Notes</Label>
                  <Textarea
                    id="notes"
                    placeholder="Special instructions..."
                    value={orderNotes}
                    onChange={(event) => setOrderNotes(event.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Cart Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {cart.length === 0 ? (
                  <p className="py-4 text-center text-muted-foreground">Cart is empty</p>
                ) : (
                  <>
                    {cart.map((item) => (
                      <div key={item.id} className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="font-medium">{item.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {formatCurrency(item.price_cents)} each
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateQuantity(item.id, -1)}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-8 text-center">{item.quantity}</span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateQuantity(item.id, 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}

                    <Separator />

                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span>{formatCurrency(subtotal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Tax</span>
                        <span>{formatCurrency(taxAmount)}</span>
                      </div>
                      <div className="flex justify-between text-lg font-bold">
                        <span>Total</span>
                        <span>{formatCurrency(total)}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-4">
                      <Button
                        variant="outline"
                        onClick={() => handleCreateOrder('cash')}
                        disabled={loading}
                      >
                        <Banknote className="mr-2 h-4 w-4" />
                        Cash
                      </Button>
                      <Button onClick={() => handleCreateOrder('card')} disabled={loading}>
                        <CreditCard className="mr-2 h-4 w-4" />
                        Card
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

const NewOrderPage = () => (
  <ProtectedRouteV2 legacyPage="sales/new" allowDemo>
    <NewOrderContent />
  </ProtectedRouteV2>
);

export default NewOrderPage;
