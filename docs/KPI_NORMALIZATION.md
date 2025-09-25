# KPI Normalization Documentation

## Canonical Status Set

### Order Status Enum
```typescript
// From src/integrations/supabase/types.ts lines 965, 1119
order_status: "NEW" | "PREPARING" | "READY" | "SERVED" | "CANCELLED"
```

### Status Normalization Mapping
```typescript
// normalizeStatus() function (to be implemented)
function normalizeStatus(status: string): string {
  const normalized = status?.toLowerCase();
  switch (normalized) {
    case 'new': return 'NEW';
    case 'preparing': return 'PREPARING';
    case 'ready': return 'READY';
    case 'served': return 'SERVED';
    case 'cancelled': return 'CANCELLED';
    default: return 'NEW'; // Default fallback
  }
}
```

### Active vs Non-Active Statuses

#### Active Statuses (In Kitchen Queue)
```typescript
// From RealDashboardPage.tsx line 93, Orders.tsx line 202
const activeStatuses = ['NEW', 'PREPARING', 'READY'];
```
- **NEW**: Order just placed, waiting to be started
- **PREPARING**: Order being prepared in kitchen
- **READY**: Order ready for pickup/serving

#### Non-Active Statuses (Completed/Closed)
```typescript
// From Orders.tsx line 199
const nonActiveStatuses = ['SERVED', 'CANCELLED'];
```
- **SERVED**: Order completed and served to customer
- **CANCELLED**: Order cancelled (excluded from revenue)

## Revenue Reducer Rules

### Primary Field: total_cents
```typescript
// From RealDashboardPage.tsx line 92, Orders.tsx line 200
const totalRevenue = orders.reduce((sum, order) => sum + (order.total_cents || 0), 0);
```

### Revenue Calculation Logic
```typescript
// From Orders.tsx lines 198-200
const totalRevenue = todayOrders
  .filter(order => order.status === 'SERVED' && order.payments?.some((p: any) => p.status === 'PAID'))
  .reduce((sum, order) => sum + order.total_cents, 0);
```

### Revenue Rules
1. **Prefer total_cents**: Always use `order.total_cents` field
2. **Convert dollars to cents**: If only dollar amounts exist, multiply by 100
3. **Exclude cancelled orders**: Filter out `CANCELLED` status
4. **Include only paid orders**: For real system, only count orders with `PAID` payment status
5. **Fallback to 0**: If `total_cents` is null/undefined, use 0

### Order Total Breakdown
```typescript
// From OrderDetailsDrawer.tsx lines 244-285
const orderTotal = order.subtotal_cents + 
                  order.tax_cents + 
                  order.service_charge_cents + 
                  order.tip_cents - 
                  order.waived_amount_cents;
```

## "Today" Window Definition

### Time Window
```typescript
// From RealDashboardPage.tsx lines 76-84
const today = new Date().toISOString().split('T')[0];
const todayOrders = await supabase
  .from('orders')
  .select('id, total_cents, status, created_at')
  .eq('restaurant_id', restaurantData.restaurant_id)
  .gte('created_at', today + 'T00:00:00Z')
  .lte('created_at', today + 'T23:59:59Z');
```

### Timestamp Field Usage
- **Primary**: `created_at` - When order was first created
- **Alternative**: `placed_at` - When order was placed (if different from created_at)
- **Window**: Local midnight (00:00:00) to 23:59:59 same day

### Today Calculation
```typescript
// From Orders.tsx lines 192-196
const todayOrders = orders.filter(order => {
  const today = new Date();
  const orderDate = new Date(order.placed_at); // Uses placed_at
  return orderDate.toDateString() === today.toDateString();
});
```

## KPI Selectors Location

### Hook Location
```typescript
// From useDemoV2.ts (inferred from usage patterns)
export interface DemoContextType {
  // KPI selectors
  orderCount: number;
  todayOrdersCount: number;
  revenueCents: number;
  kitchenQueue: any[];
  normalizedMenu: any[];
}
```

### Selector Implementation
```typescript
// KPI selectors (to be implemented in useDemoV2)
const orderCount = orders.length;
const todayOrdersCount = orders.filter(order => {
  const today = new Date();
  const orderDate = new Date(order.created_at || order.placed_at);
  return orderDate.toDateString() === today.toDateString();
}).length;

const revenueCents = orders
  .filter(order => !['CANCELLED', 'VOID', 'REFUNDED'].includes(order.status))
  .reduce((sum, order) => sum + (order.total_cents || 0), 0);

const kitchenQueue = orders.filter(order => 
  ['NEW', 'PREPARING', 'READY'].includes(order.status)
);

const normalizedMenu = menuItems.map(item => ({
  id: item.id,
  name: item.name,
  price_cents: item.price_cents,
  availability: item.is_available,
  image: item.image_url
}));
```

## KPI Tiles Usage

### Dashboard KPI Tiles
```typescript
// From V1DemoDashboard.tsx (inferred from usage)
const stats = [
  {
    title: "Today's Orders",
    value: todayOrdersCount, // From useDemoV2 selector
    icon: ShoppingBag
  },
  {
    title: "Revenue",
    value: formatCurrency(revenueCents), // From useDemoV2 selector
    icon: DollarSign
  },
  {
    title: "Kitchen Queue",
    value: kitchenQueue.length, // From useDemoV2 selector
    icon: ChefHat
  }
];
```

### File Paths for KPI Consumption
- **V1DemoDashboard.tsx**: Uses `todayOrdersCount`, `revenueCents`, `kitchenQueue.length`
- **RealDashboardPage.tsx**: Calculates stats from Supabase data (lines 91-94)
- **Orders.tsx**: Calculates `totalRevenue`, `activeOrders` (lines 198-202)

## Status Color Mapping

### UI Status Colors
```typescript
// From Orders.tsx lines 151-160, Kitchen.tsx lines 150-158
const getStatusColor = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'new': return 'bg-warning text-warning-foreground';
    case 'preparing': return 'bg-primary text-primary-foreground';
    case 'ready': return 'bg-success text-success-foreground';
    case 'served': return 'bg-muted text-muted-foreground';
    case 'cancelled': return 'bg-destructive text-destructive-foreground';
    default: return 'bg-muted text-muted-foreground';
  }
};
```

### Status Actions
```typescript
// From OrderDetailsDrawer.tsx lines 45-64
const getAvailableActions = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'new':
      return [
        { action: 'PREPARING', label: 'Start Preparing' },
        { action: 'CANCELLED', label: 'Cancel Order' }
      ];
    case 'preparing':
      return [
        { action: 'READY', label: 'Mark Ready' },
        { action: 'CANCELLED', label: 'Cancel Order' }
      ];
    case 'ready':
      return [
        { action: 'SERVED', label: 'Mark Served' }
      ];
    default:
      return [];
  }
};
```

## Currency Formatting

### Format Function
```typescript
// From Orders.tsx lines 178-183, OrderDetailsDrawer.tsx
const formatCurrency = (cents: number, currency = 'usd') => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(cents / 100);
};
```

### Usage Examples
- `formatCurrency(1599)` → "$15.99"
- `formatCurrency(1599, 'eur')` → "€15.99"
- `formatCurrency(0)` → "$0.00"

