import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Clock, RefreshCw, LogIn } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useDemo } from '@/hooks/useDemo';

export const DemoExpired = () => {
  const navigate = useNavigate();
  const { startDemo, isLoading } = useDemo();

  const handleStartNewDemo = () => {
    navigate('/');
  };

  const handleLogin = () => {
    navigate('/auth/login');
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <Card className="text-center">
          <CardHeader className="pb-4">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <Clock className="w-8 h-8 text-muted-foreground" />
            </div>
            <CardTitle className="text-2xl">Demo Expired</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">
              Your 24-hour demo session has expired. Start a new demo or log in to access your restaurant.
            </p>
            
            <div className="space-y-3">
              <Button 
                onClick={handleStartNewDemo}
                className="w-full"
                variant="outline"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Start New Demo
              </Button>
              
              <Button 
                onClick={handleLogin}
                className="w-full"
              >
                <LogIn className="w-4 h-4 mr-2" />
                Log In
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};