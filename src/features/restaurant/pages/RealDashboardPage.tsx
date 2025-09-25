import { useState, useEffect, useRef, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useRole } from "@/hooks/useRole";
import { useTenant } from "@/hooks/useTenant";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { 
  LayoutDashboard, 
  ShoppingBag, 
  ChefHat, 
  CreditCard, 
  Menu, 
  Users, 
  QrCode, 
  MapPin, 
  TrendingUp, 
  Clock, 
  DollarSign, 
  Plus,
  AlertTriangle,
  Loader2
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { tenantPath } from "@/lib/urls";

interface DashboardStats {
  title: string;
  value: string;
  change: string;
  icon: any;
  color: string;
}

interface RecentOrder {
  id: string;
  table_number: string;
  items_count: number;
  total_cents: number;
  status: 'NEW' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED';
  created_at: string;
}

const REFRESH_INTERVAL_MS = 15000;

const RealDashboardPage = () => {
  const { user, loading: authLoading } = useAuth();
  const { staffInfo, loading: roleLoading } = useRole();
  const { restaurantData, loading: tenantLoading } = useTenant();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [restaurantName, setRestaurantName] = useState<string>('Loading...');
  const [dashboardStats, setDashboardStats] = useState<DashboardStats[]>([]);
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [initialized, setInitialized] = useState(false);

  const isMountedRef = useRef(true);
  const fetchInProgressRef = useRef(false);
  const lastFetchSignatureRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleNavigate = (path: string) => {
    try {
      const normalizedPath = path.replace(/^\/+/, "");
      const destination = tenantPath(restaurantData?.subdomain, normalizedPath);
      navigate(destination);
    } catch (error) {
      console.error("Navigation error:", error);
    }
  };

  const fetchDashboardData = useCallback(async (_reason: 'initial' | 'refresh') => {
    if (fetchInProgressRef.current) {
      return;
    }

    const restaurantId = restaurantData?.restaurant_id;
    const restaurantDisplayName = restaurantData?.name || restaurantData?.subdomain;
    const staffId = staffInfo?.id;
    const userId = user?.id;

    if (!restaurantId || !staffId || !userId) {
      return;
    }

    fetchInProgressRef.current = true;

    try {
      if (restaurantDisplayName && isMountedRef.current) {
        setRestaurantName(restaurantDisplayName);
      }

      const today = new Date().toISOString().split('T')[0];

      const { data: todayOrders, error: ordersError } = await supabase
        .from('orders')
        .select('id, total_cents, status, created_at')
        .eq('restaurant_id', restaurantId)
        .gte('created_at', today + 'T00:00:00Z')
        .lte('created_at', today + 'T23:59:59Z');

      if (ordersError) {
        console.error('Error loading orders:', ordersError);
      }

      const totalOrders = todayOrders?.length || 0;
      const totalRevenue = todayOrders?.reduce((sum, order) => sum + (order.total_cents || 0), 0) || 0;
      const activeOrders = todayOrders?.filter(order => ['NEW', 'PREPARING', 'READY'].includes(order.status)).length || 0;
      const kitchenQueue = todayOrders?.filter(order => ['NEW', 'PREPARING'].includes(order.status)).length || 0;

      const stats: DashboardStats[] = [
        {
          title: "Today's Orders",
          value: totalOrders.toString(),
          change: "+0%",
          icon: ShoppingBag,
          color: "text-primary"
        },
        {
          title: "Revenue",
          value: `$${(totalRevenue / 100).toFixed(2)}`,
          change: "+0%",
          icon: DollarSign,
          color: "text-green-600"
        },
        {
          title: "Active Tables",
          value: activeOrders.toString(),
          change: "",
          icon: MapPin,
          color: "text-blue-600"
        },
        {
          title: "Kitchen Queue",
          value: kitchenQueue.toString(),
          change: "",
          icon: ChefHat,
          color: "text-orange-600"
        }
      ];

      const { data: recentOrdersData, error: recentOrdersError } = await supabase
        .from('orders')
        .select(`
          id,
          total_cents,
          status,
          created_at,
          tables!inner(table_number)
        `)
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false })
        .limit(5);

      if (recentOrdersError) {
        console.error('Error loading recent orders:', recentOrdersError);
      }

      if (isMountedRef.current) {
        setDashboardStats(stats);

        const formattedOrders: RecentOrder[] = recentOrdersData?.map(order => ({
          id: order.id,
          table_number: (order.tables as any)?.table_number || 'Counter',
          items_count: 0,
          total_cents: order.total_cents || 0,
          status: order.status as any,
          created_at: order.created_at
        })) || [];

        setRecentOrders(formattedOrders);
      }

      lastFetchSignatureRef.current = `${restaurantId}:${staffId}`;
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      if (isMountedRef.current) {
        toast({
          title: 'Error Loading Dashboard',
          description: 'Failed to load dashboard data. Please try again.',
          variant: 'destructive',
        });
      }
    } finally {
      fetchInProgressRef.current = false;
      if (isMountedRef.current) {
        setInitialized(true);
      }
    }
  }, [restaurantData?.restaurant_id, restaurantData?.name, restaurantData?.subdomain, staffInfo?.id, user?.id, toast]);

  useEffect(() => {
    if (authLoading || roleLoading || tenantLoading) {
      return;
    }

    const restaurantId = restaurantData?.restaurant_id;
    const staffId = staffInfo?.id;
    const userId = user?.id;

    if (!restaurantId || !staffId || !userId) {
      return;
    }

    const signature = `${restaurantId}:${staffId}`;
    const signatureChanged = lastFetchSignatureRef.current !== signature;

    const shouldFetchInitial = !initialized && !fetchInProgressRef.current;
    const shouldFetchForSignature = signatureChanged && !fetchInProgressRef.current;

    if (shouldFetchInitial || shouldFetchForSignature) {
      lastFetchSignatureRef.current = signature;
      fetchDashboardData(initialized ? 'refresh' : 'initial');
    }
  }, [authLoading, roleLoading, tenantLoading, restaurantData?.restaurant_id, staffInfo?.id, user?.id, initialized, fetchDashboardData]);

  useEffect(() => {
    if (!initialized) {
      return;
    }

    const restaurantId = restaurantData?.restaurant_id;
    const staffId = staffInfo?.id;
    const userId = user?.id;

    if (!restaurantId || !staffId || !userId) {
      return;
    }

    const interval = window.setInterval(() => {
      if (fetchInProgressRef.current) {
        return;
      }
      fetchDashboardData('refresh');
    }, REFRESH_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [initialized, restaurantData?.restaurant_id, staffInfo?.id, user?.id, fetchDashboardData]);

  // Show loading state
  if (!initialized || (!staffInfo && (authLoading || roleLoading))) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex items-center justify-center space-x-2">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <span className="text-lg font-medium">Loading dashboard...</span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show error if not authenticated or no restaurant
  if (!user || !staffInfo || !restaurantData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <AlertTriangle className="w-12 h-12 text-red-500 mx-auto" />
              <h2 className="text-xl font-semibold text-gray-900">Access Denied</h2>
              <p className="text-gray-600">
                You don't have access to this restaurant dashboard.
              </p>
              <Button onClick={() => window.location.href = '/'}>
                Go Home
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'NEW': return 'bg-blue-100 text-blue-800';
      case 'PREPARING': return 'bg-yellow-100 text-yellow-800';
      case 'READY': return 'bg-green-100 text-green-800';
      case 'SERVED': return 'bg-gray-100 text-gray-800';
      case 'CANCELLED': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center space-x-3">
              <div className="flex items-center justify-center w-10 h-10 bg-primary rounded-lg">
                <LayoutDashboard className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{restaurantName}</h1>
                <p className="text-sm text-gray-500">
                  Welcome back, {staffInfo.name} • {staffInfo.role}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                Live Restaurant
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {dashboardStats.map((stat, index) => (
            <Card key={index} className="bg-white">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{stat.title}</p>
                    <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                    {stat.change && (
                      <p className="text-xs text-gray-500 mt-1">{stat.change} from yesterday</p>
                    )}
                  </div>
                  <div className={`p-3 rounded-full bg-gray-50 ${stat.color}`}>
                    <stat.icon className="w-6 h-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Action Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {/* Quick Actions */}
          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Plus className="w-5 h-5" />
                <span>Quick Actions</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button 
                onClick={() => handleNavigate('/sales/new')}
                className="w-full justify-start"
                variant="outline"
              >
                <ShoppingBag className="w-4 h-4 mr-2" />
                Create Counter Order
              </Button>
              <Button 
                onClick={() => handleNavigate('/kitchen')}
                className="w-full justify-start"
                variant="outline"
              >
                <ChefHat className="w-4 h-4 mr-2" />
                Open Kitchen View
              </Button>
              <Button 
                onClick={() => handleNavigate('/qr-codes')}
                className="w-full justify-start"
                variant="outline"
              >
                <QrCode className="w-4 h-4 mr-2" />
                View QR Codes
              </Button>
            </CardContent>
          </Card>

          {/* Management */}
          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <LayoutDashboard className="w-5 h-5" />
                <span>Management</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button 
                onClick={() => handleNavigate('/menu')}
                className="w-full justify-start"
                variant="outline"
              >
                <Menu className="w-4 h-4 mr-2" />
                Edit Menu
              </Button>
              <Button 
                onClick={() => handleNavigate('/settings/staff')}
                className="w-full justify-start"
                variant="outline"
                disabled={!staffInfo || !['OWNER', 'MANAGER'].includes(staffInfo.role)}
              >
                <Users className="w-4 h-4 mr-2" />
                Manage Staff
              </Button>
              <Button 
                onClick={() => handleNavigate('/settings')}
                className="w-full justify-start"
                variant="outline"
                disabled={!staffInfo || !['OWNER', 'MANAGER'].includes(staffInfo.role)}
              >
                <MapPin className="w-4 h-4 mr-2" />
                Restaurant Settings
              </Button>
            </CardContent>
          </Card>

          {/* View Data */}
          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <TrendingUp className="w-5 h-5" />
                <span>View Data</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button 
                onClick={() => handleNavigate('/orders')}
                className="w-full justify-start"
                variant="outline"
              >
                <ShoppingBag className="w-4 h-4 mr-2" />
                All Orders
              </Button>
              <Button 
                onClick={() => handleNavigate('/payments')}
                className="w-full justify-start"
                variant="outline"
              >
                <CreditCard className="w-4 h-4 mr-2" />
                Payments
              </Button>
              <Button 
                onClick={() => handleNavigate('/analytics')}
                className="w-full justify-start"
                variant="outline"
                disabled
              >
                <TrendingUp className="w-4 h-4 mr-2" />
                Analytics (Coming Soon)
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Recent Orders */}
        <Card className="bg-white">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center space-x-2">
                <Clock className="w-5 h-5" />
                <span>Recent Orders</span>
              </CardTitle>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => handleNavigate('/orders')}
              >
                View All
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <div className="text-center py-8">
                <ShoppingBag className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No orders yet</h3>
                <p className="text-gray-500">Orders will appear here once customers start placing them.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {recentOrders.map((order) => (
                  <div key={order.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div className="flex items-center justify-center w-10 h-10 bg-primary/10 rounded-full">
                        <ShoppingBag className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">Table {order.table_number}</h4>
                        <p className="text-sm text-gray-500">
                          {order.items_count} items • {formatTime(order.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <span className="font-medium text-gray-900">
                        ${(order.total_cents / 100).toFixed(2)}
                      </span>
                      <Badge className={getStatusColor(order.status)}>
                        {order.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default RealDashboardPage;


