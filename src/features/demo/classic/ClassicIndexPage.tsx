import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useDemoV2 } from "../hooks/useDemoV2";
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
  TestTube,
  LogIn,
  UserPlus
} from "lucide-react";

const ClassicIndexPage = () => {
  const [restaurantName, setRestaurantName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const { createDemo, isLoading, isDemo, slug } = useDemoV2();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Debug function
  const debugDemoState = () => {
    console.log('🔍 Current Demo State:', {
      isDemo,
      slug,
      createDemo: typeof createDemo,
      isLoading,
      localStorage: {
        jwt: localStorage.getItem('eataz:demo_jwt_v2'),
        slug: localStorage.getItem('eataz:demo_slug_v2'),
        name: localStorage.getItem('eataz:demo_restaurant_name_v2')
      }
    });
  };

  const handleStartDemo = async () => {
    console.log('🚀 handleStartDemo called');
    
    if (!restaurantName.trim()) {
      toast({
        title: "Restaurant Name Required",
        description: "Please enter your restaurant name to start the demo.",
        variant: "destructive",
      });
      return;
    }

    const slugToUse = subdomain.trim() || restaurantName.trim();
    console.log('📝 Demo details:', { restaurantName: restaurantName.trim(), slugToUse });
    
    // Create demo data directly
    const normalizedSlug = slugToUse
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 30);

    console.log('🔧 Normalized slug:', normalizedSlug);

    const demoData = {
      demo_jwt: `demo-jwt-${Math.random().toString(36).substring(2)}`,
      demo_restaurant_id: `demo-${Math.random().toString(36).substring(2)}`,
      slug: normalizedSlug,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      name: restaurantName.trim(),
      sample_qrs: Array.from({ length: 6 }, (_, i) => ({
        table_id: `table-${i + 1}`,
        table_number: (i + 1).toString(),
        qr_slug: `${normalizedSlug}-table-${i + 1}`,
        url: `${window.location.origin}/r/${normalizedSlug}/table/${normalizedSlug}-table-${i + 1}?mode=demo`,
      }))
    };

    console.log('💾 Saving demo data directly to localStorage:', demoData);

    // Save directly to localStorage
    try {
      localStorage.setItem('eataz:demo_jwt_v2', demoData.demo_jwt);
      localStorage.setItem('eataz:demo_restaurant_id_v2', demoData.demo_restaurant_id);
      localStorage.setItem('eataz:demo_slug_v2', demoData.slug);
      localStorage.setItem('eataz:demo_expires_at_v2', demoData.expires_at);
      localStorage.setItem('eataz:demo_restaurant_name_v2', demoData.name);
      localStorage.setItem('eataz:demo_sample_qrs_v2', JSON.stringify(demoData.sample_qrs));

      console.log('✅ Saved to localStorage successfully');

      // Verify save
      const verification = {
        jwt: localStorage.getItem('eataz:demo_jwt_v2'),
        slug: localStorage.getItem('eataz:demo_slug_v2'),
        name: localStorage.getItem('eataz:demo_restaurant_name_v2')
      };
      console.log('🔍 Verification check:', verification);

      // Immediately refresh the demo context
      if (typeof (window as any).refreshDemoContext === 'function') {
        console.log('🔄 Refreshing demo context immediately...');
        (window as any).refreshDemoContext();
      } else {
        console.log('⚠️ refreshDemoContext not available yet');
      }

      toast({
        title: "Demo Created!",
        description: `Welcome to your ${restaurantName} demo. Explore all features for 24 hours.`,
      });

      // Navigate immediately
      const dashboardUrl = `/r/${normalizedSlug}/dashboard?mode=demo`;
      console.log('🚀 Navigating to:', dashboardUrl);
      
      // Add small delay to ensure localStorage is committed
      setTimeout(() => {
        window.location.href = dashboardUrl;
      }, 100);

    } catch (error) {
      console.error('❌ Failed to save demo data:', error);
      toast({
        title: "Demo Creation Failed",
        description: "Failed to save demo data. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Handle Enter key press on form inputs
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && restaurantName.trim()) {
      e.preventDefault();
      handleStartDemo();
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

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation Header */}
      <nav className="container mx-auto px-4 py-6">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <QrCode className="w-8 h-8 text-primary" />
            <span className="text-2xl font-bold text-foreground">Eataz</span>
          </div>

          {/* Auth Buttons */}
          <div className="flex items-center gap-3">
            <Link to="/auth/login">
              <Button variant="ghost" size="sm">
                <LogIn className="w-4 h-4 mr-2" />
                Sign In
              </Button>
            </Link>
            <Link to="/auth/signup">
              <Button size="sm">
                <UserPlus className="w-4 h-4 mr-2" />
                Sign Up
              </Button>
            </Link>
          </div>
        </div>
      </nav>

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

      {/* Demo Setup Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Try Eataz Demo
            </h2>
            <p className="text-lg text-muted-foreground">
              Experience the full power of Eataz with a 24-hour free demo
            </p>
          </div>

          <Card className="card-elevated animate-bounce-in">
            <CardHeader className="text-center">
              <CardTitle className="flex items-center justify-center gap-2">
                <TestTube className="w-6 h-6 text-primary" />
                Start Your Free Demo
              </CardTitle>
              <CardDescription>
                Get instant access to a fully functional restaurant dashboard with sample data
              </CardDescription>
            </CardHeader>
            
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="restaurant-name">Restaurant Name</Label>
                <Input
                  id="restaurant-name"
                  placeholder="e.g., Mario's Pizza Palace"
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  onKeyPress={handleKeyPress}
                  className="text-base"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="subdomain">Choose Your Demo Subdomain (Optional)</Label>
                <div className="flex">
                  <Input
                    id="subdomain"
                    placeholder="mario-pizza"
                    value={subdomain}
                    onChange={(e) => setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                    onKeyPress={handleKeyPress}
                    className="text-base rounded-r-none"
                  />
                  <div className="bg-muted border border-l-0 border-input rounded-r-lg px-3 flex items-center text-sm text-muted-foreground">
                    .eataz.com
                  </div>
                </div>
                {subdomain && (
                  <p className="text-sm text-muted-foreground">
                    Your demo will be at: <span className="font-semibold">{subdomain}.eataz.com</span>
                  </p>
                )}
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-semibold text-blue-900 mb-2">What's included in your demo:</h4>
                <ul className="text-sm text-blue-800 space-y-1">
                  <li>• Full restaurant dashboard with sample orders</li>
                  <li>• QR code generation for table ordering</li>
                  <li>• Kitchen management interface</li>
                  <li>• Payment processing (test mode)</li>
                  <li>• 24-hour access to explore all features</li>
                </ul>
              </div>

              <Button
                onClick={handleStartDemo}
                disabled={isLoading || !restaurantName.trim()}
                className="w-full"
                variant="hero"
                size="lg"
              >
                {isLoading ? (
                  <>Starting your demo...</>
                ) : (
                  <>
                    Start Free Demo
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </>
                )}
              </Button>

              <p className="text-xs text-center text-muted-foreground">
                No signup required • 24-hour access • Full feature demo
              </p>
              
              {/* Debug button - remove in production */}
              <Button 
                variant="outline" 
                size="sm" 
                onClick={debugDemoState}
                className="w-full mt-2"
              >
                🔍 Debug Demo State
              </Button>
            </CardContent>
          </Card>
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

      {/* Footer */}
      <footer className="border-t border-border bg-card py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center">
            <div className="flex items-center justify-center gap-3 mb-4">
              <QrCode className="w-8 h-8 text-primary" />
              <span className="text-xl font-bold text-foreground">Eataz</span>
            </div>
            <p className="text-muted-foreground mb-4">
              The modern POS system for restaurants that care about efficiency and customer experience.
            </p>
            <div className="flex items-center justify-center gap-6 text-sm text-muted-foreground">
              <Link to="/auth/login" className="hover:text-primary transition-colors">Sign In</Link>
              <Link to="/auth/signup" className="hover:text-primary transition-colors">Sign Up</Link>
              <span>•</span>
              <span>© 2024 Eataz. All rights reserved.</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default ClassicIndexPage;
