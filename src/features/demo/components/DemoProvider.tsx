import React, { useEffect } from 'react';
import { DemoContext, useDemoProvider } from '../hooks/useDemoV2';

interface DemoProviderProps {
  children: React.ReactNode;
}

export const DemoProvider: React.FC<DemoProviderProps> = ({ children }) => {
  try {
    console.log('🔧 DemoProvider rendering...');
    const demoContextValue = useDemoProvider();
    console.log('✅ Demo context value created successfully');
    
    // Dev debug publisher and actions
    useEffect(() => {
      if (import.meta.env.DEV || process.env.NODE_ENV !== 'production') {
        try {
          if (typeof window !== 'undefined') {
            const { 
              isDemo, 
              slug, 
              demoRestaurantId, 
              orders, 
              orderCount, 
              todayOrdersCount, 
              revenueCents, 
              kitchenQueue,
              createCounterOrder,
              updateDemoOrderStatus
            } = demoContextValue;
            
            // Debug data
            window.__demoDebug = {
              isDemo,
              slug,
              demoRestaurantId,
              orders,
              kpis: {
                orderCount,
                todayOrdersCount,
                revenueCents,
                kitchenQueue
              }
            };

            // Dev actions
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (window as any).__demoActions = {
              createCounterOrder,
              updateDemoOrderStatus,
            };
          }
        } catch (error) {
          // Silently skip if window is not present
        }
      }
    }, [
      demoContextValue.isDemo,
      demoContextValue.slug,
      demoContextValue.demoRestaurantId,
      demoContextValue.orders,
      demoContextValue.orderCount,
      demoContextValue.todayOrdersCount,
      demoContextValue.revenueCents,
      demoContextValue.kitchenQueue,
      demoContextValue.createCounterOrder,
      demoContextValue.updateDemoOrderStatus
    ]);
    
    return (
      <DemoContext.Provider value={demoContextValue}>
        {children}
      </DemoContext.Provider>
    );
  } catch (error) {
    console.error('❌ Error in DemoProvider:', error);
    // Return children without demo context in case of error
    return <>{children}</>;
  }
};
