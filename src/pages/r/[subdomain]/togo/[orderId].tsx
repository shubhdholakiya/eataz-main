import { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, Clock, CheckCircle, Truck, Package, Home } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface OrderStatus {
  order: {
    id: string;
    code: string;
    status: string;
    placed_at: string;
    total_cents: number;
    notes?: string;
    guests: number;
    table?: {
      table_number: string;
      location_name: string;
    };
  };
  restaurant: {
    name: string;
    currency: string;
  };
  items: Array<{
    name: string;
    quantity: number;
    price_cents: number;
    notes?: string;
    modifiers?: Array<{
      name: string;
      price_delta_cents: number;
    }>;
  }>;
}

export default function PublicOrderTracking() {
  const { subdomain, orderId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const token = searchParams.get('token');
  const [orderStatus, setOrderStatus] = useState<OrderStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!token) {
      navigate('/');
      return;
    }
    loadOrderStatus();
    
    // Poll for updates every 5 seconds
    const interval = setInterval(loadOrderStatus, 5000);
    return () => clearInterval(interval);
  }, [orderId, token]);

  const loadOrderStatus = async () => {
    try {
      setIsRefreshing(true);
      
      const { data, error } = await supabase.functions.invoke('get-order-public', {
        body: { order_id: orderId, token }
      });

      if (error) throw error;
      if (!data?.ok) throw new Error(data?.error?.message || 'Order not found');

      setOrderStatus(data.data);
      setError(null);
    } catch (error: any) {
      console.error('Error loading order status:', error);
      setError(error.message || 'Failed to load order status');
      
      if (error.message?.includes('not found')) {
        toast({
          title: "Order Not Found",
          description: "This order link is invalid or has expired.",
          variant: "destructive"
        });
      }
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  const getStatusInfo = (status: string) => {
    switch (status.toUpperCase()) {
      case 'NEW':
      case 'PENDING':
        return {
          label: 'Order Received',
          color: 'bg-warning text-warning-foreground',
          icon: Package,
          description: 'Your order has been received and is being prepared.'
        };
      case 'PREPARING':
        return {
          label: 'Preparing',
          color: 'bg-primary text-primary-foreground',
          icon: Clock,
          description: 'Your order is being prepared in the kitchen.'
        };
      case 'READY':
        return {
          label: 'Ready for Pickup',
          color: 'bg-success text-success-foreground',
          icon: CheckCircle,
          description: 'Your order is ready! Please pick it up at the counter.'
        };
      case 'SERVED':
      case 'COMPLETED':
        return {
          label: 'Completed',
          color: 'bg-muted text-muted-foreground',
          icon: CheckCircle,
          description: 'Your order has been completed. Thank you!'
        };
      default:
        return {
          label: status,
          color: 'bg-muted text-muted-foreground',
          icon: Package,
          description: 'Order status updated.'
        };
    }
  };

  const getElapsedTime = () => {
    if (!orderStatus) return '';
    
    const placedAt = new Date(orderStatus.order.placed_at);
    const now = new Date();
    const diff = Math.floor((now.getTime() - placedAt.getTime()) / 1000 / 60);
    
    if (diff < 1) return 'Just now';
    if (diff === 1) return '1 minute ago';
    return `${diff} minutes ago`;
  };

  const formatCurrency = (cents: number, currency: string = 'usd') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(cents / 100);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading order status...</p>
        </div>
      </div>
    );
  }

  if (error || !orderStatus) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center">
            <h2 className="text-xl font-semibold mb-2">Order Not Found</h2>
            <p className="text-muted-foreground mb-4">
              {error || 'This order could not be found or the link has expired.'}
            </p>
            <div className="space-y-2">
              <Button onClick={loadOrderStatus} variant="outline" className="w-full">
                <RefreshCw className="w-4 h-4 mr-2" />
                Try Again
              </Button>
              <Button onClick={() => navigate('/')} variant="outline" className="w-full">
                <Home className="w-4 h-4 mr-2" />
                Go Home
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const statusInfo = getStatusInfo(orderStatus.order.status);
  const StatusIcon = statusInfo.icon;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border">
        <div className="px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-semibold">{orderStatus.restaurant.name}</h1>
              <p className="text-sm text-muted-foreground">Order Tracking</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadOrderStatus}
              disabled={isRefreshing}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
      </header>

      <div className="p-4 space-y-6">
        {/* Order Status Card */}
        <Card className="card-elevated">
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <StatusIcon className="w-8 h-8 text-primary" />
            </div>
            <CardTitle className="text-xl">Order #{orderStatus.order.code}</CardTitle>
            <div className="flex justify-center">
              <Badge className={statusInfo.color}>
                {statusInfo.label}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-muted-foreground">{statusInfo.description}</p>
            
            {orderStatus.order.table && (
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Package className="w-4 h-4" />
                {orderStatus.order.table.location_name} • Table {orderStatus.order.table.table_number}
              </div>
            )}

            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Clock className="w-4 h-4" />
              Placed {getElapsedTime()}
            </div>

            {orderStatus.order.guests > 1 && (
              <div className="text-sm text-muted-foreground">
                For {orderStatus.order.guests} guests
              </div>
            )}

            {orderStatus.order.status.toUpperCase() === 'READY' && (
              <div className="bg-success/10 border border-success/20 rounded-lg p-4 mt-4">
                <h3 className="font-semibold text-success mb-2">Ready for Pickup!</h3>
                <p className="text-sm text-success">
                  Please head to the counter to collect your order. Thank you for your patience!
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Order Items */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="text-lg">Order Items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {orderStatus.items.map((item, index) => (
              <div key={index} className="flex justify-between items-start p-3 bg-muted/50 rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{item.quantity}x</span>
                    <span className="font-medium">{item.name}</span>
                  </div>
                  {item.modifiers && item.modifiers.length > 0 && (
                    <div className="text-sm text-muted-foreground mt-1">
                      {item.modifiers.map((mod, idx) => (
                        <span key={idx}>
                          + {mod.name}
                          {mod.price_delta_cents > 0 && ` (+${formatCurrency(mod.price_delta_cents, orderStatus.restaurant.currency)})`}
                          {idx < item.modifiers!.length - 1 && ', '}
                        </span>
                      ))}
                    </div>
                  )}
                  {item.notes && (
                    <div className="text-sm text-muted-foreground mt-1">
                      Note: {item.notes}
                    </div>
                  )}
                </div>
                <div className="font-semibold">
                  {formatCurrency(item.price_cents * item.quantity, orderStatus.restaurant.currency)}
                </div>
              </div>
            ))}

            {orderStatus.order.notes && (
              <div className="bg-warning/10 border border-warning/20 rounded-lg p-3">
                <p className="text-sm">
                  <span className="font-medium">Order Notes:</span> {orderStatus.order.notes}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Order Total */}
        <Card className="card-elevated">
          <CardContent className="p-4">
            <div className="flex justify-between items-center">
              <span className="text-lg font-semibold">Total Amount</span>
              <span className="text-xl font-bold">
                {formatCurrency(orderStatus.order.total_cents, orderStatus.restaurant.currency)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Last Updated */}
        <div className="text-center text-sm text-muted-foreground">
          Last updated: {new Date().toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
}