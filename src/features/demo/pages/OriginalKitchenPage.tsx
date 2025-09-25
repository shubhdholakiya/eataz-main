import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import { BackButton } from "../../../components/BackButton";
import { useDemoV2 } from "../hooks/useDemoV2";
import { ChefHat, Clock, CheckCircle, AlertCircle, Eye, User, MapPin } from "lucide-react";

const OriginalKitchenPage = () => {
  console.log('🍳 OriginalKitchenPage: Component rendering...');
  
  const [draggedOrder, setDraggedOrder] = useState<string | null>(null);
  
  // Use demo adapter for status updates (DB or fallback)
  const { orders: demoOrders = [], updateDemoOrderStatus } = useDemoV2();
  const orders = useMemo(() => (Array.isArray(demoOrders) ? demoOrders : []), [demoOrders]);

  // Update order status function - now uses backend sync
  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    console.log('dY?3 Kitchen: Updating order status via backend:', orderId, newStatus);

    // Update via adapter (DB or fallback)
    await updateDemoOrderStatus(orderId, newStatus);
  };

  // Filter orders by status
  const newOrders = useMemo(() => orders.filter(order => order.status === 'NEW'), [orders]);
  const preparingOrders = useMemo(() => orders.filter(order => order.status === 'PREPARING'), [orders]);
  const readyOrders = useMemo(() => orders.filter(order => order.status === 'READY'), [orders]);

  useEffect(() => {
    if (import.meta.env?.DEV) {
      console.debug('[kitchen] newBoard count=', newOrders.length);
    }
  }, [newOrders.length]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'NEW': return 'bg-red-500 text-white';
      case 'PREPARING': return 'bg-yellow-500 text-white';
      case 'READY': return 'bg-green-500 text-white';
      case 'SERVED': return 'bg-gray-500 text-white';
      default: return 'bg-gray-500 text-white';
    }
  };

  const getNextStatus = (currentStatus: string) => {
    switch (currentStatus) {
      case 'NEW': return 'PREPARING';
      case 'PREPARING': return 'READY';
      case 'READY': return 'SERVED';
      default: return currentStatus;
    }
  };

  const handleDragStart = (e: React.DragEvent, orderId: string) => {
    setDraggedOrder(orderId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetStatus: string) => {
    e.preventDefault();
    if (draggedOrder) {
      updateOrderStatus(draggedOrder, targetStatus as any);
      setDraggedOrder(null);
    }
  };

  const handleQuickStatusUpdate = (orderId: string, currentStatus: string) => {
    const nextStatus = getNextStatus(currentStatus);
    updateOrderStatus(orderId, nextStatus as any);
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <BackButton to="/r/demo/dashboard?mode=demo" text="Back to Dashboard" />
            <div>
              <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
                <ChefHat className="w-8 h-8 text-primary" />
                Kitchen
              </h1>
              <p className="text-muted-foreground">
                Manage kitchen orders and preparation status
              </p>
            </div>
          </div>
        </div>

        {/* Kitchen Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* New Orders */}
          <Card className="card-elevated">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-red-500" />
                New Orders ({newOrders.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {newOrders.map((order) => (
                <div
                  key={order.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, order.id)}
                  className="p-4 border border-gray-200 rounded-lg cursor-move hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold">{order.order_code || order.id}</h3>
                    <Badge className={getStatusColor(order.status)}>
                      {order.status}
                    </Badge>
                  </div>
                  <div className="text-sm text-muted-foreground mb-2">
                    <div className="flex items-center gap-1">
                      <MapPin className="w-4 h-4" />
                      {order.table_number || 'Counter'}
                    </div>
                  </div>
                  <div className="space-y-1">
                    {order.items?.slice(0, 2).map((item: any, index: number) => (
                      <div key={index} className="text-sm">
                        {item.quantity}x {item.item_name}
                      </div>
                    ))}
                    {order.items?.length > 2 && (
                      <div className="text-sm text-muted-foreground">
                        +{order.items.length - 2} more items
                      </div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    className="w-full mt-3"
                    onClick={() => handleQuickStatusUpdate(order.id, order.status)}
                  >
                    Start Preparing
                  </Button>
                </div>
              ))}
              {newOrders.length === 0 && (
                <div className="text-center text-muted-foreground py-8">
                  No new orders
                </div>
              )}
            </CardContent>
          </Card>

          {/* Preparing Orders */}
          <Card className="card-elevated">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-yellow-500" />
                Preparing ({preparingOrders.length})
              </CardTitle>
            </CardHeader>
            <CardContent 
              className="space-y-4 min-h-[400px]"
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, 'PREPARING')}
            >
              {preparingOrders.map((order) => (
                <div
                  key={order.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, order.id)}
                  className="p-4 border border-gray-200 rounded-lg cursor-move hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold">{order.order_code || order.id}</h3>
                    <Badge className={getStatusColor(order.status)}>
                      {order.status}
                    </Badge>
                  </div>
                  <div className="text-sm text-muted-foreground mb-2">
                    <div className="flex items-center gap-1">
                      <MapPin className="w-4 h-4" />
                      {order.table_number || 'Counter'}
                    </div>
                  </div>
                  <div className="space-y-1">
                    {order.items?.slice(0, 2).map((item: any, index: number) => (
                      <div key={index} className="text-sm">
                        {item.quantity}x {item.item_name}
                      </div>
                    ))}
                    {order.items?.length > 2 && (
                      <div className="text-sm text-muted-foreground">
                        +{order.items.length - 2} more items
                      </div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    className="w-full mt-3"
                    onClick={() => handleQuickStatusUpdate(order.id, order.status)}
                  >
                    Mark Ready
                  </Button>
                </div>
              ))}
              {preparingOrders.length === 0 && (
                <div className="text-center text-muted-foreground py-8">
                  No orders being prepared
                </div>
              )}
            </CardContent>
          </Card>

          {/* Ready Orders */}
          <Card className="card-elevated">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-500" />
                Ready ({readyOrders.length})
              </CardTitle>
            </CardHeader>
            <CardContent 
              className="space-y-4 min-h-[400px]"
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, 'READY')}
            >
              {readyOrders.map((order) => (
                <div
                  key={order.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, order.id)}
                  className="p-4 border border-gray-200 rounded-lg cursor-move hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold">{order.order_code || order.id}</h3>
                    <Badge className={getStatusColor(order.status)}>
                      {order.status}
                    </Badge>
                  </div>
                  <div className="text-sm text-muted-foreground mb-2">
                    <div className="flex items-center gap-1">
                      <MapPin className="w-4 h-4" />
                      {order.table_number || 'Counter'}
                    </div>
                  </div>
                  <div className="space-y-1">
                    {order.items?.slice(0, 2).map((item: any, index: number) => (
                      <div key={index} className="text-sm">
                        {item.quantity}x {item.item_name}
                      </div>
                    ))}
                    {order.items?.length > 2 && (
                      <div className="text-sm text-muted-foreground">
                        +{order.items.length - 2} more items
                      </div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    className="w-full mt-3"
                    onClick={() => handleQuickStatusUpdate(order.id, order.status)}
                  >
                    Mark Served
                  </Button>
                </div>
              ))}
              {readyOrders.length === 0 && (
                <div className="text-center text-muted-foreground py-8">
                  No orders ready
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Instructions */}
        <Card className="card-elevated">
          <CardContent className="p-6">
            <h3 className="font-semibold mb-4">Kitchen Instructions</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-muted-foreground">
              <div>
                <p className="font-medium mb-2">Drag & Drop:</p>
                <p>• Drag orders between columns to change status</p>
                <p>• Drop orders on "Preparing" or "Ready" columns</p>
              </div>
              <div>
                <p className="font-medium mb-2">Quick Actions:</p>
                <p>• <strong>Order Details:</strong> Click on orders to view full details and customer notes</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OriginalKitchenPage;






