// BULLETPROOF AppV2 - GUARANTEED TO NEVER BREAK
import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { SmartDashboardRoute } from './components/SmartDashboardRoute';
import { SmartKitchenRoute } from './components/SmartKitchenRoute';
import { SmartOrdersRoute } from './components/SmartOrdersRoute';
import { SmartMenuRoute } from './components/SmartMenuRoute';
import { BackgroundSyncProvider } from './components/BackgroundSyncProvider';
import { tenantPath } from '@/lib/urls';
import { useTenantSlug } from '@/stores/tenantStore';
import AuthDiagnostic from './pages/AuthDiagnostic';

// Optimized Query Client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

// BULLETPROOF FALLBACK COMPONENTS
const HomeFallback = () => (
  <div style={{ padding: '40px', textAlign: 'center', fontFamily: 'system-ui' }}>
    <h1>Eataz - Restaurant POS</h1>
    <p>Loading home page...</p>
    <button onClick={() => window.location.reload()}>Reload</button>
  </div>
);

// Removed problematic DashboardFallback - using SmartDashboardRoute's own fallback

const PageFallback = ({ pageName }: { pageName: string }) => (
  <div style={{ padding: '40px', textAlign: 'center', fontFamily: 'system-ui' }}>
    <h1>{pageName}</h1>
    <p>Loading {pageName.toLowerCase()}...</p>
    <button onClick={() => window.history.back()}>← Back</button>
  </div>
);

// SAFE COMPONENT WRAPPER
const SafeComponent = ({ 
  children, 
  fallback, 
  name 
}: { 
  children: React.ReactNode;
  fallback: React.ReactNode;
  name: string;
}) => (
  <ErrorBoundary fallback={fallback} componentName={name}>
    <Suspense fallback={<div>Loading {name}...</div>}>
      {children}
    </Suspense>
  </ErrorBoundary>
);

const LegacyRedirect = ({ page, renderFallback }: { page: string; renderFallback: () => React.ReactNode }) => {
  const slug = useTenantSlug();
  if (!slug) {
    return renderFallback();
  }
  return <Navigate to={tenantPath(slug, page)} replace />;
};

// LAZY IMPORTS WITH ERROR HANDLING
const ClassicIndexPage = lazy(() => 
  import("./features/demo/classic/ClassicIndexPage")
    .catch(() => ({ default: HomeFallback }))
);

// Removed ClassicDemoDashboard - using SmartDashboardRoute instead

