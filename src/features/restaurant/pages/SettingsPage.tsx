import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useNavigate } from 'react-router-dom';
import { Settings2, Building2, CreditCard, QrCode, Users, Shield } from 'lucide-react';

const links = [
  {
    title: 'Restaurant Profile',
    description: 'Hours, contact info, and branding',
    icon: Building2,
    path: '/settings/restaurant',
  },
  {
    title: 'Payments',
    description: 'Connect processors and configure payout details',
    icon: CreditCard,
    path: '/settings/payments',
  },
  {
    title: 'QR Codes',
    description: 'Design and print table QR codes',
    icon: QrCode,
    path: '/settings/qr-codes',
  },
  {
    title: 'Team',
    description: 'Invite staff and set permissions',
    icon: Users,
    path: '/settings/staff',
  },
];

const SettingsPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
            <Settings2 className="w-8 h-8 text-primary" />
            Settings
          </h1>
          <p className="text-muted-foreground">Configure your restaurant, payments, and team access</p>
        </header>

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Administration</CardTitle>
            <CardDescription>Everything you need to manage your restaurant</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {links.map((link, index) => (
              <div key={link.path}>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-2">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-primary/10 text-primary p-2">
                      <link.icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-lg font-semibold">{link.title}</div>
                      <div className="text-sm text-muted-foreground">{link.description}</div>
                    </div>
                  </div>
                  <Button variant="outline" onClick={() => navigate(link.path)}>
                    Manage
                  </Button>
                </div>
                {index < links.length - 1 && <Separator />}
              </div>
            ))}
            <div className="rounded-lg border border-muted-foreground/20 bg-muted/40 p-4 flex items-center gap-3">
              <Shield className="w-5 h-5 text-primary" />
              <div className="text-sm text-muted-foreground">
                Access is role-based. Owners and managers can update all settings. Staff will see limited options.
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SettingsPage;
