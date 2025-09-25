import { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from '@/components/ui/drawer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Minus, ShoppingCart, Clock, DollarSign, Users, StickyNote, AlertTriangle, Copy } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { showApiError, showNetworkError, invokeWithErrorHandling, ERROR_CONTEXTS } from '@/lib/error-handler';
import { isNetworkError } from '@/lib/error-handler';
import { buildToGoUrl, PUBLIC_PREVIEW_BASE_URL } from '@/lib/urls';

interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price_cents: number;
  image_url?: string;
  is_available: boolean;
  prep_minutes?: number;
}

interface Category {
  id: string;
  name: string;
  sort_order: number;
  items: MenuItem[];
}

interface CartItem extends MenuItem {
  quantity: number;
  notes?: string;
}

interface TableData {
  table: {
    id: string;
    table_number: string;
    location_name: string;
  };
  restaurant: {
    id: string;
    name: string;
    currency: string;
    tax_rate_pct: number;
    service_charge_pct: number;
  };
  menu: {
    categories: Category[];
    modifier_groups: any[];
  };
}

export default function PublicTableOrder() {
  const { subdomain, qrSlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [tableData, setTableData] = useState<TableData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ code: string; message: string; name: string; request_id?: string } | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [guests, setGuests] = useState(1);
  const [orderNotes, setOrderNotes] = useState('');
  const [tip, setTip] = useState(0);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  useEffect(() => {
    loadTableData();
  }, [subdomain, qrSlug]);

  const loadTableData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const { data, error } = await invokeWithErrorHandling(
        supabase,
        'resolve-table-public',
        { body: { subdomain, qr_slug: qrSlug } },
        'qr'
      );

      if (error) {
        console.error('Table resolution error:', error);
        setError({
          code: error.error?.code || 'UNKNOWN',
          message: error.error?.message || 'Unknown error occurred',
          name: error.error?.name || 'Unknown Error',
          request_id: error.request_id
        });
        return;
      }

      setTableData(data as TableData);
    } catch (error: any) {
      console.error('Error loading table data:', error);
      if (isNetworkError(error)) {
        setError({
          code: 'NET.OFFLINE',
          message: 'Network connection issue',
          name: 'Network Error'
        });
      } else {
        setError({
          code: 'EDGE.5XX',
          message: 'Server error occurred',
          name: 'Server Error'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const addToCart = (item: MenuItem) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => 
          i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const updateQuantity = (itemId: string, change: number) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.id === itemId) {
          const newQuantity = Math.max(0, item.quantity + change);
          return newQuantity > 0 ? { ...item, quantity: newQuantity } : null;
        }
        return item;
      }).filter(Boolean) as CartItem[];
    });
  };

  const updateItemNotes = (itemId: string, notes: string) => {
    setCart(prev => prev.map(item => 
      item.id === itemId ? { ...item, notes } : item
    ));
  };

  const getSubtotal = () => {
    return cart.reduce((sum, item) => sum + (item.price_cents * item.quantity), 0);
  };

  const getTaxAmount = () => {
    if (!tableData) return 0;
    return Math.round(getSubtotal() * (tableData.restaurant.tax_rate_pct / 100));
  };

  const getServiceCharge = () => {
    if (!tableData) return 0;
    return Math.round(getSubtotal() * (tableData.restaurant.service_charge_pct / 100));
  };

  const getTipAmount = () => {
    return Math.round(getSubtotal() * (tip / 100));
  };

  const getTotalPrice = () => {
    return getSubtotal() + getTaxAmount() + getServiceCharge() + getTipAmount();
  };

  const handleCheckout = async (paymentMethod: 'CARD' | 'CASH') => {
    if (!tableData || cart.length === 0) return;

    try {
      setIsCheckingOut(true);

      // Create order
      const orderData = {
        restaurant_id: tableData.restaurant.id,
        table_id: tableData.table.id,
        guests,
        notes: orderNotes,
        source: 'QR',
        items: cart.map(item => ({
          item_id: item.id,
          quantity: item.quantity,
          notes: item.notes,
          price_cents: item.price_cents,
          name: item.name
        })),
        subtotal_cents: getSubtotal(),
        tax_cents: getTaxAmount(),
        service_charge_cents: getServiceCharge(),
        tip_cents: getTipAmount(),
        total_cents: getTotalPrice()
      };

      const { data: orderResult, error: orderError } = await invokeWithErrorHandling(
        supabase,
        'create-order',
        { body: orderData },
        'order'
      );

      if (orderError) {
        showApiError(orderError, ERROR_CONTEXTS.order, {
          onRetry: isNetworkError(orderError.error) ? () => handleCheckout(paymentMethod) : undefined
        });
        return;
      }

      const orderId = (orderResult as any).order_id;

      // Create payment
      const paymentData = {
        order_id: orderId,
        method: paymentMethod,
        provider_kind: 'MOCK',
        return_url: `${window.location.origin}/r/${subdomain}/togo/${orderId}?token=${(orderResult as any).public_token}`
      };

      const { data: paymentResult, error: paymentError } = await invokeWithErrorHandling(
        supabase,
        'create-payment',
        { body: paymentData },
        'payment'
      );

      if (paymentError) {
        showApiError(paymentError, ERROR_CONTEXTS.payment, {
          onRetry: isNetworkError(paymentError.error) ? () => handleCheckout(paymentMethod) : undefined
        });
        return;
      }

      if (paymentMethod === 'CARD' && (paymentResult as any).checkout_url) {
        // Open Stripe checkout in new tab - avoid about:blank by setting focus
        const checkoutWindow = window.open((paymentResult as any).checkout_url, '_blank', 'noopener,noreferrer');
        if (checkoutWindow) {
          checkoutWindow.focus();
        }
      }

      // Show success and navigate to tracking
      toast({
        title: "Order Placed!",
        description: `Order #${(orderResult as any).order_code} has been placed successfully.`,
      });

      const toGoUrl = buildToGoUrl(subdomain!, orderId, (orderResult as any).public_token);
      navigate(toGoUrl.replace(window.location.origin, ''));

    } catch (error: any) {
      console.error('Error during checkout:', error);
      if (isNetworkError(error)) {
        showNetworkError({ onRetry: () => handleCheckout(paymentMethod) });
      } else {
        showApiError(null, ERROR_CONTEXTS.order);
      }
    } finally {
      setIsCheckingOut(false);
    }
  };

  const formatCurrency = (cents: number) => {
    const currency = tableData?.restaurant.currency || 'usd';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(cents / 100);
  };

  const copyRequestId = () => {
    if (error?.request_id) {
      navigator.clipboard.writeText(error.request_id);
      toast({
        title: "Copied!",
        description: "Request ID copied to clipboard",
      });
    }
  };

  const startNewDemo = () => {
    navigate('/');
  };

  const openPreviewUrl = () => {
    const previewUrl = `${PUBLIC_PREVIEW_BASE_URL}/r/${subdomain}/table/${qrSlug}`;
    window.location.href = previewUrl;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading menu...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center space-y-4">
            <AlertTriangle className="w-12 h-12 text-orange-500 mx-auto" />
            <div>
              <h2 className="text-xl font-semibold mb-2">{error.name} ({error.code})</h2>
              <p className="text-muted-foreground mb-4">{error.message}</p>
            </div>
            
            {error.request_id && (
              <div className="bg-muted p-3 rounded-lg">
                <p className="text-xs text-muted-foreground mb-1">Request ID:</p>
                <div className="flex items-center gap-2">
                  <code className="text-xs bg-background px-2 py-1 rounded flex-1">
                    {error.request_id}
                  </code>
                  <Button variant="ghost" size="sm" onClick={copyRequestId}>
                    <Copy className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {error.code === 'DEMO.EXPIRED' && (
                <Button onClick={startNewDemo} className="w-full">
                  Start a New Demo
                </Button>
              )}
              
              {error.code === 'DOMAIN.UNVERIFIED' && (
                <Button onClick={openPreviewUrl} className="w-full">
                  Open on Preview
                </Button>
              )}
              
              {error.code === 'QR.TABLE_UNKNOWN' && (
                <div className="text-sm text-muted-foreground">
                  Ask staff for a new QR code
                </div>
              )}
              
              {error.code === 'NET.OFFLINE' && (
                <Button onClick={loadTableData} variant="outline" className="w-full">
                  Try Again
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!tableData) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center">
            <h2 className="text-xl font-semibold mb-2">Table Not Found</h2>
            <p className="text-muted-foreground mb-4">
              This table QR code is not valid or the restaurant is currently closed.
            </p>
            <Button onClick={() => navigate('/')}>
              Go Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-card border-b border-border">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-semibold">{tableData.restaurant.name}</h1>
              <p className="text-sm text-muted-foreground">
                {tableData.table.location_name} • Table {tableData.table.table_number}
              </p>
            </div>
            <Drawer>
              <DrawerTrigger asChild>
                <Button variant="outline" className="relative">
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  Cart
                  {cartItemCount > 0 && (
                    <Badge className="absolute -top-2 -right-2 w-5 h-5 rounded-full p-0 flex items-center justify-center text-xs">
                      {cartItemCount}
                    </Badge>
                  )}
                </Button>
              </DrawerTrigger>
              <DrawerContent>
                <DrawerHeader>
                  <DrawerTitle>Your Order</DrawerTitle>
                </DrawerHeader>
                <div className="px-4 pb-4 space-y-4 max-h-96 overflow-y-auto">
                  {cart.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">Your cart is empty</p>
                  ) : (
                    <>
                      {cart.map((item) => (
                        <div key={item.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                          <div className="flex-1">
                            <h4 className="font-medium">{item.name}</h4>
                            <p className="text-sm text-muted-foreground">
                              {formatCurrency(item.price_cents)} each
                            </p>
                            {item.notes && (
                              <p className="text-xs text-muted-foreground mt-1">Note: {item.notes}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => updateQuantity(item.id, -1)}
                            >
                              <Minus className="w-3 h-3" />
                            </Button>
                            <span className="w-8 text-center">{item.quantity}</span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => updateQuantity(item.id, 1)}
                            >
                              <Plus className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                      
                      {/* Guest Count */}
                      <div className="space-y-2">
                        <label className="text-sm font-medium flex items-center gap-2">
                          <Users className="w-4 h-4" />
                          Number of Guests
                        </label>
                        <Input
                          type="number"
                          min="1"
                          value={guests}
                          onChange={(e) => setGuests(Math.max(1, parseInt(e.target.value) || 1))}
                        />
                      </div>

                      {/* Order Notes */}
                      <div className="space-y-2">
                        <label className="text-sm font-medium flex items-center gap-2">
                          <StickyNote className="w-4 h-4" />
                          Order Notes (Optional)
                        </label>
                        <Textarea
                          placeholder="Any special requests or dietary restrictions..."
                          value={orderNotes}
                          onChange={(e) => setOrderNotes(e.target.value)}
                        />
                      </div>

                      {/* Tip Selection */}
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Tip</label>
                        <div className="grid grid-cols-4 gap-2">
                          {[0, 10, 15, 20].map((tipPercent) => (
                            <Button
                              key={tipPercent}
                              variant={tip === tipPercent ? "default" : "outline"}
                              size="sm"
                              onClick={() => setTip(tipPercent)}
                            >
                              {tipPercent}%
                            </Button>
                          ))}
                        </div>
                      </div>

                      {/* Order Summary */}
                      <div className="space-y-2 pt-4 border-t">
                        <div className="flex justify-between text-sm">
                          <span>Subtotal</span>
                          <span>{formatCurrency(getSubtotal())}</span>
                        </div>
                        {getTaxAmount() > 0 && (
                          <div className="flex justify-between text-sm">
                            <span>Tax ({tableData.restaurant.tax_rate_pct}%)</span>
                            <span>{formatCurrency(getTaxAmount())}</span>
                          </div>
                        )}
                        {getServiceCharge() > 0 && (
                          <div className="flex justify-between text-sm">
                            <span>Service Charge ({tableData.restaurant.service_charge_pct}%)</span>
                            <span>{formatCurrency(getServiceCharge())}</span>
                          </div>
                        )}
                        {getTipAmount() > 0 && (
                          <div className="flex justify-between text-sm">
                            <span>Tip ({tip}%)</span>
                            <span>{formatCurrency(getTipAmount())}</span>
                          </div>
                        )}
                        <div className="flex justify-between font-semibold text-lg pt-2 border-t">
                          <span>Total</span>
                          <span>{formatCurrency(getTotalPrice())}</span>
                        </div>
                      </div>

                      {/* Checkout Buttons */}
                      <div className="grid grid-cols-2 gap-2 pt-4">
                        <Button
                          variant="outline"
                          onClick={() => handleCheckout('CASH')}
                          disabled={isCheckingOut}
                        >
                          <DollarSign className="w-4 h-4 mr-2" />
                          Pay Cash
                        </Button>
                        <Button
                          onClick={() => handleCheckout('CARD')}
                          disabled={isCheckingOut}
                        >
                          Pay by Card
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </DrawerContent>
            </Drawer>
          </div>
        </div>
      </header>

      {/* Menu Content */}
      <div className="p-4">
        <Tabs defaultValue={tableData.menu.categories[0]?.id} className="space-y-4">
          <TabsList className="grid w-full grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1">
            {tableData.menu.categories.map((category) => (
              <TabsTrigger key={category.id} value={category.id} className="text-xs">
                {category.name}
              </TabsTrigger>
            ))}
          </TabsList>

          {tableData.menu.categories.map((category) => (
            <TabsContent key={category.id} value={category.id} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {category.items.map((item) => (
                  <Card key={item.id} className={`${!item.is_available ? 'opacity-50' : ''}`}>
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <CardTitle className="text-base">{item.name}</CardTitle>
                          {item.description && (
                            <p className="text-sm text-muted-foreground mt-1">{item.description}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">{formatCurrency(item.price_cents)}</p>
                          {item.prep_minutes && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Clock className="w-3 h-3" />
                              {item.prep_minutes}m
                            </div>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex items-center justify-between">
                        <Badge variant={item.is_available ? "default" : "secondary"}>
                          {item.is_available ? 'Available' : 'Sold Out'}
                        </Badge>
                        {item.is_available && (
                          <Button
                            size="sm"
                            onClick={() => addToCart(item)}
                          >
                            <Plus className="w-4 h-4 mr-1" />
                            Add
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {category.items.length === 0 && (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">No items available in this category.</p>
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>

        {tableData.menu.categories.length === 0 && (
          <div className="text-center py-16">
            <h3 className="text-lg font-semibold mb-2">Menu Unavailable</h3>
            <p className="text-muted-foreground">This restaurant's menu is currently not available.</p>
          </div>
        )}
      </div>
    </div>
  );
}