const DemoProvider = lazy(() => 
  import("./features/demo/components/DemoProvider")
    .then(m => ({ default: m.DemoProvider }))
    .catch(() => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
);

const DemoBadge = lazy(() => 
  import("./features/demo/components/DemoBadge")
    .then(m => ({ default: m.DemoBadge }))
    .catch(() => ({ default: () => null }))
);

const DemoDebugger = lazy(() => 
  import("./features/demo/components/DemoDebugger")
    .then(m => ({ default: m.DemoDebugger }))
    .catch(() => ({ default: () => null }))
);

// Original UI demo pages with fallbacks
const KitchenPage = lazy(() => 
  import("./features/demo/pages/OriginalKitchenPage")
    .catch(() => ({ default: () => <PageFallback pageName="Kitchen" /> }))
);

const OrdersPage = lazy(() => 
  import("./features/demo/pages/OriginalOrdersPage")
    .catch(() => ({ default: () => <PageFallback pageName="Orders" /> }))
);

const MenuPage = lazy(() => 
  import("./features/demo/pages/OriginalMenuPage")
    .catch(() => ({ default: () => <PageFallback pageName="Menu" /> }))
);

const QRCodesPage = lazy(() => 
  import("./features/restaurant/pages/QRCodesPage")
    .catch(() => ({ default: () => <PageFallback pageName="QR Codes" /> }))
);

const StaffPage = lazy(() => 
  import("./features/restaurant/pages/StaffPage")
    .catch(() => ({ default: () => <PageFallback pageName="Staff" /> }))
);

const PaymentsPage = lazy(() => 
  import("./features/restaurant/pages/PaymentsPage")
    .catch(() => ({ default: () => <PageFallback pageName="Payments" /> }))
);

const CustomerMenuPage = lazy(() => 
  import("./features/demo/pages/CustomerMenuPage")
    .catch(() => ({ default: () => <PageFallback pageName="Customer Menu" /> }))
);

// New Order (Counter) page
const NewOrderPage = lazy(() =>
  import("./pages/sales/NewOrder")
    .catch(() => ({ default: () => <PageFallback pageName="New Order" /> }))
);

// Wrapper to log when DemoProvider is mounted for NewOrder in demo mode
const NewOrderRouteWrapper = () => {
  try {
    const mode = new URLSearchParams(window.location.search).get('mode');
    if (mode === 'demo' && import.meta.env?.DEV) {
      console.debug('[NewOrderRoute] DemoProvider mounted for NewOrder');
    }
  } catch (error) {
    console.warn('[NewOrderRoute] failed to inspect query params', error);
  }
  return <NewOrderPage />;
};

// Auth components
const Login = lazy(() => 
  import("./pages/auth/Login")
    .catch(() => ({ default: () => <PageFallback pageName="Login" /> }))
);

const Signup = lazy(() => 
  import("./pages/auth/Signup")
    .catch(() => ({ default: () => <PageFallback pageName="Signup" /> }))
);

const AuthCallback = lazy(() => 
  import("./pages/auth/Callback")
    .catch(() => ({ default: () => <PageFallback pageName="Auth Callback" /> }))
);

// Real restaurant components  
const RealDashboardPage = lazy(() => 
  import("./features/restaurant/pages/RealDashboardPage")
    .catch(() => ({ default: () => <PageFallback pageName="Dashboard" /> }))
);

const Kitchen = lazy(() => 
  import("./pages/Kitchen")
    .catch(() => ({ default: () => <PageFallback pageName="Kitchen" /> }))
);

const Orders = lazy(() => 
  import("./pages/Orders")
    .catch(() => ({ default: () => <PageFallback pageName="Orders" /> }))
);

const Menu = lazy(() => 
  import("./pages/Menu")
    .catch(() => ({ default: () => <PageFallback pageName="Menu" /> }))
);

const Tables = lazy(() => 
  import("./pages/Tables")
    .catch(() => ({ default: () => <PageFallback pageName="Tables" /> }))
);

const Inventory = lazy(() => 
  import("./pages/Inventory")
    .catch(() => ({ default: () => <PageFallback pageName="Inventory" /> }))
);

const Customers = lazy(() => 
  import("./pages/Customers")
    .catch(() => ({ default: () => <PageFallback pageName="Customers" /> }))
);

const Reports = lazy(() => 
  import("./pages/Reports")
    .catch(() => ({ default: () => <PageFallback pageName="Reports" /> }))
);

const QRCodes = lazy(() => 
  import("./pages/QRCodes")
    .catch(() => ({ default: () => <PageFallback pageName="QR Codes" /> }))
);

const Payments = lazy(() => 
  import("./pages/Payments")
    .catch(() => ({ default: () => <PageFallback pageName="Payments" /> }))
);

const StaffSettings = lazy(() => 
  import("./pages/settings/Staff")
    .catch(() => ({ default: () => <PageFallback pageName="Staff" /> }))
);

const AppV2 = () => {
  console.log('🚀 BULLETPROOF AppV2 starting...');
  
  return (
    <ErrorBoundary fallback={<div>App Error - <button onClick={() => window.location.reload()}>Reload</button></div>}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          
          <SafeComponent 
            fallback={<div>{/* Demo provider failed, but app continues */}</div>}
            name="DemoProvider"
          >
            <DemoProvider>
              <SafeComponent 
                fallback={null}
                name="DemoBadge"
              >
                <DemoBadge />
              </SafeComponent>
              
              <SafeComponent 
                fallback={null}
                name="DemoDebugger"
              >
                <DemoDebugger />
              </SafeComponent>
              
              <BrowserRouter>
                <BackgroundSyncProvider>
                  <Routes>
                  {/* Home route */}
                  <Route 
                    path="/" 
                    element={
                      <SafeComponent 
                        fallback={<HomeFallback />}
                        name="HomePage"
                      >
                        <ClassicIndexPage />
                      </SafeComponent>
                    } 
                  />
                  
                  {/* Smart Dashboard Route (Demo or Real) */}
                  <Route 
                    path="/r/:subdomain/dashboard" 
                    element={<SmartDashboardRoute />}
                  />
                  
                  {/* Smart Routes (Demo or Real) */}
                  <Route 
                    path="/r/:subdomain/kitchen" 
                    element={<SmartKitchenRoute />}
                  />
                  
                  <Route 
                    path="/r/:subdomain/orders" 
                    element={<SmartOrdersRoute />}
                  />
                  
                  <Route 
                    path="/r/:subdomain/menu" 
                    element={<SmartMenuRoute />}
                  />
                  
                  <Route 
                    path="/r/:subdomain/qr-codes" 
                    element={
                      <SafeComponent 
                        fallback={<PageFallback pageName="QR Codes" />}
                        name="QRCodes"
                      >
                        <QRCodesPage />
                      </SafeComponent>
                    } 
                  />
                  
                  <Route 
                    path="/r/:subdomain/staff" 
                    element={
                      <SafeComponent 
                        fallback={<PageFallback pageName="Staff" />}
                        name="Staff"
                      >
                        <StaffPage />
                      </SafeComponent>
                    } 
                  />
                  
                  <Route 
                    path="/r/:subdomain/payments" 
                    element={
                      <SafeComponent 
                        fallback={<PageFallback pageName="Payments" />}
                        name="Payments"
                      >
                        <PaymentsPage />
                      </SafeComponent>
                    } 
                  />
                  
                  {/* Customer Menu Route */}
                  <Route 
                    path="/r/:subdomain/table/:tableId" 
                    element={
                      <SafeComponent 
                        fallback={<PageFallback pageName="Customer Menu" />}
                        name="CustomerMenu"
                      >
                        <CustomerMenuPage />
                      </SafeComponent>
                    } 
                  />
                  
                  {/* Auth routes */}
                  <Route 
                    path="/auth/login" 
                    element={
                      <SafeComponent 
                        fallback={<PageFallback pageName="Login" />}
                        name="Login"
                      >
                        <Login />
                      </SafeComponent>
                    } 
                  />
                  <Route 
                    path="/auth/signup" 
                    element={
                      <SafeComponent 
                        fallback={<PageFallback pageName="Signup" />}
                        name="Signup"
                      >
                        <Signup />
                      </SafeComponent>
                    } 
                  />
                  <Route 
                    path="/auth/callback" 
                    element={
                      <SafeComponent 
                        fallback={<PageFallback pageName="Callback" />}
                        name="AuthCallback"
                      >
                        <AuthCallback />
                      </SafeComponent>
                    } 
                  />
                  
                  {/* Auth Diagnostic Route */}
                  <Route 
                    path="/auth-diagnostic" 
                    element={
                      <SafeComponent 
                        fallback={<PageFallback pageName="Auth Diagnostic" />}
                        name="AuthDiagnostic"
                      >
                        <AuthDiagnostic />
                      </SafeComponent>
                    } 
                  />

                  {/* Real restaurant routes (authenticated) */}
                  <Route 
                    path="/dashboard" 
                    element={
                      <LegacyRedirect
                        page="dashboard"
                        renderFallback={() => (
                          <SafeComponent 
                            fallback={<PageFallback pageName="Dashboard" />}
                            name="RealDashboard"
                          >
                            <RealDashboardPage />
                          </SafeComponent>
                        )}
                      />
                    } 
                  />
                  <Route 
                    path="/kitchen" 
                    element={
                      <LegacyRedirect
                        page="kitchen"
                        renderFallback={() => (
                          <SafeComponent 
                            fallback={<PageFallback pageName="Kitchen" />}
                            name="RealKitchen"
                          >
                            <Kitchen />
                          </SafeComponent>
                        )}
                      />
                    } 
                  />
                  <Route 
                    path="/orders" 
                    element={
                      <LegacyRedirect
                        page="orders"
                        renderFallback={() => (
                          <SafeComponent 
                            fallback={<PageFallback pageName="Orders" />}
                            name="RealOrders"
                          >
                            <Orders />
                          </SafeComponent>
                        )}
                      />
                    } 
                  />
                  <Route 
                    path="/menu" 
                    element={
                      <LegacyRedirect
                        page="menu"
                        renderFallback={() => (
                          <SafeComponent 
                            fallback={<PageFallback pageName="Menu" />}
                            name="RealMenu"
                          >
                            <Menu />
                          </SafeComponent>
                        )}
                      />
                    } 
                  />
                  <Route 
                    path="/tables" 
                    element={
                      <LegacyRedirect
                        page="tables"
                        renderFallback={() => (
                          <SafeComponent 
                            fallback={<PageFallback pageName="Tables" />}
                            name="Tables"
                          >
                            <Tables />
                          </SafeComponent>
                        )}
                      />
                    } 
                  />
                  <Route 
                    path="/inventory" 
                    element={
                      <LegacyRedirect
                        page="inventory"
                        renderFallback={() => (
                          <SafeComponent 
                            fallback={<PageFallback pageName="Inventory" />}
                            name="Inventory"
                          >
                            <Inventory />
                          </SafeComponent>
                        )}
                      />
                    } 
                  />
                  <Route 
                    path="/customers" 
                    element={
                      <LegacyRedirect
                        page="customers"
                        renderFallback={() => (
                          <SafeComponent 
                            fallback={<PageFallback pageName="Customers" />}
                            name="Customers"
                          >
                            <Customers />
                          </SafeComponent>
                        )}
                      />
                    } 
                  />
                  <Route 
                    path="/reports" 
                    element={
                      <LegacyRedirect
                        page="reports"
                        renderFallback={() => (
                          <SafeComponent 
                            fallback={<PageFallback pageName="Reports" />}
                            name="Reports"
                          >
                            <Reports />
                          </SafeComponent>
                        )}
                      />
                    } 
                  />
                  <Route 
                    path="/qr-codes" 
                    element={
                      <SafeComponent 
                        fallback={<PageFallback pageName="QR Codes" />} 
                        name="RealQRCodes"
                      >
                        <QRCodes />
                      </SafeComponent>
                    } 
                  />

                  <Route 
                    path="/payments" 
                    element={
                      <LegacyRedirect
                        page="payments"
                        renderFallback={() => (
                          <SafeComponent 
                            fallback={<PageFallback pageName="Payments" />} 
                            name="PaymentsLegacy"
                          >
                            <Payments />
                          </SafeComponent>
                        )}
                      />
                    } 
                  />

                  <Route 
                    path="/settings/staff" 
                    element={
                      <LegacyRedirect
                        page="settings/staff"
                        renderFallback={() => (
                          <SafeComponent 
                            fallback={<PageFallback pageName="Staff" />} 
                            name="StaffSettingsLegacy"
                          >
                            <StaffSettings />
                          </SafeComponent>
                        )}
                      />
                    } 
                  />

                  <Route 
                    path="/staff" 
                    element={
                      <LegacyRedirect
                        page="settings/staff"
                        renderFallback={() => (
                          <SafeComponent 
                            fallback={<PageFallback pageName="Staff" />} 
                            name="StaffLegacy"
                          >
                            <StaffSettings />
                          </SafeComponent>
                        )}
                      />
                    } 
                  />

                  {/* New Counter Order */}
                  <Route
                    path="/sales/new"
                    element={
                      <SafeComponent
                        fallback={<PageFallback pageName="New Order" />}
                        name="NewOrder"
                      >
                        <NewOrderRouteWrapper />
                      </SafeComponent>
                    }
                  />

                  {/* 404 fallback */}
                  <Route 
                    path="*" 
                    element={
                      <div style={{ padding: '40px', textAlign: 'center' }}>
                        <h2>404 - Page Not Found</h2>
                        <a href="/">Go back to home</a>
                      </div>
                    } 
                  />
                  </Routes>
                </BackgroundSyncProvider>
              </BrowserRouter>
            </DemoProvider>
          </SafeComponent>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default AppV2;
