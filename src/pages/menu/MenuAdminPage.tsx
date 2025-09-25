import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Menu as MenuIcon, Search } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { fetchMenu, toggleItemEightySix, type FetchMenuResponse, type MenuCategory, type MenuItem } from '@/lib/api/menu';

import { MenuCategoryList } from './components/MenuCategoryList';

const filterCategories = (categories: MenuCategory[], searchTerm: string): MenuCategory[] => {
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
};

export const MenuAdminPage = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [pendingItemId, setPendingItemId] = useState<string | null>(null);

  const menuQuery = useQuery({
    queryKey: ['menu', 'admin'],
    queryFn: ({ signal }) => fetchMenu({ signal, includeInactive: true }),
  });

  const categories = menuQuery.data?.categories ?? [];
  const filteredCategories = useMemo(() => filterCategories(categories, searchTerm), [categories, searchTerm]);

  const toggleMutation = useMutation({
    mutationFn: ({ itemId, isEightySixed }: { itemId: string; isEightySixed: boolean }) =>
      toggleItemEightySix(itemId, isEightySixed),
    onMutate: async ({ itemId, isEightySixed }) => {
      setPendingItemId(itemId);
      await queryClient.cancelQueries({ queryKey: ['menu', 'admin'] });
      const previous = queryClient.getQueryData<FetchMenuResponse>(['menu', 'admin']);

      if (previous) {
        const nextCategories = previous.categories.map((category) => {
          if (!category.items.some((item) => item.id === itemId)) {
            return category;
          }
          return {
            ...category,
            items: category.items.map((item) => (item.id === itemId ? { ...item, isEightySixed } : item)),
          };
        });
        queryClient.setQueryData<FetchMenuResponse>(['menu', 'admin'], { categories: nextCategories });
      }

      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['menu', 'admin'], context.previous);
      }
      toast({
        title: 'Update failed',
        description: 'Could not update item availability. Please try again.',
        variant: 'destructive',
      });
    },
    onSuccess: (response) => {
      const updatedItem = response.item;
      queryClient.setQueryData<FetchMenuResponse>(['menu', 'admin'], (current) => {
        if (!current) {
          return { categories: [] } satisfies FetchMenuResponse;
        }
        return {
          categories: current.categories.map((category) =>
            category.id === updatedItem.categoryId
              ? {
                  ...category,
                  items: category.items.map((item) => (item.id === updatedItem.id ? updatedItem : item)),
                }
              : category,
          ),
        } satisfies FetchMenuResponse;
      });
      toast({
        title: 'Menu updated',
        description: `${updatedItem.name} is now ${updatedItem.isEightySixed ? 'marked unavailable' : 'available to sell'}.`,
      });
    },
    onSettled: () => {
      setPendingItemId(null);
      queryClient.invalidateQueries({ queryKey: ['menu', 'admin'] });
    },
  });

  const handleToggle = (item: MenuItem) => {
    toggleMutation.mutate({ itemId: item.id, isEightySixed: !item.isEightySixed });
  };

  return (
    <div className="min-h-screen bg-muted/30 py-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6">
        <header className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <MenuIcon className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-3xl font-semibold text-foreground">Menu Manager</h1>
              <p className="text-sm text-muted-foreground">Toggle availability and keep your menu in sync with the floor.</p>
            </div>
          </div>
          <Card className="border border-border/60">
            <CardContent className="flex flex-col gap-4 pt-6 md:flex-row md:items-center md:justify-between">
              <div className="flex w-full max-w-md items-center gap-2 rounded-md border bg-background px-3 py-2">
                <Search className="h-4 w-4 text-muted-foreground" />
                <Input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search menu items"
                  className="border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
                />
              </div>
              <Button variant="outline" onClick={() => setSearchTerm('')} disabled={!searchTerm}>
                Clear search
              </Button>
            </CardContent>
          </Card>
        </header>

        {menuQuery.isLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, index) => (
              <Card key={`menu-skeleton-${index}`}>
                <CardHeader>
                  <Skeleton className="h-5 w-40" />
                </CardHeader>
                <CardContent className="space-y-3">
                  {[...Array(3)].map((__, innerIndex) => (
                    <Skeleton key={`menu-skeleton-${index}-${innerIndex}`} className="h-16 w-full" />
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <MenuCategoryList categories={filteredCategories} onToggle={handleToggle} pendingItemId={pendingItemId} />
        )}
      </div>
    </div>
  );
};
