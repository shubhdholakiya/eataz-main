import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useTenant } from "@/hooks/useTenant";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { 
  QrCode, 
  Store, 
  CreditCard, 
  ChefHat, 
  Smartphone, 
  BarChart3,
  Users,
  Clock,
  CheckCircle,
  ArrowRight,
  LogIn,
  UserPlus
} from "lucide-react";
import { DemoControls } from "@/components/DemoControls";
import { BillingStatus } from "@/components/BillingStatus";
import { DemoModeIndicator } from "@/components/DemoModeIndicator";
import { RestaurantPreview } from "@/components/RestaurantPreview";
import { DemoPill } from "@/components/DemoPill";

const Index = () => {
  const [restaurantName, setRestaurantName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { restaurantData, setRestaurant } = useTenant();
  const { user } = useAuth();

  // Defensive navigation function
  const handleNavigate = (path: string) => {
    try {
      // Use window.location for initial navigation to avoid hook issues
      window.location.href = path;
    } catch (error) {
      console.error('Navigation error:', error);
    }
  };

  const handleSetupRestaurant = async () => {
    if (!restaurantName.trim() || !subdomain.trim()) {
      toast({
        title: "Missing Information",
        description: "Please fill in all fields to continue.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    
    try {
      const { data, error } = await supabase.functions.invoke('bootstrap-restaurant', {
        body: { 
          name: restaurantName,
          subdomain: subdomain 
        }
      });

      if (error) throw error;

      if (data?.success) {
        const newRestaurantData = {
          restaurant_id: data.restaurant_id,
          subdomain: data.subdomain,
          name: restaurantName,
        };
        setRestaurant(newRestaurantData);
        
        toast({
          title: "Restaurant Setup Complete!",
          description: `${restaurantName} is ready to start taking orders.`,
        });
        
        handleNavigate('/dashboard');
      }
    } catch (error: any) {
      toast({
        title: "Setup Error",
        description: error.message || "Failed to set up restaurant. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const features = [
    {
      icon: QrCode,
      title: "QR Code Ordering",
      description: "Customers scan tables to order instantly"
    },
    {
      icon: CreditCard,
      title: "Multiple Payment Options",
      description: "Stripe, Apple Pay, Google Pay, or Cash"
    },
    {
      icon: ChefHat,
      title: "Live Kitchen View",
      description: "Real-time order management for your kitchen"
    },
    {
      icon: BarChart3,
      title: "Sales Analytics",
      description: "Track daily sales and popular items"
    },
    {
      icon: Smartphone,
      title: "Mobile-First Design",
      description: "Optimized for phones and tablets"
    },
    {
      icon: Users,
      title: "Staff Management",
      description: "Add team members with role-based access"
    }
  ];

  const benefits = [
    "Reduce wait times by 40%",
    "Increase order accuracy by 90%",
    "Lower staff costs",
    "Boost customer satisfaction"
  ];

  // Show continue banners for logged in users but don't force redirect
  const showContinueBanner = () => {
    if (!user) return null;

    const tenantState = localStorage.getItem('eataz-tenant-store');
    if (tenantState) {
      try {
        const parsed = JSON.parse(tenantState);
        if (parsed.state?.activeRestaurantId) {
          return (
            null
          );
        }
      } catch (error) {
        console.error('Failed to parse tenant state:', error);
      }
    }
    
    return null;
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <QrCode className="h-8 w-8 text-primary" />
              <span className="text-xl font-bold">Eataz</span>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/auth/login">
                    <LogIn className="h-4 w-4 mr-2" />
                    Sign In
                  </Link>
                </Button>
                <Button size="sm" asChild>
                  <Link to="/auth/signup">
                    <UserPlus className="h-4 w-4 mr-2" />
                    Sign Up
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </header>


      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-hero py-24 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 bg-black/20" />
        <div className="relative max-w-7xl mx-auto">
          <div className="text-center animate-fade-in-up">
            <Badge className="mb-6 bg-white/10 text-white border-white/20 hover:bg-white/20">
              <Clock className="w-4 h-4 mr-2" />
              Launch in 5 minutes
            </Badge>
            
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-white mb-6">
              QR-First POS for{" "}
              <span className="text-gradient bg-gradient-to-r from-yellow-300 to-orange-300 bg-clip-text text-transparent">
                Modern Restaurants
              </span>
            </h1>
            
            <p className="text-xl sm:text-2xl text-white/90 mb-8 max-w-3xl mx-auto leading-relaxed">
              Transform your restaurant with contactless ordering, instant payments, 
              and a complete kitchen management system.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 mb-12">
              {benefits.map((benefit, index) => (
                <div key={index} className="flex items-center text-white/80">
                  <CheckCircle className="w-5 h-5 mr-2 text-green-300" />
                  <span className="text-sm font-medium">{benefit}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Setup Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Get Started with Eataz
            </h2>
            <p className="text-lg text-muted-foreground">
              Choose how you'd like to begin your restaurant journey
            </p>
          </div>

          {showContinueBanner()}
          
          <div className="grid gap-6 lg:grid-cols-2 mb-12">
            <DemoModeIndicator onStartDemo={() => handleNavigate('/dashboard')} />
            
            <Card className="card-elevated">
              <CardHeader className="text-center">
                <CardTitle className="flex items-center justify-center gap-2">
                  <Store className="w-6 h-6 text-primary" />
                  Why Choose Eataz?
                </CardTitle>
                <CardDescription>
                  See what your restaurant could look like
                </CardDescription>
              </CardHeader>
              <CardContent>
                <RestaurantPreview />
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-muted/30">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Everything You Need to Run Your Restaurant
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              From QR code ordering to kitchen management, Eataz provides all the tools 
              modern restaurants need to thrive.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <Card 
                key={index} 
                className="card-elevated hover:shadow-glow transition-all duration-300 group"
              >
                <CardHeader>
                  <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                    <feature.icon className="w-6 h-6 text-primary" />
                  </div>
                  <CardTitle className="text-xl">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Index;