import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Star,
  MapPin,
  Clock,
  Utensils,
  Smartphone,
  QrCode,
  TrendingUp,
  Users
} from 'lucide-react';

export const RestaurantPreview = () => {
  return (
    <div className="space-y-4">
      {/* Restaurant Header Preview */}
      <div className="relative overflow-hidden rounded-lg bg-gradient-to-br from-primary/10 via-accent/5 to-secondary/10 p-4">
        <div className="flex items-start gap-3">
          <div className="w-16 h-16 bg-gradient-to-br from-primary to-primary-glow rounded-xl flex items-center justify-center">
            <Utensils className="w-8 h-8 text-white" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-lg">Mario's Pizza Palace</h3>
              <Badge className="bg-success/10 text-success border-success/20">
                <Star className="w-3 h-3 mr-1" />
                4.8
              </Badge>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                mario-pizza.eataz.com
              </div>
              <div className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                Open now
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Feature Highlights */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-muted/30 rounded-lg p-3 text-center">
          <QrCode className="w-6 h-6 text-primary mx-auto mb-2" />
          <p className="text-xs font-medium">QR Ordering</p>
          <p className="text-xs text-muted-foreground">Contactless dining</p>
        </div>
        <div className="bg-muted/30 rounded-lg p-3 text-center">
          <Smartphone className="w-6 h-6 text-secondary mx-auto mb-2" />
          <p className="text-xs font-medium">Mobile First</p>
          <p className="text-xs text-muted-foreground">Perfect experience</p>
        </div>
        <div className="bg-muted/30 rounded-lg p-3 text-center">
          <TrendingUp className="w-6 h-6 text-accent mx-auto mb-2" />
          <p className="text-xs font-medium">Analytics</p>
          <p className="text-xs text-muted-foreground">Track sales</p>
        </div>
        <div className="bg-muted/30 rounded-lg p-3 text-center">
          <Users className="w-6 h-6 text-warning mx-auto mb-2" />
          <p className="text-xs font-medium">Team Ready</p>
          <p className="text-xs text-muted-foreground">Multi-user access</p>
        </div>
      </div>

      {/* Call to Action */}
      <div className="text-center pt-2">
        <p className="text-sm text-muted-foreground mb-3">
          Your restaurant could look this good in just 5 minutes
        </p>
        <Button className="w-full" variant="default">
          Get Started - Free Trial
        </Button>
      </div>
    </div>
  );
};