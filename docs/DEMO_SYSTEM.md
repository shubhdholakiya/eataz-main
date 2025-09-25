# Demo System Documentation

## Demo Session Lifecycle

### Creation Entry Points
1. **Primary**: `src/features/demo/classic/ClassicIndexPage.tsx` (lines 48-138)
   - User fills form → `handleStartDemo()` → `createDemo()` → localStorage
   - Navigates to `/r/{slug}/dashboard?mode=demo`

2. **API**: `src/features/demo/hooks/useDemoV2.ts` (lines 520-592)
   - `createDemo()` function calls Edge Function or fallback
   - Sets localStorage keys and React state

### Keys Written to localStorage
```typescript
// From ClassicIndexPage.tsx lines 91-96
localStorage.setItem('eataz:demo_jwt_v2', demoData.demo_jwt);
localStorage.setItem('eataz:demo_restaurant_id_v2', demoData.demo_restaurant_id);
localStorage.setItem('eataz:demo_slug_v2', demoData.slug);
localStorage.setItem('eataz:demo_expires_at_v2', demoData.expires_at);
localStorage.setItem('eataz:demo_restaurant_name_v2', demoData.name);
localStorage.setItem('eataz:demo_sample_qrs_v2', JSON.stringify(demoData.sample_qrs));
```

### Expiry & Teardown
```typescript
// From useDemoV2.ts lines 367-372
useEffect(() => {
  if (isExpired && isDemo) {
    handleDemoExpiration(); // Shows toast, clears session
  }
}, [isExpired, isDemo]);
```

## Exact localStorage Keys

### Demo Session Keys (v2 - Current)
| Key | File Path | Purpose |
|-----|-----------|---------|
| `eataz:demo_jwt_v2` | `useDemoV2.ts:482`, `ClassicIndexPage.tsx:91` | Demo authentication token |
| `eataz:demo_restaurant_id_v2` | `useDemoV2.ts:483`, `ClassicIndexPage.tsx:92` | Demo restaurant ID |
| `eataz:demo_slug_v2` | `useDemoV2.ts:484`, `ClassicIndexPage.tsx:93` | Demo subdomain slug |
| `eataz:demo_expires_at_v2` | `useDemoV2.ts:485`, `ClassicIndexPage.tsx:94` | Expiration timestamp |
| `eataz:demo_restaurant_name_v2` | `useDemoV2.ts:486`, `ClassicIndexPage.tsx:95` | Restaurant name |
| `eataz:demo_sample_qrs_v2` | `useDemoV2.ts:489`, `ClassicIndexPage.tsx:96` | Sample QR codes (JSON) |

### Demo Data Keys
| Key | File Path | Purpose |
|-----|-----------|---------|
| `eataz:demo_orders` | `V1DemoDashboard.tsx:55`, `OriginalOrdersPage.tsx:40` | Demo orders data |
| `eataz:demo_menu_items` | `V1DemoDashboard.tsx:56` | Demo menu items |

### Key Reading Locations
- **SmartRoutes**: `SmartDashboardRoute.tsx:47-50`, `SmartOrdersRoute.tsx:43-46`, `SmartKitchenRoute.tsx:42-45`
- **DemoBadge**: `DemoBadge.tsx:53-54` (jwt, expires_at)
- **useDemoV2**: `useDemoV2.ts:380-385` (all keys)
- **Demo Pages**: Various pages read `eataz:demo_orders` and `eataz:demo_menu_items`

## Realtime System

### Current Implementation: Fallback/Sample Data Mode
- **No Supabase realtime subscriptions** in demo mode
- Uses `useBackgroundSync` hook for localStorage-based updates
- Events dispatched via `window.dispatchEvent()` for cross-component sync

### Realtime Event Flow
```typescript
// From useBackgroundSync.ts (inferred from usage)
1. Order placed → localStorage updated
2. Custom event dispatched: 'demoOrdersUpdated'
3. Components listen: window.addEventListener('demoOrdersUpdated', handler)
4. Components update state from localStorage
```

### Tables/Channels (Real Mode Only)
- **Orders**: `orders` table with `restaurant_id` filter
- **Items**: `items` table with `restaurant_id` filter  
- **Categories**: `categories` table with `restaurant_id` filter

