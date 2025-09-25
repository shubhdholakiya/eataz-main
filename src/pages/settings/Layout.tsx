import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { 
  Building, 
  CreditCard, 
  Users, 
  QrCode, 
  Settings,
  ArrowLeft
} from 'lucide-react';
import { Button } from '@/components/ui/button';

const settingsNavItems = [
  {
    title: 'Restaurant',
    icon: Building,
    path: '/settings/restaurant',
    description: 'Basic information and hours'
  },
  {
    title: 'Payments',
    icon: CreditCard,
    path: '/settings/payments',
    description: 'Payment processing settings'
  },
  {
    title: 'Staff',
    icon: Users,
    path: '/settings/staff',
    description: 'Team management and roles'
  },
  {
    title: 'QR Codes',
    icon: QrCode,
    path: '/settings/qr',
    description: 'Table QR code generation'
  },
];

export function SettingsLayout() {
  const location = useLocation();

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => window.history.back()}
                className="text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
              
              <div>
                <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                  <Settings className="w-6 h-6 text-primary" />
                  Settings
                </h1>
                <p className="text-muted-foreground">
                  Manage your restaurant configuration
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar Navigation */}
        <aside className="w-64 border-r border-border bg-card min-h-[calc(100vh-80px)]">
          <nav className="p-4 space-y-2">
            {settingsNavItems.map((item) => {
              const isItemActive = isActive(item.path);
              
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                    isItemActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  }`}
                >
                  <item.icon className="w-5 h-5" />
                  <div className="flex-1">
                    <div className="font-medium">{item.title}</div>
                    <div className={`text-xs ${
                      isItemActive ? 'text-primary-foreground/80' : 'text-muted-foreground'
                    }`}>
                      {item.description}
                    </div>
                  </div>
                </NavLink>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default SettingsLayout;