import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { MenuCategory, MenuItem } from '@/lib/api/menu';

import { MenuItemRow } from './MenuItemRow';

interface MenuCategoryListProps {
  categories: MenuCategory[];
  onToggle(item: MenuItem): void;
  pendingItemId?: string | null;
}

export const MenuCategoryList = ({ categories, onToggle, pendingItemId }: MenuCategoryListProps) => {
  if (categories.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-muted-foreground">
          No categories yet. Add your first menu category to get started.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {categories.map((category) => (
        <Card key={category.id} className="border border-border/60">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center justify-between gap-4 text-lg font-semibold">
              <span>{category.name}</span>
              <span className="text-sm font-normal text-muted-foreground">{category.items.length} items</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {category.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">No items in this category yet.</p>
            ) : (
              category.items.map((item) => (
                <MenuItemRow
                  key={item.id}
                  item={item}
                  pending={pendingItemId === item.id}
                  onToggle={onToggle}
                />
              ))
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
