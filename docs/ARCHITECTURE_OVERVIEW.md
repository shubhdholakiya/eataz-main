# Eataz Architecture Overview

**Project**: Restaurant POS System with Demo/Real Mode  
**Date**: January 2025  
**Tech Stack**: React 18, TypeScript, Vite, Supabase, Tailwind CSS, Shadcn UI

## Project Map

### High-Level Folder Structure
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

## Routing Map

### Main Route Patterns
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

## Providers/Contexts

### DemoProvider Mounting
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

### Pages Requiring DemoProvider
- **V1DemoDashboard**: Wrapped in SmartDashboardRoute
- **OriginalOrdersPage**: Wrapped in SmartOrdersRoute  
- **OriginalKitchenPage**: Wrapped in SmartKitchenRoute
- **All demo pages**: Must be wrapped to access useDemoV2 context

## Demo vs Real Lifecycle

### Detection Flow
```
1. User visits /r/:subdomain/dashboard?mode=demo
2. SmartDashboardRoute checks:
   - Is user authenticated? → Real page
   - Is forceDemo=1? → Demo page (dev only)
   - Has valid demo session? → Demo page
   - Otherwise → Real page
```

### Demo Session Validation
```typescript
// From SmartDashboardRoute.tsx lines 46-54
const hasValidDemoSession = jwt && restaurantId && demoSlug && expiresAt && 
                           demoSlug === subdomain && 
                           new Date(expiresAt) > new Date();
```

### Data Sources by Page

| Page | Demo Data Source | Real Data Source | Realtime |
|------|------------------|------------------|----------|
| Dashboard | localStorage + useDemoV2 | Supabase + useAuth | Demo: localStorage events<br>Real: Supabase channels |
| Orders | localStorage (`eataz:demo_orders`) | Supabase orders table | Demo: useBackgroundSync<br>Real: Supabase realtime |
| Kitchen | localStorage (`eataz:demo_orders`) | Supabase orders table | Demo: useBackgroundSync<br>Real: Supabase realtime |
| Menu | localStorage (`eataz:demo_menu_items`) | Supabase items table | Demo: localStorage events<br>Real: Supabase realtime |
| New Counter Order | Demo-aware client with `x-demo-token` | Regular Supabase client | Demo: Edge Functions<br>Real: Direct DB |

## Environment Variables

### Supabase Configuration
```typescript
// src/integrations/supabase/client.ts lines 5-6
SUPABASE_URL = "https://vkigavtsfdoehlwbovzi.supabase.co"
SUPABASE_PUBLISHABLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

### Demo Headers
```typescript
// Demo-aware client sets x-demo-token header
headers: {
  'x-demo-token': demoJWT
}
```

## localStorage Keys Glossary

### Demo Session Keys (v2)
| Key | Set By | Read By | Purpose |
|-----|--------|---------|---------|
| `eataz:demo_jwt_v2` | ClassicIndexPage, useDemoV2 | SmartRoutes, DemoBadge | Demo authentication token |
| `eataz:demo_restaurant_id_v2` | ClassicIndexPage, useDemoV2 | SmartRoutes | Demo restaurant identifier |
| `eataz:demo_slug_v2` | ClassicIndexPage, useDemoV2 | SmartRoutes | Demo subdomain slug |
| `eataz:demo_expires_at_v2` | ClassicIndexPage, useDemoV2 | SmartRoutes, DemoBadge | Demo expiration timestamp |
| `eataz:demo_restaurant_name_v2` | ClassicIndexPage, useDemoV2 | DemoBadge | Demo restaurant name |
| `eataz:demo_sample_qrs_v2` | ClassicIndexPage, useDemoV2 | QR pages | Sample QR codes (JSON) |

### Demo Data Keys
| Key | Set By | Read By | Purpose |
|-----|--------|---------|---------|
| `eataz:demo_orders` | useBackgroundSync | V1DemoDashboard, OriginalOrdersPage | Demo orders data |
| `eataz:demo_menu_items` | useBackgroundSync | V1DemoDashboard, NewOrder | Demo menu items |

### Legacy Keys (Cleaned Up)
- `eataz:demo_token` (v1)
- `eataz:restaurant_id` (v1)  
- `eataz:subdomain` (v1)

## Key Files by Feature

### Routing Logic
- `src/components/SmartDashboardRoute.tsx` - Dashboard routing decisions
- `src/components/SmartOrdersRoute.tsx` - Orders routing decisions  
- `src/components/SmartKitchenRoute.tsx` - Kitchen routing decisions
- `src/AppV2.tsx` - Main route definitions

### Demo System
- `src/features/demo/hooks/useDemoV2.ts` - Demo session management
- `src/features/demo/components/DemoProvider.tsx` - Demo context provider
- `src/features/demo/classic/ClassicIndexPage.tsx` - Demo creation entry point
- `src/features/demo/components/DemoBadge.tsx` - Floating demo indicator

### Authentication
- `src/hooks/useAuth.ts` - Auth0 authentication
- `src/components/ProtectedRouteV2.tsx` - Route protection logic
- `src/pages/auth/` - Login, Signup, Callback pages

### Data Management
- `src/integrations/supabase/client.ts` - Supabase client setup
- `src/features/demo/hooks/useBackgroundSync.ts` - Demo data synchronization
- `src/pages/sales/NewOrder.tsx` - Counter order creation

