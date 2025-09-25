import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRealtimeDemo } from "../hooks/useRealtimeDemo";
import { useDemoV2 } from "../hooks/useDemoV2";
import { recentNewOrders, formatCents } from "@/lib/kpis/demoKpis";
import { LayoutDashboard, ShoppingBag, ChefHat, CreditCard, Menu, Users, QrCode, MapPin, TrendingUp, Clock, DollarSign, Plus } from "lucide-react";

const OriginalDashboard = () => {
  const { orders: hookOrders = [], todayOrdersCount, revenueCents, kitchenQueue } = useDemoV2();
  // Safe hook usage with fallback
  let orders: any[] = [];
  let placeOrder: any = () => {};
  let getStats: any = () => ({ totalOrders: 0, totalRevenue: '0.00', activeOrders: 0 });
  let isConnected = true;

  try {
    const realtimeDemo = useRealtimeDemo();
    orders = realtimeDemo.orders || [];
    placeOrder = realtimeDemo.placeOrder || (() => {});
    getStats = realtimeDemo.getStats || (() => ({ totalOrders: 0, totalRevenue: '0.00', activeOrders: 0 }));
    isConnected = realtimeDemo.isConnected !== false;
  } catch (error) {
    console.error('useRealtimeDemo hook failed, using localStorage fallback:', error);
    // Fallback to localStorage
    try {
      const storedOrders = localStorage.getItem('eataz:demo_orders');
      if (storedOrders) {
        orders = JSON.parse(storedOrders);
      }
    } catch (e) {
      console.error('Failed to load orders from localStorage:', e);
    }
  }

  if (Array.isArray(hookOrders)) {
    orders = hookOrders;
  }

  const [restaurantName, setRestaurantName] = useState<string>('Demo Restaurant');
  const [activeSubdomain, setActiveSubdomain] = useState<string>('demo');

  // Debug: Log orders when they change
  useEffect(() => {
    console.log('📊 Dashboard: Orders updated:', orders.length, orders);
  }, [orders]);

  const formatRelativeTime = (iso?: string) => {
    if (!iso) return 'Just now';
    const ts = new Date(iso).getTime();
    if (!Number.isFinite(ts)) return 'Just now';
    const diffMs = Date.now() - ts;
    if (diffMs < 60_000) return 'Just now';
    const minutes = Math.floor(diffMs / 60_000);
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;
    const days = Math.floor(hours / 24);
    return `${days} day${days === 1 ? '' : 's'} ago`;
  };

  };


  // Test function to place a test order
  const handleTestOrder = () => {
    const testOrder = {
      table_number: 'Test Table',
      customer_name: 'Test Customer',
      customer_phone: '123-456-7890',
      items: [{
        item_id: 'item_1',
        item_name: 'Test Pizza',
        quantity: 1,
        price: 15.99,
        notes: 'Test order from dashboard'
      }],
      total_amount: 15.99,
      payment_method: 'cash' as const,
      notes: 'Test order'
    };
    
    console.log('🧪 Dashboard: Placing test order:', testOrder);
    placeOrder(testOrder);
  };

  // Force refresh for cross-device sync
  const handleForceRefresh = () => {
    console.log('🔄 Dashboard: Force refresh triggered');
    window.location.reload();
  };

  useEffect(() => {
    // Get demo info from localStorage
    const slug = localStorage.getItem('eataz:demo_slug_v2');
    const name = localStorage.getItem('eataz:demo_restaurant_name_v2');
    
    if (slug) setActiveSubdomain(slug);
    if (name) setRestaurantName(name);
  }, []);

  // Defensive navigation function
  const handleNavigate = (path: string) => {
    try {
      window.location.href = `/r/${activeSubdomain}${path}?mode=demo`;
    } catch (error) {
      console.error('Navigation error:', error);
    }
  };

  const quickActions = [{
    title: "Orders",
    description: "View and manage all orders",
    icon: ShoppingBag,
    path: "/orders",
    color: "bg-primary/10 text-primary"
  }, {
    title: "Kitchen",
    description: "Live kitchen order queue",
    icon: ChefHat,
    path: "/kitchen",
    color: "bg-secondary/10 text-secondary"
  }, {
    title: "Menu",
    description: "Manage your menu items",
    icon: Menu,
    path: "/menu",
    color: "bg-accent/10 text-accent-foreground"
  }, {
    title: "QR Codes",
    description: "Generate table QR codes",
    icon: QrCode,
    path: "/qr-codes",
    color: "bg-warning/10 text-warning-foreground"
  }, {
    title: "Payments",
    description: "View payment history",
    icon: CreditCard,
    path: "/payments",
    color: "bg-success/10 text-success"
  }, {
    title: "Staff",
    description: "Manage team members",
    icon: Users,
    path: "/staff",
    color: "bg-muted text-muted-foreground"
  }];

  // Convert orders using shared NEW selector so dashboard matches kitchen queue
  const recentOrders = useMemo(() => {
    const selected = recentNewOrders(orders, 5).map((order) => {
      const itemCount = Array.isArray(order.items) ? order.items.length : 0;
      const primaryItem = Array.isArray(order.items) && order.items[0]?.item_name
        ? order.items[0].item_name
        : 'Items';
      const totalCents = typeof order.total_cents === 'number' ? order.total_cents : formatCents(order);
      const tableLabel = order.table_number ? `Table ${order.table_number}` : 'Counter';
      const orderCode = order.order_code || order.id || '';
      return {
        id: `#${orderCode.toString().slice(-4).padStart(4, '0')}`,
        table: tableLabel,
        items: `${itemCount}x ${primaryItem}`,
        total: formatCents(totalCents),
        status: 'new',
        time: formatRelativeTime(order.placed_at || order.created_at || order.updated_at),
      };
    });
    return selected;
  }, [orders]);

  useEffect(() => {
    if (import.meta.env?.DEV) {
      console.debug('[dashboard] recentNewOrders count=', recentOrders.length);
    }
  }, [recentOrders.length]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'preparing':
        return 'bg-warning text-warning-foreground';
      case 'ready':
        return 'bg-success text-success-foreground';
      case 'served':
        return 'bg-muted text-muted-foreground';
      case 'new':
        return 'bg-primary text-primary-foreground';
      default:
        return 'bg-primary text-primary-foreground';
    }
  };

  const handlePlaceTestOrder = async () => {
    const testOrder = {
      table_number: '1',
      customer_name: 'Test Customer',
      customer_phone: '',
      items: [
        {
          item_id: 'item_1',
          item_name: 'Margherita Pizza',
          quantity: 1,
          price: 18.99,
          notes: 'Test order from dashboard'
        }
      ],
      total_amount: 18.99,
      payment_method: 'cash' as const,
      notes: 'Test order placed from dashboard'
    };

    placeOrder(testOrder);
  };


  const dashboardStats = [
    {
      title: "Today's Orders",
      value: todayOrdersCount.toString(),
      change: "+12%",
      icon: ShoppingBag,
      color: "text-primary",
    },
    {
      title: "Revenue",
      value: formatCents(revenueCents),
      change: "+8%",
      icon: DollarSign,
      color: "text-success",
    },
    {
      title: "Active Tables",
      value: "8/12",
      change: "67%",
      icon: MapPin,
      color: "text-warning",
    },
    {
      title: "Kitchen Queue",
      value: kitchenQueue.toString(),
      change: "Normal",
      icon: ChefHat,
      color: "text-secondary",
    },
  ];

  const quickActions = [{
    title: "Orders",
    description: "View and manage all orders",
    icon: ShoppingBag,
    path: "/orders",
    color: "bg-primary/10 text-primary"
  }, {
    title: "Kitchen",
    description: "Live kitchen order queue",
    icon: ChefHat,
    path: "/kitchen",
    color: "bg-secondary/10 text-secondary"
  }, {
    title: "Menu",
    description: "Manage your menu items",
    icon: Menu,
    path: "/menu",
    color: "bg-accent/10 text-accent-foreground"
  }, {
    title: "QR Codes",
    description: "Generate table QR codes",
    icon: QrCode,
    path: "/qr-codes",
    color: "bg-warning/10 text-warning-foreground"
  }, {
    title: "Payments",
    description: "View payment history",
    icon: CreditCard,
    path: "/payments",
    color: "bg-success/10 text-success"
  }, {
    title: "Staff",
    description: "Manage team members",
    icon: Users,
    path: "/staff",
    color: "bg-muted text-muted-foreground"
  }];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="px-6 py-4 mx-px">
          <div className="flex items-center justify-between mx-px my-[2px] px-[3px] py-[5px]">
            <div>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                <LayoutDashboard className="w-6 h-6 text-primary" />
                {restaurantName}
                <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20">
                  Demo
                </Badge>
              </h1>
              <p className="text-muted-foreground">
                {activeSubdomain}.eataz.com
              </p>
            </div>
            <div className="flex items-center gap-4">
              <Badge className="bg-success/10 text-success border-success/20">
                <div className="w-2 h-2 bg-success rounded-full mr-2" />
                {isConnected ? 'Live' : 'Online'}
              </Badge>
              <Button variant="outline" size="sm">
                View Menu
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="p-6 space-y-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {dashboardStats.map((stat, index) => (
            <Card key={index} className="card-elevated">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </CardTitle>
                <stat.icon className={`w-4 h-4 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                <p className="text-xs text-muted-foreground">
                  <span className="text-success">
                    {stat.change}
                  </span>{" "}
                  from yesterday
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Debug Test Button */}
        <Card className="card-elevated border-orange-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-orange-600">
              <Plus className="w-5 h-5" />
              Debug Test
            </CardTitle>
            <CardDescription>
              Test the real-time order system
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Button 
                onClick={handleTestOrder}
                className="bg-orange-500 hover:bg-orange-600 text-white"
              >
                Place Test Order
              </Button>
              <Button 
                onClick={handleForceRefresh}
                variant="outline"
                className="border-orange-300 text-orange-600 hover:bg-orange-50"
              >
                Force Refresh
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              Test order placement or force refresh to sync orders from phone
            </p>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Quick Actions
            </CardTitle>
            <CardDescription>
              Access the most important features of your restaurant
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {quickActions.map((action, index) => (
                <Button 
                  key={index} 
                  variant="ghost" 
                  className="h-auto p-4 flex flex-col items-center gap-2 hover:bg-accent/50" 
                  onClick={() => handleNavigate(action.path)}
                >
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${action.color}`}>
                    <action.icon className="w-6 h-6" />
                  </div>
                  <div className="text-center">
                    <div className="font-medium text-sm">{action.title}</div>
                    <div className="text-xs text-muted-foreground">{action.description}</div>
                  </div>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Recent Orders */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="card-elevated">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-primary" />
                  Recent Orders
                </CardTitle>
                <CardDescription>Latest orders from your restaurant</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => handleNavigate('/orders')}>
                View All
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentOrders.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <ShoppingBag className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No orders yet</p>
                    <Button 
                      size="sm" 
                      className="mt-2" 
                      onClick={handlePlaceTestOrder}
                    >
                      Place Test Order
                    </Button>
                  </div>
                ) : (
                  recentOrders.map((order, index) => (
                    <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-sm">{order.id}</span>
                          <Badge variant="outline" className="text-xs">
                            {order.table}
                          </Badge>
                          <Badge className={`text-xs ${getStatusColor(order.status)}`}>
                            {order.status}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{order.items}</p>
                        <p className="text-xs text-muted-foreground">{order.time}</p>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{order.total}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Quick New Order */}
          <Card className="card-elevated">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-primary" />
                Quick Actions
              </CardTitle>
              <CardDescription>Common tasks and shortcuts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button 
                className="w-full justify-start" 
                variant="default" 
                size="lg" 
                onClick={handlePlaceTestOrder}
              >
                <Plus className="w-5 h-5 mr-2" />
                Place Test Order
              </Button>
              
              <Button 
                className="w-full justify-start" 
                variant="secondary" 
                size="lg" 
                onClick={() => handleNavigate('/kitchen')}
              >
                <ChefHat className="w-5 h-5 mr-2" />
                Open Kitchen View
              </Button>
              
              <Button 
                className="w-full justify-start" 
                variant="outline" 
                size="lg" 
                onClick={() => handleNavigate('/qr-codes')}
              >
                <QrCode className="w-5 h-5 mr-2" />
                Generate QR Codes
              </Button>
              
              <Button 
                className="w-full justify-start" 
                variant="outline" 
                size="lg" 
                onClick={() => handleNavigate('/menu')}
              >
                <Menu className="w-5 h-5 mr-2" />
                Edit Menu
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default OriginalDashboard;