import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useRole } from '@/hooks/useRole';
import { useTenant } from '@/hooks/useTenant';
import { Loader2, Save } from 'lucide-react';
import { z } from 'zod';

const restaurantSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  timezone: z.string().min(1, 'Timezone is required'),
  currency: z.string().min(1, 'Currency is required'),
  tax_rate_pct: z.number().min(0).max(100),
  service_charge_pct: z.number().min(0).max(100),
  tip_presets: z.array(z.number()),
  open_hours: z.object({
    monday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
    tuesday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
    wednesday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
    thursday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
    friday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
    saturday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
    sunday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
  }),
});

type RestaurantData = z.infer<typeof restaurantSchema>;

const defaultOpenHours = {
  monday: { open: '09:00', close: '22:00', closed: false },
  tuesday: { open: '09:00', close: '22:00', closed: false },
  wednesday: { open: '09:00', close: '22:00', closed: false },
  thursday: { open: '09:00', close: '22:00', closed: false },
  friday: { open: '09:00', close: '22:00', closed: false },
  saturday: { open: '09:00', close: '22:00', closed: false },
  sunday: { open: '09:00', close: '22:00', closed: true },
};

export function RestaurantSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<RestaurantData>({
    name: '',
    timezone: 'UTC',
    currency: 'usd',
    tax_rate_pct: 0,
    service_charge_pct: 0,
    tip_presets: [0, 10, 15, 20],
    open_hours: defaultOpenHours,
  });

  const { toast } = useToast();
  const { hasPermission } = useRole();
  const { restaurantData } = useTenant();

  useEffect(() => {
    if (!hasPermission('manage_settings')) {
      toast({
        title: 'Access Denied',
        description: 'You do not have permission to access restaurant settings.',
        variant: 'destructive',
      });
      return;
    }

    loadRestaurantData();
  }, [hasPermission, restaurantData]);

  const loadRestaurantData = async () => {
    if (!restaurantData?.restaurant_id) return;

    try {
      const { data, error } = await supabase
        .from('restaurants')
        .select('*')
        .eq('id', restaurantData.restaurant_id)
        .single();

      if (error) throw error;

      setFormData({
        name: data.name || '',
        timezone: data.timezone || 'UTC',
        currency: data.currency || 'usd',
        tax_rate_pct: Number(data.tax_rate_pct) || 0,
        service_charge_pct: Number(data.service_charge_pct) || 0,
        tip_presets: [0, 10, 15, 20], // Default tip presets
        open_hours: defaultOpenHours, // Default open hours
      });
    } catch (error) {
      console.error('Error loading restaurant data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load restaurant settings.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!restaurantData?.restaurant_id) return;

    try {
      const validatedData = restaurantSchema.parse(formData);
      setSaving(true);

      const { error } = await supabase
        .from('restaurants')
        .update({
          name: validatedData.name,
          timezone: validatedData.timezone,
          currency: validatedData.currency,
          tax_rate_pct: validatedData.tax_rate_pct,
          service_charge_pct: validatedData.service_charge_pct,
        })
        .eq('id', restaurantData.restaurant_id);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Restaurant settings updated successfully.',
      });
    } catch (error) {
      console.error('Error saving restaurant data:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to save restaurant settings.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const updateOpenHours = (day: string, field: string, value: string | boolean) => {
    setFormData(prev => ({
      ...prev,
      open_hours: {
        ...prev.open_hours,
        [day]: {
          ...prev.open_hours[day as keyof typeof prev.open_hours],
          [field]: value,
        },
      },
    }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!hasPermission('manage_settings')) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">You do not have permission to access this page.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Restaurant Settings</h1>
        <p className="text-muted-foreground">Manage your restaurant's basic information and operating hours.</p>
      </div>

      <div className="grid gap-6">
        {/* Basic Information */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
            <CardDescription>Your restaurant's core details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Restaurant Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Enter restaurant name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="timezone">Timezone</Label>
                <Select value={formData.timezone} onValueChange={(value) => setFormData(prev => ({ ...prev, timezone: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select timezone" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UTC">UTC</SelectItem>
                    <SelectItem value="America/New_York">Eastern Time</SelectItem>
                    <SelectItem value="America/Chicago">Central Time</SelectItem>
                    <SelectItem value="America/Denver">Mountain Time</SelectItem>
                    <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="currency">Currency</Label>
                <Select value={formData.currency} onValueChange={(value) => setFormData(prev => ({ ...prev, currency: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="usd">USD ($)</SelectItem>
                    <SelectItem value="eur">EUR (€)</SelectItem>
                    <SelectItem value="gbp">GBP (£)</SelectItem>
                    <SelectItem value="cad">CAD (C$)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Financial Settings */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Financial Settings</CardTitle>
            <CardDescription>Tax rates and service charges</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tax_rate">Tax Rate (%)</Label>
                <Input
                  id="tax_rate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={formData.tax_rate_pct}
                  onChange={(e) => setFormData(prev => ({ ...prev, tax_rate_pct: parseFloat(e.target.value) || 0 }))}
                  placeholder="0.00"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="service_charge">Service Charge (%)</Label>
                <Input
                  id="service_charge"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={formData.service_charge_pct}
                  onChange={(e) => setFormData(prev => ({ ...prev, service_charge_pct: parseFloat(e.target.value) || 0 }))}
                  placeholder="0.00"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Operating Hours */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Operating Hours</CardTitle>
            <CardDescription>Set your restaurant's daily operating hours</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Object.entries(formData.open_hours).map(([day, hours]) => (
                <div key={day} className="flex items-center gap-4">
                  <div className="w-20 text-sm font-medium capitalize">{day}</div>
                  <div className="flex items-center gap-2 flex-1">
                    <Input
                      type="time"
                      value={hours.open}
                      onChange={(e) => updateOpenHours(day, 'open', e.target.value)}
                      disabled={hours.closed}
                      className="w-32"
                    />
                    <span className="text-muted-foreground">to</span>
                    <Input
                      type="time"
                      value={hours.close}
                      onChange={(e) => updateOpenHours(day, 'close', e.target.value)}
                      disabled={hours.closed}
                      className="w-32"
                    />
                    <Button
                      variant={hours.closed ? "outline" : "secondary"}
                      size="sm"
                      onClick={() => updateOpenHours(day, 'closed', !hours.closed)}
                    >
                      {hours.closed ? 'Closed' : 'Open'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving} className="bg-primary hover:bg-primary/90">
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Save Settings
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default RestaurantSettings;