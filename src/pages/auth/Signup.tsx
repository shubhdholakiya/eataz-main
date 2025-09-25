import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Check, X, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { syncSession } from '@/lib/api/auth';
import { buildApiUrl } from '@/lib/api/utils';
import { useAuth } from '@/hooks/useAuth';

const COMMON_TIMEZONES = [
  'America/Los_Angeles',
  'America/Chicago',
  'America/New_York',
  'Europe/London',
  'Europe/Paris',
  'Asia/Singapore',
];

export default function Signup() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [timezone, setTimezone] = useState(COMMON_TIMEZONES[0]);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { toast } = useToast();
  const { sessionQuery } = useAuth();
  const triggerSessionRefetch = sessionQuery.triggerRefetch;

  const passwordStrength = useMemo(() => {
    const requirements = {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /\d/.test(password),
      special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
    };

    const score = Object.values(requirements).filter(Boolean).length * 20;
    return { score, requirements };
  }, [password]);

  const isPasswordValid = passwordStrength.score >= 80;
  const doPasswordsMatch = password === confirmPassword && confirmPassword.length > 0;
  const isSubdomainValid = /^[a-z0-9-]{3,32}$/i.test(subdomain);

  const handleSignup = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    if (!isPasswordValid) {
      setError('Password does not meet strength requirements');
      setLoading(false);
      return;
    }

    if (!doPasswordsMatch) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }

    if (!isSubdomainValid) {
      setError('Subdomain must be 3-32 characters, letters, numbers, or dashes.');
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        throw error;
      }

      const authUserId = data.user?.id;

      toast({
        title: 'Setting up your restaurant…',
        description: 'Provisioning your workspace. Hang tight!',
      });

      const attachResponse = await fetch(buildApiUrl('/api/onboarding/attach-tenant'), {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mode: 'autoprovision',
          authUserId,
          email,
          restaurantName,
          tenantSlug: subdomain,
          tz: timezone,
        }),
      });

      const attachPayload = await attachResponse.json().catch(() => null);

      if (!attachResponse.ok || !attachPayload || (attachPayload as { ok?: boolean }).ok === false) {
        const message = (attachPayload as { message?: string } | null)?.message;
        throw new Error(message || `attach-tenant failed (${attachResponse.status})`);
      }

      if (authUserId) {
        await syncSession({ authUserId, email }).catch((syncError) => {
          console.warn('Session sync failed after signup:', syncError);
        });
      }

      const refreshedSession = await triggerSessionRefetch().catch(() => undefined);

      const tenantSlug = (attachPayload as { tenant?: { slug?: string } }).tenant?.slug
        ?? refreshedSession?.tenant?.slug
        ?? sessionQuery.data?.tenant?.slug;

      if (!tenantSlug) {
        throw new Error('Tenant provisioning succeeded but tenant slug is missing.');
      }

      toast({
        title: 'Restaurant ready!',
        description: 'Redirecting you to your dashboard.',
      });

      navigate(`/r/${tenantSlug}/dashboard`, { replace: true });
    } catch (err: unknown) {
      console.error('Signup error:', err);
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('already registered')) {
        setError('This email is already registered. Try signing in instead.');
      } else {
        setError(message || 'An error occurred during signup');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl space-y-6">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Link>
          </Button>
        </div>

        <Card className="shadow-lg">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl font-bold text-center">Create Your Restaurant</CardTitle>
            <CardDescription className="text-center max-w-md mx-auto">
              Provision a real tenant, seed a menu, and generate QR codes in under two minutes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form className="grid grid-cols-1 md:grid-cols-2 gap-6" onSubmit={handleSignup}>
              <div className="space-y-2">
                <Label htmlFor="restaurantName">Restaurant Name</Label>
                <Input
                  id="restaurantName"
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  placeholder="Eataz Burgers"
                  required
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="subdomain">Subdomain</Label>
                <div className="flex gap-2 items-center">
                  <Input
                    id="subdomain"
                    value={subdomain}
                    onChange={(e) => setSubdomain(e.target.value.toLowerCase())}
                    placeholder="eataz-burgers"
                    required
                    disabled={loading}
                  />
                  <span className="text-sm text-muted-foreground">.eataz.com</span>
                </div>
                {!isSubdomainValid && subdomain.length > 0 && (
                  <p className="text-xs text-red-600">Use 3-32 alphanumeric characters or dashes.</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Owner Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@restaurant.com"
                  required
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="timezone">Time Zone</Label>
                <select
                  id="timezone"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  disabled={loading}
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    required
                    disabled={loading}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowPassword(!showPassword)}
                    disabled={loading}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>

                {password.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Progress value={passwordStrength.score} className="flex-1" />
                      <span className="text-xs text-muted-foreground">
                        {passwordStrength.score}%
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-xs">
                      {Object.entries(passwordStrength.requirements).map(([key, met]) => (
                        <div key={key} className={`flex items-center gap-1 ${met ? 'text-green-600' : 'text-muted-foreground'}`}>
                          {met ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                          {key === 'length' && '8+ characters'}
                          {key === 'uppercase' && 'Uppercase'}
                          {key === 'lowercase' && 'Lowercase'}
                          {key === 'number' && 'Number'}
                          {key === 'special' && 'Special char'}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm your password"
                    required
                    disabled={loading}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    disabled={loading}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                {confirmPassword.length > 0 && (
                  <div className={`flex items-center gap-1 text-xs ${doPasswordsMatch ? 'text-green-600' : 'text-red-600'}`}>
                    {doPasswordsMatch ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                    Passwords {doPasswordsMatch ? 'match' : 'do not match'}
                  </div>
                )}
              </div>

              <div className="md:col-span-2 flex flex-col gap-3">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={
                    loading ||
                    !restaurantName ||
                    !email ||
                    !isPasswordValid ||
                    !doPasswordsMatch ||
                    !isSubdomainValid
                  }
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create Restaurant'}
                </Button>

                <p className="text-xs text-muted-foreground text-center">
                  We will seed demo categories (Burgers, Sides, Drinks), 6 menu items, and QR codes for tables 1-10.
                </p>
              </div>
            </form>

            <div className="text-center text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link to="/auth/login" className="text-primary hover:underline">
                Sign in
              </Link>
            </div>
          </CardContent>
        </Card>

        <div className="text-center text-xs text-muted-foreground">
          By creating an account, you agree to our Terms of Service and Privacy Policy.
        </div>
      </div>
    </div>
  );
}
