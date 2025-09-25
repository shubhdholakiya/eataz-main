import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Textarea } from '../../../components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../../../components/ui/dialog';
import { useBackgroundSync } from '../hooks/useBackgroundSync';
import { 
  ShoppingCart, 
  Plus, 
  Minus, 
  Clock, 
  Star, 
  CheckCircle2,
  TestTube2,
  MapPin,
  Phone,
  Mail,
  ChefHat,
  DollarSign,
  CreditCard,
  Banknote
} from 'lucide-react';

interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  image?: string;
  is_available: boolean;
  preparation_time: number;
  rating: number;
}

interface CartItem {
  item: MenuItem;
  quantity: number;
  notes?: string;
}

const CustomerMenuPage = () => {
  const { placeOrderToSupabase, syncMenuFromSupabase } = useBackgroundSync();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showCart, setShowCart] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [customerInfo, setCustomerInfo] = useState({
    name: '',
    phone: '',
    notes: ''
  });
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);

  // Load menu items from localStorage or use fallback demo items
  useEffect(() => {
    const loadMenuItems = () => {
      try {
        const storedMenuItems = localStorage.getItem('eataz:demo_menu_items');
        if (storedMenuItems) {
          const parsedMenuItems = JSON.parse(storedMenuItems);
          setMenuItems(parsedMenuItems);
          console.log('🍽️ Customer Menu: Loaded menu items from localStorage:', parsedMenuItems.length);
        } else {
          // Fallback demo menu items if not in localStorage
          const fallbackMenuItems = [
            {
              id: 'item_1',
              name: 'Margherita Pizza',
              description: 'Classic tomato and mozzarella',
              price: 12.99,
              category: 'Main Courses',
              is_available: true,
              preparation_time: 15,
              rating: 4.5
            },
            {
              id: 'item_2',
              name: 'Caesar Salad',
              description: 'Fresh romaine with parmesan',
              price: 8.99,
              category: 'Appetizers',
              is_available: true,
              preparation_time: 10,
              rating: 4.3
            },
            {
              id: 'item_3',
              name: 'Chocolate Cake',
              description: 'Rich chocolate dessert',
              price: 6.99,
              category: 'Desserts',
              is_available: true,
              preparation_time: 5,
              rating: 4.7
            },
            {
              id: 'item_4',
              name: 'Fresh Orange Juice',
              description: 'Freshly squeezed orange juice',
              price: 3.99,
              category: 'Beverages',
              is_available: true,
              preparation_time: 2,
              rating: 4.2
            },
            {
              id: 'item_5',
              name: 'Chicken Burger',
              description: 'Grilled chicken with lettuce and tomato',
              price: 11.99,
              category: 'Main Courses',
              is_available: true,
              preparation_time: 12,
              rating: 4.4
            },
            {
              id: 'item_6',
              name: 'French Fries',
              description: 'Crispy golden fries',
              price: 4.99,
              category: 'Appetizers',
              is_available: true,
              preparation_time: 8,
              rating: 4.1
            }
          ];
          setMenuItems(fallbackMenuItems);
          console.log('🍽️ Customer Menu: Using fallback menu items:', fallbackMenuItems.length);
        }
      } catch (error) {
        console.error('Error loading menu items:', error);
      }
    };

    loadMenuItems();

    // Also try to sync from Supabase if no items found
    if (menuItems.length === 0) {
      console.log('🍽️ Customer Menu: No items found, triggering Supabase sync...');
      syncMenuFromSupabase();
    }

    // Listen for menu updates
    const handleMenuUpdate = (event: any) => {
      setMenuItems(event.detail.menuItems);
    };

    window.addEventListener('demoMenuUpdated', handleMenuUpdate);
    return () => window.removeEventListener('demoMenuUpdated', handleMenuUpdate);
  }, [syncMenuFromSupabase]);

  // Get restaurant info from URL params
  const [restaurantInfo, setRestaurantInfo] = useState({
    name: 'Demo Restaurant',
    slug: 'demo',
    tableNumber: '1',
    location: 'Demo Location'
  });

  useEffect(() => {
    // Extract info from URL
    const urlParams = new URLSearchParams(window.location.search);
    const pathParts = window.location.pathname.split('/');
    
    if (pathParts.length >= 4) {
      const slug = pathParts[2];
      const tableId = pathParts[4];
      
      setRestaurantInfo(prev => ({
        ...prev,
        slug,
        tableNumber: tableId || '1'
      }));
    }
  }, []);


  const categories = ['all', ...Array.from(new Set(menuItems.map(item => item.category)))];

  const filteredItems = selectedCategory === 'all' 
    ? menuItems 
    : menuItems.filter(item => item.category === selectedCategory);

  // Debug: Log menu items
  useEffect(() => {
    console.log('🍽️ Customer Menu: Current menu items:', menuItems.length, menuItems);
    console.log('🍽️ Customer Menu: Filtered items:', filteredItems.length, filteredItems);
  }, [menuItems, filteredItems]);

  const addToCart = (item: MenuItem) => {
    const existingItem = cart.find(cartItem => cartItem.item.id === item.id);
    
    if (existingItem) {
      setCart(cart.map(cartItem => 
        cartItem.item.id === item.id 
          ? { ...cartItem, quantity: cartItem.quantity + 1 }
          : cartItem
      ));
    } else {
      setCart([...cart, { item, quantity: 1 }]);
    }
  };

  const removeFromCart = (itemId: string) => {
    setCart(cart.filter(cartItem => cartItem.item.id !== itemId));
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(itemId);
    } else {
      setCart(cart.map(cartItem => 
        cartItem.item.id === itemId 
          ? { ...cartItem, quantity }
          : cartItem
      ));
    }
  };

  const getTotalPrice = () => {
    return cart.reduce((total, cartItem) => total + (cartItem.item.price * cartItem.quantity), 0);
  };

  const handlePlaceOrder = async () => {
    if (cart.length === 0 || isPlacingOrder) return;

    setIsPlacingOrder(true);

    try {
      // Create order data
      const orderData = {
        table_number: restaurantInfo.tableNumber,
        customer_name: customerInfo.name || 'Anonymous',
        customer_phone: customerInfo.phone || '',
        items: cart.map(cartItem => ({
          item_id: cartItem.item.id,
          item_name: cartItem.item.name,
          quantity: cartItem.quantity,
          price: cartItem.item.price,
          notes: cartItem.notes || ''
        })),
        total_amount: getTotalPrice(),
        payment_method: 'cash' as const,
        notes: customerInfo.notes || ''
      };

      // Place order using background sync to Supabase
      console.log('🍕 Placing order:', orderData);
      await placeOrderToSupabase(orderData);
      console.log('✅ Order placed successfully to Supabase');

      // Also try to notify the main dashboard via network request
      try {
        const dashboardUrl = `http://100.64.55.78:8081/r/${restaurantInfo.slug}/dashboard?mode=demo`;
        console.log('📡 Notifying dashboard at:', dashboardUrl);
        
        // Send a simple notification to the dashboard
        fetch(dashboardUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            type: 'new_order',
            order: newOrder,
            timestamp: Date.now()
          })
        }).catch(error => {
          console.log('📡 Dashboard notification failed (expected):', error.message);
        });
      } catch (error) {
        console.log('📡 Dashboard notification error (expected):', error);
      }

      // Simulate order placement delay for UX
      await new Promise(resolve => setTimeout(resolve, 1500));

      setOrderPlaced(true);
      setCart([]);
      setShowCheckout(false);
      setShowCart(false);
    } catch (error) {
      console.error('Error placing order:', error);
    } finally {
      setIsPlacingOrder(false);
    }
  };

  if (orderPlaced) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="p-8">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Order Placed Successfully!</h2>
            <p className="text-muted-foreground mb-4">
              Your order has been sent to the kitchen. You'll receive updates on your order status.
            </p>
            <div className="bg-muted p-4 rounded-lg mb-4">
              <p className="text-sm text-muted-foreground">
                <strong>Table:</strong> {restaurantInfo.tableNumber}<br />
                <strong>Restaurant:</strong> {restaurantInfo.name}<br />
                <strong>Payment:</strong> Cash (pay at counter)
              </p>
            </div>
            <Button onClick={() => setOrderPlaced(false)} className="w-full">
              Place Another Order
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Mobile-Optimized Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-bold text-black">{restaurantInfo.name}</h1>
              <p className="text-sm text-gray-600">Table {restaurantInfo.tableNumber} • {restaurantInfo.location}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge className="bg-gray-100 text-gray-700 border-gray-200 text-xs">
                <TestTube2 className="w-3 h-3 mr-1" />
                Demo
              </Badge>
              <Button 
                onClick={() => setShowCart(true)}
                className="relative bg-white border border-gray-300 hover:bg-gray-50 text-gray-700"
                size="sm"
              >
                <ShoppingCart className="w-4 h-4 mr-1" />
                <span className="hidden sm:inline">Cart</span>
                {cart.length > 0 && (
                  <Badge className="absolute -top-2 -right-2 bg-red-500 text-white text-xs min-w-[18px] h-[18px] flex items-center justify-center">
                    {cart.reduce((sum, item) => sum + item.quantity, 0)}
                  </Badge>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {/* Mobile-Optimized Category Filter */}
        <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
          {categories.map(category => (
            <Button
              key={category}
              variant={selectedCategory === category ? "default" : "outline"}
              onClick={() => setSelectedCategory(category)}
              className="whitespace-nowrap text-sm px-3 py-1 h-8"
              size="sm"
            >
              {category === 'all' ? 'All' : category}
            </Button>
          ))}
        </div>

        {/* Mobile-Optimized Menu Items */}
        <div className="grid grid-cols-1 gap-3">
          {filteredItems.map(item => (
            <Card key={item.id} className={`${!item.is_available ? 'opacity-60' : ''} border border-gray-200`}>
              <CardContent className="p-3">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1 pr-2">
                    <h3 className="font-semibold text-black text-sm">{item.name}</h3>
                    <p className="text-xs text-gray-600 mb-2 line-clamp-2">{item.description}</p>
                    <div className="flex items-center gap-3 text-xs text-gray-500">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {item.preparation_time}m
                      </div>
                      <div className="flex items-center gap-1">
                        <Star className="w-3 h-3 fill-current text-yellow-400" />
                        {item.rating}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-black">${item.price.toFixed(2)}</div>
                    {!item.is_available && (
                      <Badge className="text-xs bg-gray-100 text-gray-600">Unavailable</Badge>
                    )}
                  </div>
                </div>
                
                {item.is_available && (
                  <Button 
                    onClick={() => addToCart(item)}
                    className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                    size="sm"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Add to Cart
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Cart Dialog */}
        <Dialog open={showCart} onOpenChange={setShowCart}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Your Order</DialogTitle>
              <DialogDescription>
                Review your items before placing the order
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              {cart.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">Your cart is empty</p>
              ) : (
                <>
                  {cart.map(cartItem => (
                    <div key={cartItem.item.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex-1">
                        <h4 className="font-medium">{cartItem.item.name}</h4>
                        <p className="text-sm text-muted-foreground">${cartItem.item.price.toFixed(2)} each</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => updateQuantity(cartItem.item.id, cartItem.quantity - 1)}
                        >
                          <Minus className="w-3 h-3" />
                        </Button>
                        <span className="w-8 text-center">{cartItem.quantity}</span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => updateQuantity(cartItem.item.id, cartItem.quantity + 1)}
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  
                  <div className="border-t pt-4">
                    <div className="flex justify-between items-center text-lg font-bold">
                      <span>Total:</span>
                      <span>${getTotalPrice().toFixed(2)}</span>
                    </div>
                  </div>
                  
                  <Button 
                    onClick={() => {
                      setShowCart(false);
                      setShowCheckout(true);
                    }}
                    className="w-full"
                  >
                    Proceed to Checkout
                  </Button>
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Checkout Dialog */}
        <Dialog open={showCheckout} onOpenChange={setShowCheckout}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Checkout</DialogTitle>
              <DialogDescription>
                Complete your order details
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="name">Name (Optional)</Label>
                <Input
                  id="name"
                  placeholder="Your name"
                  value={customerInfo.name}
                  onChange={(e) => setCustomerInfo(prev => ({ ...prev, name: e.target.value }))}
                />
              </div>
              
              <div>
                <Label htmlFor="phone">Phone (Optional)</Label>
                <Input
                  id="phone"
                  placeholder="Your phone number"
                  value={customerInfo.phone}
                  onChange={(e) => setCustomerInfo(prev => ({ ...prev, phone: e.target.value }))}
                />
              </div>
              
              <div>
                <Label htmlFor="notes">Special Instructions</Label>
                <Textarea
                  id="notes"
                  placeholder="Any special requests or notes..."
                  value={customerInfo.notes}
                  onChange={(e) => setCustomerInfo(prev => ({ ...prev, notes: e.target.value }))}
                />
              </div>
              
              <div className="bg-muted p-4 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Banknote className="w-4 h-4 text-green-600" />
                  <span className="font-medium">Payment Method: Cash</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Pay at the counter when your order is ready
                </p>
              </div>
              
              <div className="flex justify-between items-center text-lg font-bold">
                <span>Total:</span>
                <span>${getTotalPrice().toFixed(2)}</span>
              </div>
              
              <Button 
                onClick={handlePlaceOrder}
                disabled={isPlacingOrder || cart.length === 0}
                className="w-full"
              >
                {isPlacingOrder ? (
                  <>
                    <Clock className="w-4 h-4 mr-2 animate-spin" />
                    Placing Order...
                  </>
                ) : (
                  'Place Order'
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default CustomerMenuPage;
