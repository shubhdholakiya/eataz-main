import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import { BackButton } from "../../../components/BackButton";
import { useBackgroundSync } from "../hooks/useBackgroundSync";
import { 
  Menu, 
  Plus, 
  Edit, 
  Eye, 
  EyeOff, 
  DollarSign,
  ChefHat,
  AlertCircle
} from "lucide-react";

const OriginalMenuPage = () => {
  console.log('🍽️ OriginalMenuPage: Component rendering...');
  
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [editingItem, setEditingItem] = useState<any>(null);
  
  // Use background sync for menu item availability updates
  const { updateMenuItemAvailabilityInSupabase } = useBackgroundSync();

  // Load menu items from localStorage
  useEffect(() => {
    const loadMenuItems = () => {
      try {
        const storedMenuItems = localStorage.getItem('eataz:demo_menu_items');
        if (storedMenuItems) {
          const parsedMenuItems = JSON.parse(storedMenuItems);
          setMenuItems(parsedMenuItems);
          console.log('🍽️ Menu: Loaded menu items from localStorage:', parsedMenuItems.length);
        }
      } catch (error) {
        console.error('Error loading menu items:', error);
      }
    };

    loadMenuItems();
  }, []);

  // Listen for real-time menu updates from background sync
  useEffect(() => {
    const handleMenuUpdate = (event: any) => {
      console.log('🍽️ Menu: Received real-time menu update:', event.detail.menuItems.length);
      setMenuItems(event.detail.menuItems);
    };

    window.addEventListener('demoMenuUpdated', handleMenuUpdate);
    return () => window.removeEventListener('demoMenuUpdated', handleMenuUpdate);
  }, []);

  // Update menu item availability function - now uses backend sync
  const updateMenuItemAvailability = async (itemId: string, isAvailable: boolean) => {
    console.log('🍽️ Menu: Updating item availability via backend:', itemId, isAvailable);
    
    // Update in Supabase via background sync
    await updateMenuItemAvailabilityInSupabase(itemId, isAvailable);
    
    // Local update for immediate UI feedback
    const updatedMenuItems = menuItems.map(item => 
      item.id === itemId ? { ...item, is_available: isAvailable } : item
    );
    setMenuItems(updatedMenuItems);
    localStorage.setItem('eataz:demo_menu_items', JSON.stringify(updatedMenuItems));
    console.log('🍽️ Menu: Updated item availability locally:', itemId, isAvailable);
  };

  const categories = ['all', ...Array.from(new Set(menuItems.map(item => item.category)))];

  const filteredItems = selectedCategory === 'all' 
    ? menuItems 
    : menuItems.filter(item => item.category === selectedCategory);

  const getCategoryStats = () => {
    const stats = categories.map(category => {
      const items = category === 'all' ? menuItems : menuItems.filter(item => item.category === category);
      const available = items.filter(item => item.is_available).length;
      const total = items.length;
      
      return {
        category,
        available,
        total,
        percentage: total > 0 ? Math.round((available / total) * 100) : 0
      };
    });

    return stats;
  };

  const handleToggleAvailability = (itemId: string, currentAvailability: boolean) => {
    updateMenuItemAvailability(itemId, !currentAvailability);
  };

  const getAvailabilityColor = (isAvailable: boolean) => {
    return isAvailable ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800';
  };

  const getAvailabilityIcon = (isAvailable: boolean) => {
    return isAvailable ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />;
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
                <Menu className="w-8 h-8 text-primary" />
                Menu Management
              </h1>
              <p className="text-muted-foreground">
                Manage your restaurant menu items and availability
              </p>
            </div>
          </div>
          <Button className="flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Add Item
          </Button>
        </div>

        {/* Category Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {getCategoryStats().map((stat) => (
            <Card key={stat.category} className="card-elevated">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground capitalize">
                      {stat.category === 'all' ? 'All Items' : stat.category}
                    </p>
                    <p className="text-2xl font-bold">
                      {stat.available}/{stat.total}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">Available</p>
                    <p className="text-lg font-semibold text-primary">
                      {stat.percentage}%
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Category Filter */}
        <Card className="card-elevated">
          <CardContent className="p-4">
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <Button
                  key={category}
                  variant={selectedCategory === category ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedCategory(category)}
                  className="capitalize"
                >
                  {category === 'all' ? 'All Items' : category}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Menu Items Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => (
            <Card key={item.id} className="card-elevated">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg">{item.name}</CardTitle>
                    <CardDescription className="mt-1">
                      {item.description}
                    </CardDescription>
                  </div>
                  <Badge className={getAvailabilityColor(item.is_available)}>
                    {item.is_available ? 'Available' : 'Unavailable'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-muted-foreground" />
                      <span className="text-lg font-semibold">${item.price}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <ChefHat className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground capitalize">
                        {item.category}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => handleToggleAvailability(item.id, item.is_available)}
                    >
                      {getAvailabilityIcon(item.is_available)}
                      <span className="ml-2">
                        {item.is_available ? 'Hide' : 'Show'}
                      </span>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingItem(item)}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredItems.length === 0 && (
          <Card className="card-elevated">
            <CardContent className="p-12 text-center">
              <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No menu items found</h3>
              <p className="text-muted-foreground mb-4">
                {selectedCategory === 'all' 
                  ? "You haven't added any menu items yet."
                  : `No items found in the ${selectedCategory} category.`
                }
              </p>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Add Your First Item
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Instructions */}
        <Card className="card-elevated">
          <CardContent className="p-6">
            <h3 className="font-semibold mb-4">Menu Management Tips</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-muted-foreground">
              <div>
                <p className="font-medium mb-2">Availability Control:</p>
                <p>• Toggle item availability to show/hide from customer menus</p>
                <p>• Changes reflect instantly on all QR code menus</p>
              </div>
              <div>
                <p className="font-medium mb-2">Real-time Updates:</p>
                <p>• Menu changes sync across all devices instantly</p>
                <p>• Customers see updated availability immediately</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OriginalMenuPage;