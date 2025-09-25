import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import type { MenuItem } from '@/lib/api/menu';

const currency = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' });

interface MenuItemRowProps {
  item: MenuItem;
  onToggle(item: MenuItem): void;
  pending?: boolean;
}

export const MenuItemRow = ({ item, onToggle, pending }: MenuItemRowProps) => (
  <div className="flex flex-col gap-2 rounded-lg border bg-card px-4 py-3 md:flex-row md:items-center md:justify-between">
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <p className="font-medium text-foreground">{item.name}</p>
        {item.isEightySixed && <Badge variant="destructive">86&apos;d</Badge>}
      </div>
      {item.description && <p className="text-sm text-muted-foreground">{item.description}</p>}
      {item.modifiers && item.modifiers.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          {item.modifiers.map((modifier) => (
            <Badge key={modifier.id} variant="outline">
              {modifier.name}
              {typeof modifier.priceDeltaCents === 'number' && modifier.priceDeltaCents !== 0 && (
                <span className="ml-1 text-muted-foreground">
                  {modifier.priceDeltaCents > 0 ? '+' : ''}
                  {currency.format(modifier.priceDeltaCents / 100)}
                </span>
              )}
            </Badge>
          ))}
        </div>
      )}
    </div>
    <div className="flex flex-col items-start gap-2 md:flex-row md:items-center">
      <Badge variant="secondary">{currency.format(item.priceCents / 100)}</Badge>
      <div className="flex items-center gap-2">
        <Switch
          id={`item-${item.id}-switch`}
          checked={!item.isEightySixed}
          disabled={pending}
          onCheckedChange={() => onToggle(item)}
        />
        <label htmlFor={`item-${item.id}-switch`} className="text-sm text-muted-foreground">
          {item.isEightySixed ? 'Unavailable' : 'Available'}
        </label>
      </div>
    </div>
  </div>
);

