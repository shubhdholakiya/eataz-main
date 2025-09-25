import { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { 
  Clock,
  CheckCircle,
  MapPin,
  Users,
  Receipt,
  ArrowLeft,
  Loader2,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { showApiError, showNetworkError, invokeWithErrorHandling, ERROR_CONTEXTS } from '@/lib/error-handler';
import { isNetworkError } from '@/lib/error-handler';

interface OrderStatus {
  id: string;
  code: string;
  status: string;
  guests: number;
  total_cents: number;
  placed_at: string;
  table_number?: string;
  restaurant_name: string;
  currency: string;
  items: Array<{
    id: string;
    quantity: number;
    name: string;
    price_cents: number;
    notes?: string;
    modifiers: Array<{
      name: string;
      price_delta_cents: number;
    }>;
  }>;
}

const ToGo = () => {
  const { orderId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [order, setOrder] = useState<OrderStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const token = searchParams.get('token');

  useEffect(() => {
    if (orderId && token) {
      loadOrderStatus();
      // Poll every 5 seconds
      const interval = setInterval(loadOrderStatus, 5000);
      return () => clearInterval(interval);
    }
  }, [orderId, token]);

  const loadOrderStatus = async () => {
    try {
      const { data, error } = await invokeWithErrorHandling(
        supabase,
        'get-order-public',
        { body: { order_id: orderId, token: token } },
        'qr'
      );

      if (error) {
        setError(error.error?.message || 'Failed to load order status');
        if (loading) {
          showApiError(error, ERROR_CONTEXTS.qr, {
            onRetry: isNetworkError(error.error) ? loadOrderStatus : undefined
          });
        }
        return;
      }

      setOrder(data as OrderStatus);
      setError(null);
      setLastUpdated(new Date());
    } catch (error: any) {
      console.error('Error loading order status:', error);
      const errorMsg = error.message || 'Failed to load order status';
      setError(errorMsg);
      
      if (loading) {
        if (isNetworkError(error)) {
          showNetworkError({ onRetry: loadOrderStatus });
        } else {
          showApiError(null, ERROR_CONTEXTS.qr);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const getStatusInfo = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'new':
        return {
          label: 'Order Received',
          color: 'bg-warning text-warning-foreground',
          icon: Clock,
          description: 'Your order has been received and will be prepared shortly.'
        };
      case 'preparing':
        return {
          label: 'Preparing',
          color: 'bg-primary text-primary-foreground',
          icon: Clock,
          description: 'Your order is being prepared by our kitchen team.'
        };
      case 'ready':
        return {
          label: 'Ready for Pickup',
          color: 'bg-success text-success-foreground animate-pulse-glow',
          icon: CheckCircle,
          description: 'Your order is ready! Please come to the counter for pickup.'
        };
      case 'served':
        return {
          label: 'Completed',
          color: 'bg-muted text-muted-foreground',
          icon: CheckCircle,
          description: 'Your order has been completed. Thank you!'
        };
      case 'cancelled':
        return {
          label: 'Cancelled',
          color: 'bg-destructive text-destructive-foreground',
          icon: AlertCircle,
          description: 'Your order has been cancelled. Please contact the restaurant for more information.'
        };
      default:
        return {
          label: status || 'Unknown',
          color: 'bg-muted text-muted-foreground',
          icon: Clock,
          description: 'Order status is being updated.'
        };
    }
  };

  const getElapsedTime = () => {
    if (!order?.placed_at) return '';
    
    const placed = new Date(order.placed_at);
    const now = new Date();
    const diffMinutes = Math.floor((now.getTime() - placed.getTime()) / 60000);
    
    if (diffMinutes < 60) {
      return `${diffMinutes} minutes ago`;
    } else {
      const hours = Math.floor(diffMinutes / 60);
      const remainingMinutes = diffMinutes % 60;
      return `${hours}h ${remainingMinutes}m ago`;
    }
  };

  const formatCurrency = (cents: number, currency = 'usd') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(cents / 100);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span>Loading order status...</span>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="pt-6">
            <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Order Not Found</h2>
            <p className="text-muted-foreground mb-4">
              {error || 'We could not find your order. Please check your link or contact the restaurant.'}
            </p>
            <div className="space-y-2">
              <Button onClick={() => loadOrderStatus()} variant="outline" className="w-full">
                <RefreshCw className="w-4 h-4 mr-2" />
                Try Again
              </Button>
              <Button onClick={() => navigate('/')} variant="ghost" className="w-full">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Go Home
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const statusInfo = getStatusInfo(order.status);
  const StatusIcon = statusInfo.icon;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-10">
        <div className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => navigate('/')}
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div>
                <h1 className="font-bold text-lg">Order Status</h1>
                <p className="text-sm text-muted-foreground">
                  {order.restaurant_name}
                </p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={loadOrderStatus}>
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <div className="p-4 max-w-2xl mx-auto space-y-6">
        {/* Order Status Card */}
        <Card className="card-elevated">
          <CardContent className="p-6 text-center">
            <div className="mb-4">
              <StatusIcon className="w-16 h-16 mx-auto mb-4 text-primary" />
              <Badge className={`${statusInfo.color} text-lg px-4 py-2`}>
                {statusInfo.label}
              </Badge>
            </div>
            
            <h2 className="text-2xl font-bold mb-2">Order {order.code}</h2>
            <p className="text-muted-foreground mb-4">
              {statusInfo.description}
            </p>
            
            <div className="flex justify-center items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                Placed {getElapsedTime()}
              </span>
              {order.table_number && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  Table {order.table_number}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Users className="w-4 h-4" />
                {order.guests} guests
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Order Items */}
        <Card className="card-elevated">
          <CardContent className="p-6">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Receipt className="w-5 h-5" />
              Order Items
            </h3>
            
            <div className="space-y-3">
              {order.items.map((item, index) => (
                <div key={index} className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="font-medium">
                      {item.quantity}x {item.name}
                    </div>
                    
                    {item.modifiers.length > 0 && (
                      <div className="text-sm text-muted-foreground ml-4 mt-1">
                        {item.modifiers.map((mod, modIndex) => (
                          <div key={modIndex}>
                            + {mod.name}
                            {mod.price_delta_cents !== 0 && (
                              <span className="ml-1">
                                ({formatCurrency(mod.price_delta_cents, order.currency)})
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {item.notes && (
                      <div className="text-sm text-muted-foreground mt-1 italic">
                        Note: {item.notes}
                      </div>
                    )}
                  </div>
                  
                  <div className="font-semibold">
                    {formatCurrency(item.price_cents * item.quantity, order.currency)}
                  </div>
                </div>
              ))}
            </div>
            
            <Separator className="my-4" />
            
            <div className="flex justify-between items-center font-bold text-lg">
              <span>Total</span>
              <span>{formatCurrency(order.total_cents, order.currency)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Pickup Instructions */}
        {order.status.toLowerCase() === 'ready' && (
          <Card className="card-elevated border-success/50 bg-success/5">
            <CardContent className="p-6 text-center">
              <CheckCircle className="w-12 h-12 text-success mx-auto mb-4" />
              <h3 className="font-bold text-lg mb-2">Ready for Pickup!</h3>
              <p className="text-muted-foreground">
                Please come to the counter with your order number <strong>{order.code}</strong> to collect your order.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Last Updated */}
        <div className="text-center text-xs text-muted-foreground">
          Last updated: {lastUpdated.toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
};

export default ToGo;