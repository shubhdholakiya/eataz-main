import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useDemoV2 } from '../hooks/useDemoV2';
import { useAuth } from '@/hooks/useAuth';
import { Eye, EyeOff } from 'lucide-react';

export const DemoDebugger: React.FC = () => {
  const [isVisible, setIsVisible] = React.useState(false);
  const { 
    isDemo, 
    demoToken, 
    slug, 
    restaurantName, 
    timeLeftFormatted, 
    isExpired,
    demoRestaurantId,
    expiresAt 
  } = useDemoV2();
  const { user } = useAuth();

  if (!isDemo) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50">
      <Card className="bg-white border-2 border-purple-200 shadow-lg">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm text-purple-700">Demo Debug</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsVisible(!isVisible)}
              className="h-6 w-6 p-0"
            >
              {isVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            </Button>
          </div>
        </CardHeader>
        {isVisible && (
          <CardContent className="pt-0 space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-1">
              <span className="text-gray-600">Demo:</span>
              <Badge variant={isDemo ? "default" : "secondary"} className="text-xs">
                {isDemo ? "Yes" : "No"}
              </Badge>
              
              <span className="text-gray-600">Expired:</span>
              <Badge variant={isExpired ? "destructive" : "default"} className="text-xs">
                {isExpired ? "Yes" : "No"}
              </Badge>
              
              <span className="text-gray-600">Time Left:</span>
              <span className="text-gray-900 font-mono">{timeLeftFormatted}</span>
              
              <span className="text-gray-600">Slug:</span>
              <span className="text-gray-900 font-mono">{slug || 'None'}</span>
              
              <span className="text-gray-600">User:</span>
              <Badge variant={user ? "default" : "secondary"} className="text-xs">
                {user ? "Logged In" : "Anonymous"}
              </Badge>
            </div>
            
            <div className="pt-2 border-t space-y-1">
              <div>
                <span className="text-gray-600">Token:</span>
                <div className="font-mono text-xs bg-gray-100 p-1 rounded break-all">
                  {demoToken ? `${demoToken.substring(0, 20)}...` : 'None'}
                </div>
              </div>
              
              <div>
                <span className="text-gray-600">Restaurant ID:</span>
                <div className="font-mono text-xs bg-gray-100 p-1 rounded break-all">
                  {demoRestaurantId ? `${demoRestaurantId.substring(0, 20)}...` : 'None'}
                </div>
              </div>
              
              <div>
                <span className="text-gray-600">Expires At:</span>
                <div className="font-mono text-xs bg-gray-100 p-1 rounded">
                  {expiresAt ? new Date(expiresAt).toLocaleString() : 'None'}
                </div>
              </div>
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
};
