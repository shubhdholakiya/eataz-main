# Routing Precedence Documentation

## Decision Trees

### SmartDashboardRoute.tsx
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

### SmartOrdersRoute.tsx
```
1. Parse query params: mode, forceDemo
2. Check user authentication  
3. Compute demo session validity (4 LS keys + slug match + expiry)
4. Compute dev override: NODE_ENV !== 'production' && mode === 'demo' && forceDemo === '1'

Decision Tree:
├── User authenticated AND NOT forceDemo override?
│   └── YES → Orders (real)
├── mode === 'demo' AND (valid demo session OR forceDemo override)?
│   └── YES → DemoProvider > OriginalOrdersPage
└── Default → Orders (real)
```

### SmartKitchenRoute.tsx
```
1. Parse query params: mode, forceDemo
2. Check user authentication
3. Compute demo session validity (4 LS keys + slug match + expiry)  
4. Compute dev override: NODE_ENV !== 'production' && mode === 'demo' && forceDemo === '1'

Decision Tree:
├── User authenticated AND NOT forceDemo override?
│   └── YES → Kitchen (real)
├── mode === 'demo' AND (valid demo session OR forceDemo override)?
│   └── YES → DemoProvider > OriginalKitchenPage
└── Default → Kitchen (real)
```

## Expected Precedence

### Rule 1: Authenticated User Priority
```typescript
// From SmartDashboardRoute.tsx lines 71-78
if (user && !isForceDemoOverride) {
  console.debug('[SmartDashboardRoute] real=true (auth present)');
  return <RealDashboardPage />;
}
```
- **If user is authenticated** → Always show real pages
- **Exception**: Dev override (`forceDemo=1`) bypasses this rule

### Rule 2: Demo Route with Valid Session
```typescript
// From SmartDashboardRoute.tsx lines 81-95
if (isDemoRoute && (hasValidDemoSession || isForceDemoOverride)) {
  // Render demo page wrapped in provider
  return (
    <DemoProvider>
      <ClassicDemoDashboard />
    </DemoProvider>
  );
}
```
- **If `?mode=demo`** AND valid demo session → Show demo pages
- **Valid session requires**: All 4 LS keys + slug match + not expired

### Rule 3: Fallback to Real
```typescript
// From SmartDashboardRoute.tsx lines 98-113
if (!user) {
  return <RealDashboardPage />; // No auth = real fallback
}
return <RealDashboardPage />; // Default fallback
```
- **All other cases** → Show real pages

## Dev-Only Override

### Implementation
```typescript
// From SmartDashboardRoute.tsx lines 57-58
const isForceDemoOverride = process.env.NODE_ENV !== 'production' && 
                           isDemoRoute && forceDemo === '1';
```

### What It Bypasses
- **Authentication check**: Allows demo mode even when logged in
- **Demo session validation**: Allows demo mode without valid LS keys
- **Use case**: Developer testing while authenticated

### Usage
```
/r/test-restaurant/dashboard?mode=demo&forceDemo=1
```
- Shows demo dashboard even if logged in
- Shows "Demo Not Available" screen if no LS keys (allows demo creation)

## Provider Wrapping

### Demo Pages Must Be Wrapped
```typescript
// SmartDashboardRoute.tsx lines 88-94
return (
  <React.Suspense fallback={<DashboardFallback />}>
    <DemoProvider>
      <ClassicDemoDashboard />
    </DemoProvider>
  </React.Suspense>
);
```

### Why Provider Wrapping is Critical
- **useDemoV2 context**: Demo pages need access to demo session data
- **Prevents blank pages**: Without provider, demo pages render blank
- **Consistent behavior**: All demo pages get same context

### Provider Locations
| Route | Demo Component | Provider Wrapping |
|-------|----------------|-------------------|
| Dashboard | `ClassicDemoDashboard` | `<DemoProvider>` in SmartDashboardRoute |
| Orders | `OriginalOrdersPage` | `<DemoProvider>` in SmartOrdersRoute |
| Kitchen | `OriginalKitchenPage` | `<DemoProvider>` in SmartKitchenRoute |
| Menu | `OriginalMenuPage` | `<DemoProvider>` in SmartMenuRoute |

## Route Examples

### Authenticated User Scenarios
```
/r/test-restaurant/dashboard → RealDashboardPage
/r/test-restaurant/dashboard?mode=demo → RealDashboardPage (auth takes precedence)
/r/test-restaurant/dashboard?mode=demo&forceDemo=1 → DemoProvider > ClassicDemoDashboard (dev override)
```

### Unauthenticated User Scenarios  
```
/r/test-restaurant/dashboard → RealDashboardPage (fallback)
/r/test-restaurant/dashboard?mode=demo → RealDashboardPage (no valid demo session)
/r/test-restaurant/dashboard?mode=demo&forceDemo=1 → DemoProvider > ClassicDemoDashboard (dev override)
```

### Valid Demo Session Scenarios
```
/r/test-restaurant/dashboard?mode=demo → DemoProvider > ClassicDemoDashboard
/r/test-restaurant/orders?mode=demo → DemoProvider > OriginalOrdersPage
/r/test-restaurant/kitchen?mode=demo → DemoProvider > OriginalKitchenPage
```

## Console Debug Logs

### Real Page Selection
```
[SmartDashboardRoute] real=true (auth present)
[SmartOrdersRoute] real=true (auth present)  
[SmartKitchenRoute] real=true (auth present)
```

### Demo Page Selection
```
[SmartDashboardRoute] DEMO (dev override, keys optional)
[SmartDashboardRoute] DEMO (valid LS keys)
[SmartOrdersRoute] DEMO (dev override, keys optional)
[SmartOrdersRoute] DEMO (valid LS keys)
[SmartKitchenRoute] DEMO (dev override, keys optional)
[SmartKitchenRoute] DEMO (valid LS keys)
```

### Fallback Selection
```
[SmartDashboardRoute] fallback=real (no auth)
[SmartDashboardRoute] fallback=real (default)
```

## Validation Logic

### Demo Session Validation
```typescript
// From SmartDashboardRoute.tsx lines 46-54
const jwt = localStorage.getItem('eataz:demo_jwt_v2');
const restaurantId = localStorage.getItem('eataz:demo_restaurant_id_v2');
const demoSlug = localStorage.getItem('eataz:demo_slug_v2');
const expiresAt = localStorage.getItem('eataz:demo_expires_at_v2');

const hasValidDemoSession = jwt && restaurantId && demoSlug && expiresAt && 
                           demoSlug === subdomain && 
                           new Date(expiresAt) > new Date();
```

### Required Conditions
1. **All 4 LS keys present**: jwt, restaurantId, demoSlug, expiresAt
2. **Slug matches subdomain**: `demoSlug === subdomain`
3. **Not expired**: `new Date(expiresAt) > new Date()`

### Dev Override Conditions
1. **Development environment**: `process.env.NODE_ENV !== 'production'`
2. **Demo mode requested**: `modeParam === 'demo'`
3. **Force flag present**: `forceDemo === '1'`

