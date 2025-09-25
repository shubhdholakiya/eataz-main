import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { 
  Copy, 
  Clock, 
  MapPin, 
  Users, 
  Receipt, 
  Printer, 
  ShoppingCart,
  DollarSign,
  ExternalLink
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface OrderDetailsDrawerProps {
  order: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStatusUpdate?: (orderId: string, newStatus: string) => void;
}

export const OrderDetailsDrawer = ({ order, open, onOpenChange, onStatusUpdate }: OrderDetailsDrawerProps) => {
  const [isUpdating, setIsUpdating] = useState(false);
  const { toast } = useToast();

  if (!order) return null;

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

  const getAvailableActions = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'new':
        return [
          { action: 'PREPARING', label: 'Start Preparing', variant: 'default' as const },
          { action: 'CANCELLED', label: 'Cancel Order', variant: 'destructive' as const }
        ];
      case 'preparing':
        return [
          { action: 'READY', label: 'Mark Ready', variant: 'default' as const },
          { action: 'CANCELLED', label: 'Cancel Order', variant: 'destructive' as const }
        ];
      case 'ready':
        return [
          { action: 'SERVED', label: 'Mark Served', variant: 'default' as const }
        ];
      default:
        return [];
    }
  };

  const handleStatusUpdate = async (newStatus: string) => {
    setIsUpdating(true);
    try {
      const { data, error } = await supabase.functions.invoke('transition-order', {
        body: {
          order_id: order.id,
          new_status: newStatus
        }
      });

      if (error) throw error;

      if (data?.ok) {
        toast({
          title: 'Order Updated',
          description: `Order status changed to ${newStatus.toLowerCase()}`,
        });
        onStatusUpdate?.(order.id, newStatus);
      } else {
        throw new Error(data?.error?.message || 'Failed to update order');
      }
    } catch (error: any) {
      console.error('Error updating order status:', error);
      toast({
        title: 'Update Failed',
        description: error.message || 'Failed to update order status',
        variant: 'destructive',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const copyOrderCode = () => {
    navigator.clipboard.writeText(order.code);
    toast({
      title: 'Copied',
      description: 'Order code copied to clipboard',
    });
  };

  const handlePrint = () => {
    const printContent = `
      <div style="font-family: monospace; padding: 20px;">
        <h2 style="text-align: center; margin-bottom: 20px;">KITCHEN TICKET</h2>
        <p><strong>Order:</strong> ${order.code}</p>
        <p><strong>Table:</strong> ${order.tables?.table_number || 'Counter'}</p>
        <p><strong>Time:</strong> ${new Date(order.placed_at).toLocaleTimeString()}</p>
        <p><strong>Guests:</strong> ${order.guests || 1}</p>
        <hr style="margin: 20px 0;">
        ${order.order_items?.map((item: any) => `
          <div style="margin-bottom: 10px;">
            <strong>${item.quantity}x ${item.name_snapshot}</strong>
            ${item.notes ? `<br><em>Note: ${item.notes}</em>` : ''}
            ${item.order_item_modifiers?.map((mod: any) => `<br>  + ${mod.name_snapshot}`).join('') || ''}
          </div>
        `).join('') || ''}
        ${order.notes ? `<hr style="margin: 20px 0;"><p><strong>Order Notes:</strong> ${order.notes}</p>` : ''}
      </div>
    `;
    
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const formatCurrency = (cents: number, currency = 'usd') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(cents / 100);
  };

  const availableActions = getAvailableActions(order.status);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="space-y-4">
          <div className="flex items-center justify-between">
            <SheetTitle className="text-xl font-bold">Order Details</SheetTitle>
            <Badge className={getStatusColor(order.status)}>
              {order.status}
            </Badge>
          </div>
          
          <div className="flex items-center gap-2">
            <code className="text-lg font-mono bg-muted px-2 py-1 rounded">{order.code}</code>
            <Button variant="ghost" size="icon" onClick={copyOrderCode}>
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          
          <SheetDescription className="flex flex-wrap gap-4 text-sm">
            <span className="flex items-center gap-1">
              <MapPin className="w-4 h-4" />
              {order.tables?.table_number ? `Table ${order.tables.table_number}` : 'Counter'}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              {new Date(order.placed_at).toLocaleTimeString()}
            </span>
            <span className="flex items-center gap-1">
              <Users className="w-4 h-4" />
              {order.guests || 1} guests
            </span>
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6 mt-6">
          {/* Action Buttons */}
          {availableActions.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold">Actions</h3>
              <div className="flex flex-wrap gap-2">
                {availableActions.map((action) => (
                  <Button
                    key={action.action}
                    variant={action.variant}
                    size="sm"
                    onClick={() => handleStatusUpdate(action.action)}
                    disabled={isUpdating}
                  >
                    {action.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Order Items */}
          <div className="space-y-3">
            <h3 className="font-semibold">Items</h3>
            {order.order_items?.map((item: any, index: number) => (
              <div key={index} className="bg-muted/50 p-3 rounded-lg">
                <div className="flex justify-between items-start mb-2">
                  <span className="font-medium">{item.quantity}x {item.name_snapshot}</span>
                  <span className="font-semibold">
                    {formatCurrency(item.price_snapshot_cents * item.quantity, order.restaurants?.currency)}
                  </span>
                </div>
                
                {item.order_item_modifiers?.length > 0 && (
                  <div className="text-sm text-muted-foreground ml-4">
                    {item.order_item_modifiers.map((mod: any, modIndex: number) => (
                      <div key={modIndex} className="flex justify-between">
                        <span>+ {mod.name_snapshot}</span>
                        {mod.price_delta_snapshot_cents !== 0 && (
                          <span>{formatCurrency(mod.price_delta_snapshot_cents, order.restaurants?.currency)}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                
                {item.notes && (
                  <div className="text-sm text-muted-foreground mt-2 italic">
                    Note: {item.notes}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Order Notes */}
          {order.notes && (
            <div className="space-y-2">
              <h3 className="font-semibold">Order Notes</h3>
              <div className="bg-muted/50 p-3 rounded-lg text-sm">
                {order.notes}
              </div>
            </div>
          )}

          {/* Totals */}
          <div className="space-y-3">
            <h3 className="font-semibold">Total Breakdown</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotal_cents, order.restaurants?.currency)}</span>
              </div>
              
              {order.tax_cents > 0 && (
                <div className="flex justify-between">
                  <span>Tax</span>
                  <span>{formatCurrency(order.tax_cents, order.restaurants?.currency)}</span>
                </div>
              )}
              
              {order.service_charge_cents > 0 && (
                <div className="flex justify-between">
                  <span>Service Charge</span>
                  <span>{formatCurrency(order.service_charge_cents, order.restaurants?.currency)}</span>
                </div>
              )}
              
              {order.tip_cents > 0 && (
                <div className="flex justify-between">
                  <span>Tip</span>
                  <span>{formatCurrency(order.tip_cents, order.restaurants?.currency)}</span>
                </div>
              )}
              
              {order.waived_amount_cents > 0 && (
                <div className="flex justify-between text-destructive">
                  <span>Discount{order.discount_reason ? ` (${order.discount_reason})` : ''}</span>
                  <span>-{formatCurrency(order.waived_amount_cents, order.restaurants?.currency)}</span>
                </div>
              )}
              
              <Separator />
              
              <div className="flex justify-between font-bold text-lg">
                <span>Total</span>
                <span>{formatCurrency(order.total_cents, order.restaurants?.currency)}</span>
              </div>
            </div>
          </div>

          {/* Payments */}
          {order.payments && order.payments.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-semibold">Payments</h3>
              {order.payments.map((payment: any, index: number) => (
                <div key={index} className="bg-muted/50 p-3 rounded-lg">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="font-medium capitalize">{payment.method}</span>
                      <span className="text-sm text-muted-foreground ml-2">
                        ({payment.provider_kind})
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">
                        {formatCurrency(payment.amount_cents, order.restaurants?.currency)}
                      </div>
                      <Badge variant={payment.status === 'PAID' ? 'default' : 'secondary'} className="text-xs">
                        {payment.status}
                      </Badge>
                    </div>
                  </div>
                  
                  {payment.receipt_url && (
                    <Button variant="ghost" size="sm" className="mt-2 h-auto p-0" asChild>
                      <a href={payment.receipt_url} target="_blank" rel="noopener noreferrer">
                        <Receipt className="w-4 h-4 mr-1" />
                        View Receipt
                        <ExternalLink className="w-3 h-3 ml-1" />
                      </a>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Footer Actions */}
          <div className="space-y-2 pt-4 border-t">
            <Button variant="outline" onClick={handlePrint} className="w-full">
              <Printer className="w-4 h-4 mr-2" />
              Print Kitchen Ticket
            </Button>
            
            <Button variant="ghost" className="w-full" asChild>
              <Link to={`/sales/new?reorder=${order.id}`}>
                <ShoppingCart className="w-4 h-4 mr-2" />
                Reopen in POS
              </Link>
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};