## QR Flow in Demo

### Table URL Formation
```typescript
// From ClassicIndexPage.tsx lines 168-173
const sampleQRs = Array.from({ length: 6 }, (_, i) => ({
  table_id: `table-${i + 1}`,
  table_number: (i + 1).toString(),
  qr_slug: `${normalizedSlug}-table-${i + 1}`,
  url: `${window.location.origin}/r/${normalizedSlug}/table/${normalizedSlug}-table-${i + 1}?mode=demo`,
}));
```

### Where Orders Land
- **QR Orders**: Placed via `NewOrder.tsx` with demo-aware client
- **Counter Orders**: Placed via `NewOrder.tsx` with demo-aware client
- **Storage**: Orders saved to `eataz:demo_orders` localStorage key
- **Display**: Orders appear in `OriginalOrdersPage.tsx` and `OriginalKitchenPage.tsx`

## Fallback Policy

### If Demo DB Objects Missing
1. **Edge Function Fails**: Falls back to local demo creation
   ```typescript
   // From useDemoV2.ts lines 105-107
   if (error) {
     console.warn('⚠️ Edge Function error, creating local demo:', error);
     return this.createLocalDemo(name, desiredSlug);
   }
   ```

2. **Sample Data**: Uses hardcoded sample orders and menu items
   ```typescript
   // From V1DemoDashboard.tsx lines 60-93
   const sampleOrders = [
     { id: 'order_1', order_code: 'ORD-001', table_number: 'Table 5', ... },
     { id: 'order_2', order_code: 'ORD-002', table_number: 'Table 3', ... }
   ];
   ```

3. **localStorage Fallback**: If no stored data, uses sample data
   ```typescript
   // From V1DemoDashboard.tsx lines 55-58
   const existingOrders = localStorage.getItem('eataz:demo_orders');
   if (!existingOrders) {
     // Create sample orders
   }
   ```

## How to Test Demo Quickly

### Step-by-Step Checklist

1. **Start Demo**
   - Visit `/` (home page)
   - Enter restaurant name: "Test Restaurant"
   - Click "Start Free Demo"
   - ✅ **Expected**: Redirects to `/r/test-restaurant/dashboard?mode=demo`

2. **Verify Demo Badge**
   - Look for floating "Demo Mode" badge (top-right)
   - ✅ **Expected**: Badge shows countdown timer (e.g., "23:59:45 left")

3. **Place Counter Order**
   - Navigate to Orders page
   - Click "New Order" or use counter order flow
   - Add items and place order
   - ✅ **Expected**: Order appears in Orders/Kitchen/Dashboard within 2s

4. **Test Kitchen Pipeline**
   - Go to Kitchen page
   - Drag order from "New" to "Preparing" to "Ready"
   - ✅ **Expected**: Status changes propagate to Orders page

5. **Test QR Codes**
   - Navigate to QR Codes page
   - ✅ **Expected**: Shows 6 sample QR codes with correct URLs
   - ✅ **Expected**: URLs contain `?mode=demo` parameter

6. **Test Keep-Alive**
   - Open Chrome DevTools → Network tab
   - Filter by "demo_sessions"
   - Wait 1-2 minutes
   - ✅ **Expected**: PATCH requests to update `last_activity_at`

7. **Test Expiry**
   - Manually set `eataz:demo_expires_at_v2` to past timestamp
   - Refresh page
   - ✅ **Expected**: Demo badge disappears, redirects to home

### Expected Results Summary
- Demo creation: < 2 seconds
- Order placement: < 2 seconds  
- Status updates: < 2 seconds
- QR code generation: Immediate
- Keep-alive: Every 1-2 minutes
- Expiry handling: Immediate cleanup

### Troubleshooting
- **Blank demo pages**: Check if wrapped in `DemoProvider`
- **Orders not updating**: Check localStorage keys exist
- **Badge not showing**: Check `eataz:demo_jwt_v2` and `eataz:demo_expires_at_v2`
- **Keep-alive failing**: Check Network tab for 400/406 errors (should be warnings only)

