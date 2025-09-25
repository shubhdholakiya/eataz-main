# Eataz Codebase Documentation Pack

**Project**: Restaurant POS System with Demo/Real Mode  
**Date**: January 3, 2025  
**Commit**: `1e10506207c7937caf30cfbe5161a30ad00e440c`  
**Branch**: `main`  
**Generated**: Documentation pack for current codebase state

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Architecture Overview](#architecture-overview)
3. [Demo System](#demo-system)
4. [Routing Precedence](#routing-precedence)
5. [KPI Normalization](#kpi-normalization)
6. [Demo Keep-Alive Troubleshooting](#demo-keep-alive-troubleshooting)
7. [Test Plan](#test-plan)
8. [How to Print as PDF](#how-to-print-as-pdf)
9. [QA Sign-off Checklist](#qa-sign-off-checklist)

---

## Executive Summary

Eataz is a React-based restaurant POS system with a dual-mode architecture supporting both demo and real restaurant operations. The system uses Supabase for backend services, Auth0 for authentication, and implements smart routing to seamlessly switch between demo and real modes based on user authentication and URL parameters.

### Key Features
- **Dual Mode System**: Demo mode for trials, real mode for authenticated users
- **Smart Routing**: Automatic detection and routing between demo/real pages
- **Real-time Updates**: Supabase realtime for live order tracking
- **Demo Keep-Alive**: Analytics tracking for demo session usage
- **Provider Architecture**: React context providers for state management

### Technical Stack
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Shadcn UI
- **Backend**: Supabase (PostgreSQL, Edge Functions, Realtime)
- **Authentication**: Auth0 SPA PKCE
- **State Management**: Zustand, React Context
- **Routing**: React Router DOM with smart route components

---

## Architecture Overview

### Project Map
```
src/
├── components/           # Shared UI components
│   ├── Smart*Route.tsx  # Route decision logic (Dashboard, Orders, Kitchen, Menu)
│   ├── ui/              # Shadcn UI components (48 files)
│   └── ProtectedRouteV2.tsx
├── features/
│   ├── demo/            # Demo system implementation
│   │   ├── classic/     # ClassicIndexPage (home page)
│   │   ├── components/  # DemoBadge, DemoProvider, ConvertToRealModal
│   │   ├── hooks/       # useDemoV2, useBackgroundSync, useRealtimeDemo
│   │   └── pages/       # V1DemoDashboard, OriginalOrdersPage, etc.
│   └── restaurant/      # Real restaurant features
│       ├── auth/        # Authentication components
│       ├── pages/       # RealDashboardPage, etc.
│       └── services/    # Business logic
├── hooks/               # Global hooks (useAuth, useDemo, useRole)
├── integrations/
│   └── supabase/        # Client setup, types
├── pages/               # Page components
│   ├── auth/            # Login, Signup, Callback
│   ├── sales/           # NewOrder (counter orders)
│   └── r/[subdomain]/   # Subdomain-specific routes
└── stores/              # Zustand stores (tenantStore)
```

### Routing Map
- **Home**: `/` → ClassicIndexPage (demo creation)
- **Subdomain Routes**: `/r/:subdomain/*` → Restaurant-specific pages
- **Auth Routes**: `/auth/*` → Login, Signup, Callback
- **Direct Routes**: `/orders`, `/menu`, `/kitchen` → Real pages (no subdomain)

### Smart Routes (Demo vs Real Decision)
```typescript
// From AppV2.tsx lines 214-233
/r/:subdomain/dashboard → SmartDashboardRoute
/r/:subdomain/orders    → SmartOrdersRoute  
/r/:subdomain/kitchen   → SmartKitchenRoute
/r/:subdomain/menu      → SmartMenuRoute
```

### Mode Parameter Usage
- `?mode=demo` → Forces demo mode (if valid session exists)
- `?forceDemo=1` → Dev override (bypasses auth, allows demo without keys)

### Providers/Contexts
```typescript
// AppV2.tsx line 402 - Wraps entire app
<DemoProvider>
  <BrowserRouter>
    <BackgroundSyncProvider>
      <Routes>...</Routes>
    </BackgroundSyncProvider>
  </BrowserRouter>
</DemoProvider>
```

### Demo vs Real Lifecycle
```
1. User visits /r/:subdomain/dashboard?mode=demo
2. SmartDashboardRoute checks:
   - Is user authenticated? → Real page
   - Is forceDemo=1? → Demo page (dev only)
   - Has valid demo session? → Demo page
   - Otherwise → Real page
```

### Data Sources by Page
| Page | Demo Data Source | Real Data Source | Realtime |
|------|------------------|------------------|----------|
| Dashboard | localStorage + useDemoV2 | Supabase + useAuth | Demo: localStorage events<br>Real: Supabase channels |
| Orders | localStorage (`eataz:demo_orders`) | Supabase orders table | Demo: useBackgroundSync<br>Real: Supabase realtime |
| Kitchen | localStorage (`eataz:demo_orders`) | Supabase orders table | Demo: useBackgroundSync<br>Real: Supabase realtime |
| Menu | localStorage (`eataz:demo_menu_items`) | Supabase items table | Demo: localStorage events<br>Real: Supabase realtime |
| New Counter Order | Demo-aware client with `x-demo-token` | Regular Supabase client | Demo: Edge Functions<br>Real: Direct DB |

### Environment Variables
```typescript
// src/integrations/supabase/client.ts lines 5-6
SUPABASE_URL = "https://vkigavtsfdoehlwbovzi.supabase.co"
SUPABASE_PUBLISHABLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

### localStorage Keys Glossary
| Key | Set By | Read By | Purpose |
|-----|--------|---------|---------|
| `eataz:demo_jwt_v2` | ClassicIndexPage, useDemoV2 | SmartRoutes, DemoBadge | Demo authentication token |
| `eataz:demo_restaurant_id_v2` | ClassicIndexPage, useDemoV2 | SmartRoutes | Demo restaurant identifier |
| `eataz:demo_slug_v2` | ClassicIndexPage, useDemoV2 | SmartRoutes | Demo subdomain slug |
| `eataz:demo_expires_at_v2` | ClassicIndexPage, useDemoV2 | SmartRoutes, DemoBadge | Demo expiration timestamp |
| `eataz:demo_restaurant_name_v2` | ClassicIndexPage, useDemoV2 | DemoBadge | Demo restaurant name |
| `eataz:demo_sample_qrs_v2` | ClassicIndexPage, useDemoV2 | QR pages | Sample QR codes (JSON) |
| `eataz:demo_orders` | useBackgroundSync | V1DemoDashboard, OriginalOrdersPage | Demo orders data |
| `eataz:demo_menu_items` | useBackgroundSync | V1DemoDashboard, NewOrder | Demo menu items |

---

## Demo System

### Demo Session Lifecycle

#### Creation Entry Points
1. **Primary**: `src/features/demo/classic/ClassicIndexPage.tsx` (lines 48-138)
   - User fills form → `handleStartDemo()` → `createDemo()` → localStorage
   - Navigates to `/r/{slug}/dashboard?mode=demo`

2. **API**: `src/features/demo/hooks/useDemoV2.ts` (lines 520-592)
   - `createDemo()` function calls Edge Function or fallback
   - Sets localStorage keys and React state

#### Keys Written to localStorage
```typescript
// From ClassicIndexPage.tsx lines 91-96
localStorage.setItem('eataz:demo_jwt_v2', demoData.demo_jwt);
localStorage.setItem('eataz:demo_restaurant_id_v2', demoData.demo_restaurant_id);
localStorage.setItem('eataz:demo_slug_v2', demoData.slug);
localStorage.setItem('eataz:demo_expires_at_v2', demoData.expires_at);
localStorage.setItem('eataz:demo_restaurant_name_v2', demoData.name);
localStorage.setItem('eataz:demo_sample_qrs_v2', JSON.stringify(demoData.sample_qrs));
```

#### Expiry & Teardown
```typescript
// From useDemoV2.ts lines 367-372
useEffect(() => {
  if (isExpired && isDemo) {
    handleDemoExpiration(); // Shows toast, clears session
  }
}, [isExpired, isDemo]);
```

### Realtime System
- **Current Implementation**: Fallback/Sample Data Mode
- **No Supabase realtime subscriptions** in demo mode
- Uses `useBackgroundSync` hook for localStorage-based updates
- Events dispatched via `window.dispatchEvent()` for cross-component sync

### QR Flow in Demo
```typescript
// From ClassicIndexPage.tsx lines 168-173
const sampleQRs = Array.from({ length: 6 }, (_, i) => ({
  table_id: `table-${i + 1}`,
  table_number: (i + 1).toString(),
  qr_slug: `${normalizedSlug}-table-${i + 1}`,
  url: `${window.location.origin}/r/${normalizedSlug}/table/${normalizedSlug}-table-${i + 1}?mode=demo`,
}));
```

### Fallback Policy
1. **Edge Function Fails**: Falls back to local demo creation
2. **Sample Data**: Uses hardcoded sample orders and menu items
3. **localStorage Fallback**: If no stored data, uses sample data

### How to Test Demo Quickly
1. **Start Demo**: Visit `/` → Enter name → Click "Start Free Demo"
2. **Verify Badge**: Look for floating "Demo Mode" badge with countdown
3. **Place Order**: Navigate to Orders → Add items → Place order
4. **Test Kitchen**: Go to Kitchen → Drag order through pipeline
5. **Test QR Codes**: Navigate to QR Codes → Verify 6 sample codes
6. **Test Keep-Alive**: Check Network tab for PATCH requests every 1-2 minutes
7. **Test Expiry**: Set `eataz:demo_expires_at_v2` to past timestamp

---

## Routing Precedence

### Decision Trees

#### SmartDashboardRoute.tsx
```
1. Parse query params: mode, forceDemo
2. Check user authentication
3. Compute demo session validity (4 LS keys + slug match + expiry)
4. Compute dev override: NODE_ENV !== 'production' && mode === 'demo' && forceDemo === '1'

Decision Tree:
├── User authenticated AND NOT forceDemo override?
│   └── YES → RealDashboardPage
├── mode === 'demo' AND (valid demo session OR forceDemo override)?
│   └── YES → DemoProvider > ClassicDemoDashboard
└── Default → RealDashboardPage
```

#### SmartOrdersRoute.tsx & SmartKitchenRoute.tsx
```
Same logic as SmartDashboardRoute but renders:
- Orders: DemoProvider > OriginalOrdersPage
- Kitchen: DemoProvider > OriginalKitchenPage
```

### Expected Precedence
1. **Authenticated User Priority**: If user is authenticated → Always show real pages
2. **Demo Route with Valid Session**: If `?mode=demo` AND valid demo session → Show demo pages
3. **Fallback to Real**: All other cases → Show real pages

### Dev-Only Override
```typescript
// From SmartDashboardRoute.tsx lines 57-58
const isForceDemoOverride = process.env.NODE_ENV !== 'production' && 
                           isDemoRoute && forceDemo === '1';
```

### Provider Wrapping
```typescript
// Demo pages must be wrapped in DemoProvider
return (
  <React.Suspense fallback={<DashboardFallback />}>
    <DemoProvider>
      <ClassicDemoDashboard />
    </DemoProvider>
  </React.Suspense>
);
```

### Route Examples
- `/r/test-restaurant/dashboard` → RealDashboardPage
- `/r/test-restaurant/dashboard?mode=demo` → RealDashboardPage (auth takes precedence)
- `/r/test-restaurant/dashboard?mode=demo&forceDemo=1` → DemoProvider > ClassicDemoDashboard (dev override)

---

## KPI Normalization

### Canonical Status Set
```typescript
// From src/integrations/supabase/types.ts lines 965, 1119
order_status: "NEW" | "PREPARING" | "READY" | "SERVED" | "CANCELLED"
```

### Active vs Non-Active Statuses
- **Active**: `['NEW', 'PREPARING', 'READY']` (In Kitchen Queue)
- **Non-Active**: `['SERVED', 'CANCELLED']` (Completed/Closed)

### Revenue Reducer Rules
1. **Prefer total_cents**: Always use `order.total_cents` field
2. **Convert dollars to cents**: If only dollar amounts exist, multiply by 100
3. **Exclude cancelled orders**: Filter out `CANCELLED` status
4. **Include only paid orders**: For real system, only count orders with `PAID` payment status
5. **Fallback to 0**: If `total_cents` is null/undefined, use 0

### "Today" Window Definition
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

### KPI Selectors Location
```typescript
// From useDemoV2.ts (inferred from usage patterns)
export interface DemoContextType {
  orderCount: number;
  todayOrdersCount: number;
  revenueCents: number;
  kitchenQueue: any[];
  normalizedMenu: any[];
}
```

### Status Color Mapping
```typescript
// From Orders.tsx lines 151-160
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

---

## Demo Keep-Alive Troubleshooting

### Purpose
The demo keep-alive system updates the `last_activity_at` timestamp in the `demo_sessions` table to track active demo usage for analytics and session management.

### Expected Request
```
PATCH /rest/v1/demo_sessions
Headers: Content-Type: application/json, x-demo-token: <demo_jwt>
Body: { "last_activity_at": "2025-01-03T15:30:45.123Z" }
```

### Chrome DevTools Verification
1. Open Chrome DevTools (F12)
2. Go to **Network** tab
3. Filter by: `demo_sessions`
4. Look for PATCH requests every 1-2 minutes

### Common Errors
- **400 Bad Request**: Missing or malformed request body
- **406 Not Acceptable**: Missing Content-Type header
- **42501 Insufficient Privilege**: RLS policy blocks update
- **404 Not Found**: Demo session doesn't exist

### Safe Behavior
```typescript
// From DemoBadge.tsx lines 39-48
const updateLastActivity = async (demoToken: string) => {
  try {
    await supabase
      .from('demo_sessions')
      .update({ last_activity_at: new Date().toISOString() })
      .eq('demo_token', demoToken);
  } catch (error) {
    console.warn('Failed to update last activity:', error); // Warning only
  }
};
```

### Error Handling Rules
1. **Never throw errors**: All errors are caught and logged as warnings
2. **No user notifications**: Keep-alive failures are silent to user
3. **No retry logic**: Single attempt, fail gracefully
4. **Continue demo**: Demo functionality continues regardless of keep-alive status

---

## Test Plan

### Manual Test Script (10-15 minutes)

#### Test 1: Start Demo (2 minutes)
1. Navigate to `/` (home page)
2. Enter restaurant name: "Test Restaurant"
3. Click "Start Free Demo" button
4. Wait for redirect

**Expected Results**:
- ✅ Redirects to `/r/test-restaurant/dashboard?mode=demo`
- ✅ Demo badge appears (top-right corner)
- ✅ Badge shows countdown timer (e.g., "23:59:45 left")
- ✅ Dashboard loads with sample data

#### Test 2: Place New Counter Order (3 minutes)
1. Navigate to Orders page
2. Click "New Order" or use counter order flow
3. Add 2-3 items to cart
4. Set customer name: "Test Customer"
5. Place order
6. Navigate between Orders/Kitchen/Dashboard pages

**Expected Results**:
- ✅ Order appears in Orders page within 2 seconds
- ✅ Order appears in Kitchen page within 2 seconds
- ✅ Dashboard KPI tiles update (Today's Orders count increases)

#### Test 3: Kitchen Pipeline Status Changes (3 minutes)
1. Go to Kitchen page
2. Find the test order in "New" column
3. Drag order to "Preparing" column
4. Wait 2 seconds, then drag to "Ready" column
5. Go to Orders page and verify status

**Expected Results**:
- ✅ Order moves from "New" → "Preparing" → "Ready"
- ✅ Status changes propagate to Orders page within 2 seconds
- ✅ Kitchen queue count updates in Dashboard

#### Test 4: QR Codes Navigation (2 minutes)
1. Navigate to QR Codes page
2. Verify QR codes are displayed
3. Click on a QR code URL
4. Verify it opens the correct table order page

**Expected Results**:
- ✅ QR Codes page loads with 6 sample QR codes
- ✅ QR URLs contain `?mode=demo` parameter
- ✅ Clicking QR code opens table order page

#### Test 5: Keep-Alive PATCH Requests (2 minutes)
1. Stay on any demo page
2. Wait 1-2 minutes
3. Check Network tab for PATCH requests
4. Verify request details

**Expected Results**:
- ✅ PATCH request to `demo_sessions` appears every 1-2 minutes
- ✅ Request includes `x-demo-token` header
- ✅ Response is 200 OK
- ✅ Failures show as warnings only

#### Test 6: Expiry Simulation and Teardown (3 minutes)
1. Open Chrome DevTools → Application → Local Storage
2. Find `eataz:demo_expires_at_v2` key
3. Change value to past timestamp
4. Refresh the page
5. Verify demo cleanup

**Expected Results**:
- ✅ Demo badge disappears
- ✅ Redirects to home page (`/`)
- ✅ localStorage demo keys are cleared
- ✅ Toast notification: "Demo Expired"

### Performance Benchmarks
- **Demo creation**: < 2 seconds
- **Order placement**: < 2 seconds
- **Status updates**: < 2 seconds
- **Page navigation**: < 1 second
- **Keep-alive requests**: Every 1-2 minutes

---

## How to Print as PDF

### Method 1: Browser Print
1. Open this file in a web browser
2. Press `Ctrl+P` (Windows) or `Cmd+P` (Mac)
3. Select "Save as PDF" as destination
4. Choose "More settings" → "Options" → "Background graphics"
5. Click "Save"

### Method 2: Command Line (if available)
```bash
# Using wkhtmltopdf (if installed)
wkhtmltopdf --page-size A4 --margin-top 0.75in --margin-right 0.75in --margin-bottom 0.75in --margin-left 0.75in docs/PRINTPACK.md docs/PRINTPACK.pdf

# Using pandoc (if installed)
pandoc docs/PRINTPACK.md -o docs/PRINTPACK.pdf --pdf-engine=wkhtmltopdf
```

### Method 3: Online Markdown to PDF
1. Copy the contents of this file
2. Paste into an online Markdown to PDF converter
3. Download the generated PDF

### Print Settings
- **Page Size**: A4 or Letter
- **Margins**: 0.75 inches (all sides)
- **Orientation**: Portrait
- **Scale**: 100%
- **Background Graphics**: Enabled
- **Headers and Footers**: Disabled

---

## QA Sign-off Checklist

### ✅ Architecture & Routing
- [ ] Smart routes correctly detect demo vs real mode
- [ ] DemoProvider wraps all demo pages
- [ ] Authentication precedence works correctly
- [ ] Dev override (`forceDemo=1`) works in development
- [ ] Fallback routing works when no valid session

### ✅ Demo System
- [ ] Demo creation works from home page
- [ ] localStorage keys are set correctly
- [ ] Demo badge shows countdown timer
- [ ] Demo expiry cleanup works
- [ ] QR codes generate with correct URLs

### ✅ Data Flow
- [ ] Orders can be placed in demo mode
- [ ] Status updates propagate between pages
- [ ] Dashboard KPI tiles update correctly
- [ ] Realtime updates work (or fallback gracefully)
- [ ] Data persists across page refreshes

### ✅ Keep-Alive System
- [ ] PATCH requests appear every 1-2 minutes
- [ ] Keep-alive failures don't break demo
- [ ] Network errors are handled gracefully
- [ ] Analytics tracking works correctly

### ✅ Performance
- [ ] Demo creation completes in < 2 seconds
- [ ] Order placement completes in < 2 seconds
- [ ] Status updates complete in < 2 seconds
- [ ] Page navigation completes in < 1 second
- [ ] No console errors during normal operation

### ✅ Error Handling
- [ ] Network failures don't crash the app
- [ ] Invalid demo sessions are handled gracefully
- [ ] Missing localStorage keys don't break functionality
- [ ] Authentication errors are handled properly

### ✅ Documentation
- [ ] All file paths are accurate
- [ ] Code examples are current
- [ ] API endpoints are correct
- [ ] Environment variables are documented
- [ ] Test procedures are complete

### ✅ Security
- [ ] Demo sessions expire correctly
- [ ] Authentication is required for real features
- [ ] Demo data is isolated from real data
- [ ] RLS policies are properly configured

---

**Documentation Generated**: January 3, 2025  
**Commit**: `1e10506207c7937caf30cfbe5161a30ad00e440c`  
**Branch**: `main`  
**Status**: Ready for Review

