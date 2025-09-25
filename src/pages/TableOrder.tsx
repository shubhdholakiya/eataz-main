import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { 
  Minus,
  Plus,
  ShoppingCart,
  CreditCard,
  DollarSign,
  ArrowLeft,
  Clock,
  CheckCircle,
  Loader2,
  MapPin,
  Users
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface MenuItem {
  id: string;
  name: string;
  description: string;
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
  };
}

const TableOrder = () => {
  const { tableId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [tableData, setTableData] = useState<TableData | null>(null);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [guests, setGuests] = useState(1);
  const [orderNotes, setOrderNotes] = useState('');
  const [tipPercent, setTipPercent] = useState(0);
  const [customTip, setCustomTip] = useState('');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);

  useEffect(() => {
    if (tableId) {
      loadTableData();
    }
  }, [tableId]);

  const loadTableData = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('resolve-table-public', {
        body: { qr_slug: tableId }
      });

      if (error) throw error;

      if (data?.ok) {
        setTableData(data.data);
      } else {
        throw new Error(data?.error?.message || 'Failed to load table data');
      }
    } catch (error: any) {
      console.error('Error loading table data:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to load menu. Please try again.',
        variant: 'destructive',
      });
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const addToCart = (item: MenuItem) => {
    const existingItem = cart.find(cartItem => cartItem.id === item.id);
    
    if (existingItem) {
      setCart(cart.map(cartItem => 
        cartItem.id === item.id 
          ? { ...cartItem, quantity: cartItem.quantity + 1 }
          : cartItem
      ));
    } else {
      setCart([...cart, { ...item, quantity: 1 }]);
    }
    
    toast({
      title: 'Added to cart',
      description: `${item.name} has been added to your order.`,
    });
  };

  const updateQuantity = (itemId: string, change: number) => {
    setCart(cart.map(item => {
      if (item.id === itemId) {
        const newQuantity = item.quantity + change;
        return newQuantity > 0 ? { ...item, quantity: newQuantity } : item;
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const updateItemNotes = (itemId: string, notes: string) => {
    setCart(cart.map(item => 
      item.id === itemId ? { ...item, notes } : item
    ));
  };

  const getSubtotal = () => {
    return cart.reduce((total, item) => total + (item.price_cents * item.quantity), 0);
  };

  const getTaxAmount = () => {
    return Math.round(getSubtotal() * (tableData?.restaurant.tax_rate_pct || 0) / 100);
  };

  const getServiceCharge = () => {
    return Math.round(getSubtotal() * (tableData?.restaurant.service_charge_pct || 0) / 100);
  };

  const getTipAmount = () => {
    if (customTip && !isNaN(Number(customTip))) {
      return Math.round(Number(customTip) * 100); // Convert to cents
    }
    return Math.round(getSubtotal() * tipPercent / 100);
  };

  const getTotalPrice = () => {
    return getSubtotal() + getTaxAmount() + getServiceCharge() + getTipAmount();
  };

  const handleCheckout = async (paymentMethod: 'CARD' | 'CASH') => {
    if (cart.length === 0) {
      toast({
        title: 'Empty Cart',
        description: 'Please add items to your cart before checking out.',
        variant: 'destructive',
      });
      return;
    }

    setIsCheckingOut(true);

    try {
      // Create order
      const orderItems = cart.map(item => ({
        item_id: item.id,
        quantity: item.quantity,
        notes: item.notes,
      }));

      const { data: orderData, error: orderError } = await supabase.functions.invoke('create-order', {
        body: {
          restaurant_id: tableData!.restaurant.id,
          table_id: tableData!.table.id,
          source: 'QR',
          guests,
          items: orderItems,
          notes: orderNotes,
          tip_cents: getTipAmount(),
        }
      });

      if (orderError) throw orderError;

      if (!orderData?.ok) {
        throw new Error(orderData?.error?.message || 'Failed to create order');
      }

      const order = orderData.data.order;

      // Create payment
      const { data: paymentData, error: paymentError } = await supabase.functions.invoke('create-payment', {
        body: {
          order_id: order.id,
          method: paymentMethod,
          provider_kind: paymentMethod === 'CASH' ? 'CASH' : 'MOCK',
          return_url: window.location.origin + `/togo/${order.id}?token=${order.public_token}`
        }
      });

      if (paymentError) throw paymentError;

      if (!paymentData?.ok) {
        throw new Error(paymentData?.error?.message || 'Failed to process payment');
      }

      const payment = paymentData.data;

      if (paymentMethod === 'CASH' || payment.payment?.status === 'PAID') {
        // Cash payment or mock payment completed
        setOrderPlaced(true);
        setCart([]);
        
        toast({
          title: 'Order Placed!',
          description: `Your order ${order.code} has been sent to the kitchen.`,
        });

        // Navigate to order tracking
        setTimeout(() => {
          navigate(`/togo/${order.id}?token=${order.public_token}`);
        }, 2000);
      } else if (payment.checkout_url) {
        // Redirect to payment provider
        window.open(payment.checkout_url, '_blank');
        // Navigate to order tracking
        navigate(`/togo/${order.id}?token=${order.public_token}`);
      }

    } catch (error: any) {
      console.error('Checkout error:', error);
      toast({
        title: 'Order Failed',
        description: error.message || 'There was an issue placing your order. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsCheckingOut(false);
    }
  };

  const formatCurrency = (cents: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: tableData?.restaurant.currency?.toUpperCase() || 'USD',
    }).format(cents / 100);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span>Loading menu...</span>
        </div>
      </div>
    );
  }

  if (!tableData) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="pt-6">
            <h2 className="text-xl font-bold mb-2">Table Not Found</h2>
            <p className="text-muted-foreground mb-4">
              The QR code you scanned is invalid or the table is not available.
            </p>
            <Button onClick={() => navigate('/')}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (orderPlaced) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="card-elevated max-w-md w-full text-center animate-bounce-in">
          <CardContent className="pt-6">
            <CheckCircle className="w-16 h-16 text-success mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">Order Placed!</h2>
            <p className="text-muted-foreground mb-4">
              Your order has been sent to the kitchen. You'll be redirected to track your order status.
            </p>
            <div className="animate-pulse">
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Clock className="w-4 h-4" />
                Redirecting...
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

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
                <h1 className="font-bold text-lg">{tableData.restaurant.name}</h1>
                <p className="text-sm text-muted-foreground flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  Table {tableData.table.table_number} • {tableData.table.location_name}
                </p>
              </div>
            </div>
            <Badge className="bg-success/10 text-success border-success/20">
              <div className="w-2 h-2 bg-success rounded-full mr-2" />
              Open
            </Badge>
          </div>
        </div>
      </header>

      <div className="p-4 pb-32">
        {/* Guest Count */}
        <Card className="card-elevated mb-6">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-medium">
                <Users className="w-5 h-5" />
                Number of Guests
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setGuests(Math.max(1, guests - 1))}
                >
                  <Minus className="w-4 h-4" />
                </Button>
                <span className="font-semibold min-w-[2ch] text-center">{guests}</span>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setGuests(guests + 1)}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Menu Categories */}
        {tableData.menu.categories.map((category) => (
          <div key={category.id} className="mb-8">
            <h2 className="text-xl font-bold mb-4">{category.name}</h2>
            
            <div className="space-y-3">
              {category.items.map((item) => (
                <Card 
                  key={item.id} 
                  className={`card-elevated transition-all duration-200 ${
                    !item.is_available ? 'opacity-60' : 'hover:shadow-md'
                  }`}
                >
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start">
                      <div className="flex-1 pr-4">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">{item.name}</h3>
                          {!item.is_available && (
                            <Badge variant="destructive" className="text-xs">
                              Unavailable
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">
                          {item.description}
                        </p>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-primary">
                            {formatCurrency(item.price_cents)}
                          </p>
                          {item.prep_minutes && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {item.prep_minutes}min
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        {cart.find(cartItem => cartItem.id === item.id) ? (
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => updateQuantity(item.id, -1)}
                            >
                              <Minus className="w-4 h-4" />
                            </Button>
                            <span className="font-semibold min-w-[2ch] text-center">
                              {cart.find(cartItem => cartItem.id === item.id)?.quantity || 0}
                            </span>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => updateQuantity(item.id, 1)}
                            >
                              <Plus className="w-4 h-4" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => addToCart(item)}
                            disabled={!item.is_available}
                            className="min-w-[80px]"
                          >
                            <Plus className="w-4 h-4 mr-1" />
                            Add
                          </Button>
                        )}
                      </div>
                    </div>
                    
                    {/* Item Notes */}
                    {cart.find(cartItem => cartItem.id === item.id) && (
                      <div className="mt-3 pt-3 border-t">
                        <Textarea
                          placeholder="Special requests or notes..."
                          value={cart.find(cartItem => cartItem.id === item.id)?.notes || ''}
                          onChange={(e) => updateItemNotes(item.id, e.target.value)}
                          className="min-h-[60px]"
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ))}

        {/* Order Notes */}
        {cart.length > 0 && (
          <Card className="card-elevated mb-6">
            <CardContent className="p-4">
              <h3 className="font-semibold mb-2">Order Notes</h3>
              <Textarea
                placeholder="Any special requests for your order..."
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                className="min-h-[80px]"
              />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Cart Footer */}
      {cart.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border p-4 space-y-4">
          {/* Tip Selection */}
          <div className="space-y-2">
            <h3 className="font-semibold text-sm">Add Tip</h3>
            <div className="grid grid-cols-4 gap-2">
              {[0, 10, 15, 20].map((percent) => (
                <Button
                  key={percent}
                  variant={tipPercent === percent ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setTipPercent(percent);
                    setCustomTip('');
                  }}
                >
                  {percent}%
                </Button>
              ))}
            </div>
            <Input
              placeholder="Custom tip amount"
              value={customTip}
              onChange={(e) => {
                setCustomTip(e.target.value);
                setTipPercent(0);
              }}
              type="number"
              min="0"
              step="0.01"
            />
          </div>

          {/* Total Breakdown */}
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Subtotal ({cart.reduce((total, item) => total + item.quantity, 0)} items)</span>
              <span>{formatCurrency(getSubtotal())}</span>
            </div>
            
            {getTaxAmount() > 0 && (
              <div className="flex justify-between">
                <span>Tax ({tableData.restaurant.tax_rate_pct}%)</span>
                <span>{formatCurrency(getTaxAmount())}</span>
              </div>
            )}
            
            {getServiceCharge() > 0 && (
              <div className="flex justify-between">
                <span>Service Charge ({tableData.restaurant.service_charge_pct}%)</span>
                <span>{formatCurrency(getServiceCharge())}</span>
              </div>
            )}
            
            {getTipAmount() > 0 && (
              <div className="flex justify-between">
                <span>Tip</span>
                <span>{formatCurrency(getTipAmount())}</span>
              </div>
            )}
            
            <div className="flex justify-between font-bold text-lg pt-2 border-t">
              <span>Total</span>
              <span>{formatCurrency(getTotalPrice())}</span>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="default"
              onClick={() => handleCheckout('CARD')}
              disabled={isCheckingOut}
              className="flex-1"
            >
              {isCheckingOut ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <CreditCard className="w-4 h-4 mr-2" />
              )}
              Pay by Card
            </Button>
            
            <Button
              variant="outline"
              onClick={() => handleCheckout('CASH')}
              disabled={isCheckingOut}
              className="flex-1"
            >
              <DollarSign className="w-4 h-4 mr-2" />
              Pay Cash
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default TableOrder;