import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { ErrorBoundary } from "./components/ErrorBoundary";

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

// Simple fallback components
const HomeFallback = () => (
  <div style={{ padding: '40px', textAlign: 'center', fontFamily: 'system-ui' }}>
    <h1>🏠 Eataz - Restaurant POS</h1>
    <p>Loading home page...</p>
    <button onClick={() => window.location.reload()}>Reload</button>
  </div>
);

const PageFallback = ({ pageName }: { pageName: string }) => (
  <div style={{ padding: '40px', textAlign: 'center', fontFamily: 'system-ui' }}>
    <h2>Loading {pageName}...</h2>
    <button onClick={() => window.location.reload()}>Reload</button>
  </div>
);

// Safe Component Wrapper
const SafeComponent = ({ 
  children, 
  fallback, 
  name 
}: { 
  children: React.ReactNode;
  fallback: React.ReactNode;
  name: string;
}) => (
  <ErrorBoundary componentName={name}>
    <Suspense fallback={fallback}>
      {children}
    </Suspense>
  </ErrorBoundary>
);

// Import the simple home page
const SimpleHomePage = lazy(() => 
  import("./pages/SimpleHomePage")
    .catch(() => ({ default: HomeFallback }))
);

const AppV2Minimal = () => {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          
          <BrowserRouter>
            <Routes>
              {/* Home route */}
              <Route 
                path="/" 
                element={
                  <SafeComponent 
                    fallback={<HomeFallback />}
                    name="HomePage"
                  >
                    <SimpleHome />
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
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default AppV2Minimal;
