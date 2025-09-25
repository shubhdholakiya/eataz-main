import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { useTenantHref } from '@/lib/urls';
import { useTenantStore } from '@/stores/tenantStore';
import { showApiError, showNetworkError, ERROR_CONTEXTS, isNetworkError } from '@/lib/error-handler';

interface Order {
  id: string;
  code: string;
  status: string;
  order_items: Array<{
    id: string;
    quantity: number;
    name_snapshot: string;
    price_snapshot_cents: number;
    notes?: string;
    order_item_modifiers: Array<{
      name_snapshot: string;
      price_delta_snapshot_cents: number;
    }>;
  }>;
}

export const useOrderActions = () => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { activeRestaurantName } = useTenantStore();
  const newOrderHref = useTenantHref('sales/new');
  

  const reopenInPOS = async (order: Order) => {
    try {
      setLoading(true);

      // Construct cart data from order items
      const cartItems = order.order_items.map(item => ({
        id: `reopened-${item.id}`,
        name: item.name_snapshot,
        price_cents: item.price_snapshot_cents,
        quantity: item.quantity,
        notes: item.notes || '',
        modifiers: item.order_item_modifiers.map(mod => ({
          name: mod.name_snapshot,
          price_delta_cents: mod.price_delta_snapshot_cents
        }))
      }));

      // Store in sessionStorage for POS to pick up
      sessionStorage.setItem('pos_preloaded_cart', JSON.stringify({
        items: cartItems,
        source: 'reopen',
        originalOrderCode: order.code
      }));

      toast({
        title: "Order Reopened",
        description: `Order ${order.code} has been reopened in POS`,
      });

      navigate(newOrderHref);
    } catch (error: any) {
      console.error('Error reopening order:', error);
      if (isNetworkError(error)) {
        showNetworkError({ onRetry: () => reopenInPOS(order) });
      } else {
        showApiError(null, ERROR_CONTEXTS.pos);
      }
    } finally {
      setLoading(false);
    }
  };

  const printReceipt = async (order: Order) => {
    try {
      setLoading(true);

      // Generate receipt content
      const receiptContent = `
        <html>
          <head>
            <title>Receipt - ${order.code}</title>
            <style>
              body { 
                font-family: 'Courier New', monospace; 
                width: 300px; 
                margin: 0 auto; 
                padding: 20px;
                line-height: 1.4;
              }
              .header { 
                text-align: center; 
                border-bottom: 2px solid #000; 
                padding-bottom: 10px; 
                margin-bottom: 15px; 
              }
              .order-info { 
                margin-bottom: 15px; 
                border-bottom: 1px dashed #000; 
                padding-bottom: 10px; 
              }
              .items { 
                margin-bottom: 15px; 
              }
              .item { 
                margin-bottom: 8px; 
              }
              .item-line { 
                display: flex; 
                justify-content: space-between; 
              }
              .modifier { 
                margin-left: 20px; 
                font-size: 0.9em; 
                color: #666; 
              }
              .total { 
                border-top: 2px solid #000; 
                padding-top: 10px; 
                font-weight: bold; 
                text-align: center; 
              }
              @media print {
                body { width: auto; margin: 0; padding: 10px; }
              }
            </style>
          </head>
          <body>
            <div class="header">
              <h2>${activeRestaurantName || 'Restaurant'}</h2>
              <p>Order Receipt</p>
            </div>
            
            <div class="order-info">
              <p><strong>Order:</strong> ${order.code}</p>
              <p><strong>Status:</strong> ${order.status}</p>
              <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
              <p><strong>Time:</strong> ${new Date().toLocaleTimeString()}</p>
            </div>
            
            <div class="items">
              <h3>Items:</h3>
              ${order.order_items.map(item => `
                <div class="item">
                  <div class="item-line">
                    <span>${item.quantity}x ${item.name_snapshot}</span>
                    <span>$${(item.price_snapshot_cents / 100).toFixed(2)}</span>
                  </div>
                  ${item.order_item_modifiers.map(mod => `
                    <div class="modifier">
                      + ${mod.name_snapshot}
                      ${mod.price_delta_snapshot_cents !== 0 ? ` (+$${(mod.price_delta_snapshot_cents / 100).toFixed(2)})` : ''}
                    </div>
                  `).join('')}
                  ${item.notes ? `<div class="modifier">Note: ${item.notes}</div>` : ''}
                </div>
              `).join('')}
            </div>
            
            <div class="total">
              <p>Total: $${(order.order_items.reduce((sum, item) => {
                const itemTotal = item.price_snapshot_cents * item.quantity;
                const modifierTotal = item.order_item_modifiers.reduce((modSum, mod) => 
                  modSum + (mod.price_delta_snapshot_cents * item.quantity), 0);
                return sum + itemTotal + modifierTotal;
              }, 0) / 100).toFixed(2)}</p>
            </div>
            
            <div style="text-align: center; margin-top: 20px; font-size: 0.9em;">
              <p>Thank you for your business!</p>
            </div>
          </body>
        </html>
      `;

      const printWindow = window.open('', '_blank', 'width=400,height=600');
      if (!printWindow) {
        toast({
          title: "Print Failed", 
          description: "Could not open print window. Please check popup blocker.",
          variant: "destructive"
        });
        return;
      }

      printWindow.document.write(receiptContent);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();

      toast({
        title: "Receipt Printed",
        description: `Receipt for order ${order.code} sent to printer`,
      });
    } catch (error: any) {
      console.error('Error printing receipt:', error);
      toast({
        title: "Print Failed",
        description: "Failed to print receipt. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return {
    loading,
    reopenInPOS,
    printReceipt
  };
};
