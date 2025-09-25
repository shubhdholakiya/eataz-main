import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Building, Check } from 'lucide-react';
import { useTenantStore } from '@/stores/tenantStore';

interface Restaurant {
  id: string;
  name: string;
  subdomain: string;
  is_active: boolean;
}

interface RestaurantSwitcherProps {
  isOpen: boolean;
  onClose: () => void;
  restaurants: Restaurant[];
}

export const RestaurantSwitcher = ({ isOpen, onClose, restaurants }: RestaurantSwitcherProps) => {
  const { activeRestaurantId, setActiveTenant } = useTenantStore();
  const [selectedId, setSelectedId] = useState<string | null>(activeRestaurantId);

  useEffect(() => {
    setSelectedId(activeRestaurantId);
  }, [activeRestaurantId]);

  const handleSelect = (restaurant: Restaurant) => {
    setSelectedId(restaurant.id);
    setActiveTenant(restaurant.id, restaurant.subdomain, restaurant.name);
    onClose();
    
    // Redirect to dashboard
    window.location.href = '/dashboard';
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building className="w-5 h-5 text-primary" />
            Choose Restaurant
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-3">
          {restaurants.map((restaurant) => (
            <Card 
              key={restaurant.id}
              className={`cursor-pointer transition-all duration-200 hover:shadow-md ${
                selectedId === restaurant.id ? 'ring-2 ring-primary bg-primary/5' : ''
              }`}
              onClick={() => handleSelect(restaurant)}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold">{restaurant.name}</h3>
                      {selectedId === restaurant.id && (
                        <Check className="w-4 h-4 text-primary" />
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {restaurant.subdomain}.eataz.com
                    </p>
                  </div>
                  <Badge 
                    variant={restaurant.is_active ? "default" : "secondary"}
                    className={restaurant.is_active ? "bg-success text-success-foreground" : ""}
                  >
                    {restaurant.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        
        {restaurants.length === 0 && (
          <div className="text-center py-8">
            <p className="text-muted-foreground">No restaurants found.</p>
            <Button variant="outline" className="mt-4" onClick={() => window.location.href = '/onboarding'}>
              Create Restaurant
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};