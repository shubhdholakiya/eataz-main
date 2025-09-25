import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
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

const SimpleHomePage = () => {
  const [restaurantName, setRestaurantName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleStartDemo = () => {
    if (!restaurantName.trim()) {
      toast({
        title: "Restaurant name required",
        description: "Please enter your restaurant name to start the demo.",
        variant: "destructive",
      });
      return;
    }

    const slugToUse = subdomain.trim() || restaurantName.trim().toLowerCase().replace(/\s+/g, '-');
    
    // Navigate to demo dashboard
    navigate(`/r/${slugToUse}/dashboard?mode=demo`);
  };

  const features = [
    {
      icon: QrCode,
      title: "QR-First Ordering",
      description: "Customers scan QR codes to view menus and place orders instantly"
    },
    {
      icon: CreditCard,
      title: "Instant Payments",
      description: "Accept Apple Pay, Google Pay, and card payments seamlessly"
    },
    {
      icon: ChefHat,
      title: "Kitchen Management",
      description: "Real-time order tracking and kitchen display system"
    },
    {
      icon: BarChart3,
      title: "Analytics & Reports",
      description: "Track sales, popular items, and customer insights"
    },
    {
      icon: Users,
      title: "Staff Management",
      description: "Manage roles, permissions, and staff schedules"
    },
    {
      icon: Smartphone,
      title: "Mobile Optimized",
      description: "Works perfectly on tablets, phones, and desktop"
    }
  ];

  const benefits = [
    "Reduce wait times by 70%",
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
            <div className="flex items-center justify-center w-10 h-10 bg-primary rounded-lg">
              <QrCode className="w-6 h-6 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">Eataz</span>
          </div>

          {/* Navigation Links */}
          <div className="flex items-center gap-6">
            <Link to="/auth/login" className="text-muted-foreground hover:text-foreground transition-colors">
              Sign In
            </Link>
            <Link to="/auth/signup">
              <Button variant="outline" size="sm">
                <UserPlus className="w-4 h-4 mr-2" />
                Sign Up
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-16 text-center">
        <div className="max-w-4xl mx-auto">
          <Badge variant="outline" className="mb-6">
            <TestTube className="w-4 h-4 mr-2" />
            Try our demo
          </Badge>
          
          <h1 className="text-4xl md:text-6xl font-bold text-foreground mb-6">
            QR-First POS for
            <span className="text-primary"> Modern Restaurants</span>
          </h1>
          
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Transform your restaurant with contactless QR ordering, instant payments, 
            and complete kitchen management. Get started in 5 minutes.
          </p>

          {/* Demo Form */}
          <Card className="max-w-md mx-auto mb-12">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Store className="w-5 h-5" />
                Start Your Demo
              </CardTitle>
              <CardDescription>
                Experience the full system with sample data
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="restaurant-name">Restaurant Name</Label>
                <Input
                  id="restaurant-name"
                  placeholder="My Restaurant"
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="subdomain">Custom URL (optional)</Label>
                <Input
                  id="subdomain"
                  placeholder="my-restaurant"
                  value={subdomain}
                  onChange={(e) => setSubdomain(e.target.value)}
                />
              </div>
              
              <Button 
                onClick={handleStartDemo}
                className="w-full"
                disabled={!restaurantName.trim()}
              >
                <ArrowRight className="w-4 h-4 mr-2" />
                Start Demo
              </Button>
            </CardContent>
          </Card>

          {/* Benefits */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-16">
            {benefits.map((benefit, index) => (
              <div key={index} className="flex items-center gap-2 text-sm">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>{benefit}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-foreground mb-4">
            Everything you need to run your restaurant
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            From QR ordering to kitchen management, we've got you covered
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <Card key={index} className="text-center">
              <CardHeader>
                <div className="flex items-center justify-center w-12 h-12 bg-primary/10 rounded-lg mx-auto mb-4">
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

export default SimpleHomePage;
