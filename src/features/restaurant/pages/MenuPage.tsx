import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { useTenantStore } from '@/stores/tenantStore';
import { fetchMenu, toggleItemEightySix, type MenuCategory, type MenuItem } from '@/lib/api/menu';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Search, Menu as MenuIcon, Star, Zap, ShieldAlert } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const priceFormatter = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
});

function formatCurrency(cents: number | undefined): string {
  if (typeof cents !== 'number') return priceFormatter.format(0);
  return priceFormatter.format(cents / 100);
}

const MenuPage = () => {
  const { activeRestaurantId } = useTenantStore();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'favourites'>('all');

  const menuQuery = useQuery({
    queryKey: ['menu', 'items', { restaurantId: activeRestaurantId }],
    queryFn: ({ signal }) => fetchMenu({ signal, includeInactive: true }),
    enabled: Boolean(activeRestaurantId),
  });

  const categories = menuQuery.data?.categories ?? [];

  const filteredCategories = useMemo(() => {
    if (!searchTerm) {
      return categories;
    }
    const term = searchTerm.toLowerCase();
    return categories
      .map((category) => ({
        ...category,
        items: category.items.filter((item) =>
          item.name.toLowerCase().includes(term) ||
          item.description?.toLowerCase().includes(term),
        ),
      }))
      .filter((category) => category.items.length > 0);
  }, [categories, searchTerm]);

  const toggleMutation = useMutation({
    mutationFn: ({ itemId, isEightySixed }: { itemId: string; isEightySixed: boolean }) => toggleItemEightySix(itemId, isEightySixed),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu', 'items'] });
      toast({ title: 'Menu updated', description: 'Item availability changed.' });
    },
    onError: (error: unknown) => {
      toast({
        title: 'Unable to update item',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  useEffect(() => {
    if (!activeRestaurantId) {
      return;
    }

    const categoriesChannel = supabase
      .channel(`menu-categories-${activeRestaurantId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'menu_categories',
        filter: `restaurant_id=eq.${activeRestaurantId}`,
      }, () => {
        console.debug('[MenuPage] category change received');
        queryClient.invalidateQueries({ queryKey: ['menu', 'items'] });
      })
      .subscribe();

    const itemsChannel = supabase
      .channel(`menu-items-${activeRestaurantId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'menu_items',
        filter: `restaurant_id=eq.${activeRestaurantId}`,
      }, () => {
        console.debug('[MenuPage] item change received');
        queryClient.invalidateQueries({ queryKey: ['menu', 'items'] });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(categoriesChannel);
      supabase.removeChannel(itemsChannel);
    };
  }, [activeRestaurantId, queryClient]);

  const handleToggle = (item: MenuItem) => {
    toggleMutation.mutate({ itemId: item.id, isEightySixed: !item.isEightySixed });
  };

  const favourites = useMemo(() => {
    return categories
      .flatMap((category) => category.items)
      .filter((item) => item.tags?.includes('featured'));
  }, [categories]);

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
              <MenuIcon className="w-8 h-8 text-primary" />
              Menu Management
            </h1>
            <p className="text-muted-foreground">Keep your digital menu in sync with the kitchen</p>
          </div>
        </header>

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Search className="w-4 h-4 text-primary" />
              Search Menu
            </CardTitle>
            <CardDescription>Find items across categories</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search by name or description"
                  className="pl-9"
                />
              </div>
            </div>
            <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'all' | 'favourites')} className="w-full lg:w-auto">
              <TabsList>
                <TabsTrigger value="all">All Items</TabsTrigger>
                <TabsTrigger value="favourites">Favourites</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardContent>
        </Card>

        {activeTab === 'favourites' ? (
          <Card className="card-elevated">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Star className="w-5 h-5 text-primary" />
                Featured Items
              </CardTitle>
              <CardDescription>Items marked as featured will appear first in the POS</CardDescription>
            </CardHeader>
            <CardContent>
              {favourites.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  No featured items yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {favourites.map((item) => (
                    <div key={item.id} className="rounded-lg border p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-semibold">{item.name}</div>
                          <div className="text-muted-foreground text-sm">{item.description}</div>
                        </div>
                        <Badge variant="secondary">{formatCurrency(item.priceCents)}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {filteredCategories.length === 0 && (
              <Card className="card-elevated">
                <CardContent className="py-10 text-center text-muted-foreground">
                  No menu items match your search.
                </CardContent>
              </Card>
            )}

            {filteredCategories.map((category) => (
              <Card key={category.id} className="card-elevated">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-xl flex items-center gap-2">
                        <Zap className="w-5 h-5 text-primary" />
                        {category.name}
                      </CardTitle>
                      <CardDescription>{category.items.length} items</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {category.items.map((item) => (
                      <div key={item.id} className="rounded-xl border border-border p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <h3 className="text-lg font-semibold">{item.name}</h3>
                            {item.isEightySixed && (
                              <Badge variant="destructive" className="uppercase">86&apos;d</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground max-w-2xl">{item.description || 'No description provided.'}</p>
                          {item.modifiers && item.modifiers.length > 0 && (
                            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                              {item.modifiers.map((modifier) => (
                                <Badge key={modifier.id} variant="outline">{modifier.name}</Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className="text-2xl font-semibold">{formatCurrency(item.priceCents)}</div>
                            <div className="text-xs text-muted-foreground">Base price</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Switch
                              id={`item-${item.id}-86`}
                              checked={!item.isEightySixed}
                              onCheckedChange={() => handleToggle(item)}
                              disabled={toggleMutation.isPending}
                            />
                            <label
                              htmlFor={`item-${item.id}-86`}
                              className="text-sm font-medium text-muted-foreground"
                            >
                              Available
                            </label>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-primary" />
              86 Summary
            </CardTitle>
            <CardDescription>Items currently unavailable to customers</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {categories
                .flatMap((category) => category.items)
                .filter((item) => item.isEightySixed)
                .map((item) => (
                  <Badge key={item.id} variant="outline" className="bg-destructive/10 text-destructive">
                    {item.name}
                  </Badge>
                ))}
              {categories.every((category) => category.items.every((item) => !item.isEightySixed)) && (
                <span className="text-sm text-muted-foreground">All items are available.</span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default MenuPage;
