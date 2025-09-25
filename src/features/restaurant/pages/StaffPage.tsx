import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { BackButton } from '@/components/BackButton';
import { supabase } from '@/integrations/supabase/client';
import { formatDate } from '@/lib/utils';
import { useTenantHref } from '@/lib/urls';
import { useTenantStore } from '@/stores/tenantStore';
import { fetchStaff, inviteStaff, updateStaffRole, type StaffMember, type StaffRole } from '@/lib/api/staff';
import {
  ArrowUpRight,
  CheckCircle2,
  Crown,
  Mail,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';

const staffRoles: StaffRole[] = ['OWNER', 'MANAGER', 'STAFF'];

const StaffPage = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const backHref = useTenantHref('settings');
  const activeRestaurantId = useTenantStore((state) => state.activeRestaurantId);

  const staffQuery = useQuery({
    queryKey: ['staff', 'list'],
    queryFn: ({ signal }) => fetchStaff(signal),
  });

  const staff = staffQuery.data?.staff ?? [];

  const inviteMutation = useMutation({
    mutationFn: inviteStaff,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff', 'list'] });
      toast({
        title: 'Invite sent',
        description: 'Staff member will receive an email with next steps.',
      });
    },
    onError: (error: unknown) => {
      console.error('Invite failed', error);
      toast({
        title: 'Unable to send invite',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: StaffRole }) => updateStaffRole(id, { role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff', 'list'] });
      toast({
        title: 'Role updated',
        description: 'Permissions have been refreshed for this team member.',
      });
    },
    onError: (error: unknown) => {
      console.error('Role update failed', error);
      toast({
        title: 'Unable to update role',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  const stats = useMemo(() => {
    const total = staff.length;
    const managers = staff.filter((member) => member.role === 'MANAGER').length;
    const invited = staff.filter((member) => member.status === 'invited').length;
    const lastInvite = staff
      .map((member) => member.invitedAt)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1);

    return { total, managers, invited, lastInvite };
  }, [staff]);

  useEffect(() => {
    if (!activeRestaurantId) {
      return;
    }

    const channel = supabase
      .channel(`staff-live-${activeRestaurantId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'staff', filter: `restaurant_id=eq.${activeRestaurantId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['staff', 'list'] });
          if (import.meta.env?.DEV) {
            console.debug('[StaffPage] realtime staff change detected');
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'staff', filter: `restaurant_id=eq.${activeRestaurantId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['staff', 'list'] });
          if (import.meta.env?.DEV) {
            console.debug('[StaffPage] realtime staff change detected');
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeRestaurantId, queryClient]);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<StaffRole>('STAFF');

  const handleInviteSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!inviteEmail.trim()) {
        toast({
          title: 'Email required',
          description: 'Enter an email address to send an invite.',
          variant: 'destructive',
        });
        return;
      }

      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailPattern.test(inviteEmail.trim())) {
        toast({
          title: 'Invalid email',
          description: 'Provide a valid email address before inviting.',
          variant: 'destructive',
        });
        return;
      }

      inviteMutation.mutate({ email: inviteEmail.trim(), role: inviteRole });
      setInviteEmail('');
    },
    [inviteEmail, inviteRole, inviteMutation, toast]
  );

  const handleRoleChange = useCallback(
    (member: StaffMember, role: StaffRole) => {
      if (member.role === role) {
        return;
      }
      updateRoleMutation.mutate({ id: member.id, role });
    },
    [updateRoleMutation]
  );

  const handleEmailChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setInviteEmail(event.target.value);
  }, []);

  const handleRefresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['staff', 'list'] });
    if (import.meta.env?.DEV) {
      console.debug('[StaffPage] manual refresh requested');
    }
  }, [queryClient]);

  const lastUpdated = staffQuery.dataUpdatedAt
    ? new Date(staffQuery.dataUpdatedAt).toLocaleTimeString()
    : 'Just now';

  if (staffQuery.isLoading) {
    return (
      <div className="min-h-screen bg-white p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-6 mb-6">
            <BackButton to={backHref} text="Back to Settings" />
            <div>
              <h1 className="text-4xl font-bold text-black flex items-center gap-4">
                <div className="w-12 h-12 bg-indigo-500 rounded-2xl flex items-center justify-center shadow-lg">
                  <Users className="w-7 h-7 text-white" />
                </div>
                Staff
              </h1>
              <p className="text-gray-600 mt-2">Loading team members...</p>
            </div>
          </div>
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="w-16 h-16 bg-indigo-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Sparkles className="w-8 h-8 text-indigo-500 animate-pulse" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Syncing staff directory...</h2>
              <p className="text-gray-600">Please hold while we retrieve your team roster.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (staffQuery.isError) {
    return (
      <div className="min-h-screen bg-white p-6">
        <div className="max-w-3xl mx-auto py-20">
          <Card className="shadow-xl">
            <CardHeader className="space-y-2 text-center">
              <CardTitle className="text-2xl font-semibold text-gray-900">Unable to load staff</CardTitle>
              <CardDescription className="text-gray-600">
                We could not reach the staff API. Please retry or verify your connection.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-3">
              <Button onClick={handleRefresh} className="bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl px-6">
                Try Again
              </Button>
              <p className="text-xs text-muted-foreground">Invites and updates will resume automatically once available.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="flex items-center gap-6">
            <BackButton to={backHref} text="Back to Settings" />
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-4xl font-bold text-gray-900 flex items-center gap-3">
                  <div className="w-12 h-12 bg-indigo-500 rounded-2xl flex items-center justify-center shadow-lg">
                    <Users className="w-7 h-7 text-white" />
                  </div>
                  Staff
                </h1>
                <Badge variant="secondary" className="rounded-full px-3 py-1 text-xs">
                  Realtime sync on
                </Badge>
              </div>
              <p className="text-gray-600 mt-2">Manage roles, invite new team members, and monitor access.</p>
              <p className="text-xs text-gray-400 mt-1">Last updated {lastUpdated}</p>
            </div>
          </div>

          <Button
            variant="outline"
            className="border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl"
            onClick={handleRefresh}
            disabled={staffQuery.isFetching}
          >
            <RefreshCcw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card className="bg-gray-900 text-white shadow-xl rounded-2xl border-0">
            <CardContent className="p-6 space-y-3">
              <span className="uppercase text-xs tracking-widest text-gray-400">Team Members</span>
              <div className="text-4xl font-semibold">{stats.total}</div>
              <p className="text-sm text-gray-400">Active users in your restaurant workspace</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg rounded-2xl">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="uppercase text-xs tracking-widest text-gray-500">Managers</span>
                <ShieldCheck className="w-5 h-5 text-indigo-500" />
              </div>
              <div className="text-3xl font-semibold text-gray-900">{stats.managers}</div>
              <p className="text-sm text-gray-500">Full access to operations &amp; reporting</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg rounded-2xl">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="uppercase text-xs tracking-widest text-gray-500">Pending Invites</span>
                <Mail className="w-5 h-5 text-indigo-500" />
              </div>
              <div className="text-3xl font-semibold text-gray-900">{stats.invited}</div>
              <p className="text-sm text-gray-500">Awaiting acceptance</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg rounded-2xl">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="uppercase text-xs tracking-widest text-gray-500">Last Invite</span>
                <Crown className="w-5 h-5 text-indigo-500" />
              </div>
              <div className="text-3xl font-semibold text-gray-900">{formatDate(stats.lastInvite)}</div>
              <p className="text-sm text-gray-500">Most recent team invitation</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-0 shadow-xl rounded-2xl bg-gradient-to-r from-indigo-50 to-white">
          <CardHeader className="flex flex-col gap-2">
            <CardTitle className="text-2xl font-semibold text-gray-900 flex items-center gap-3">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow">
                <UserPlus className="w-5 h-5 text-indigo-500" />
              </div>
              Invite teammates
            </CardTitle>
            <CardDescription className="text-gray-600">
              Send secure invites with role-based access tailored to your operations.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="grid grid-cols-1 md:grid-cols-3 gap-4" onSubmit={handleInviteSubmit}>
              <div className="space-y-2">
                <Label htmlFor="staff-email">Email</Label>
                <Input
                  id="staff-email"
                  type="email"
                  placeholder="team@restaurant.com"
                  value={inviteEmail}
                  onChange={handleEmailChange}
                  className="rounded-xl border-gray-200"
                  disabled={inviteMutation.isPending}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="staff-role">Role</Label>
                <Select value={inviteRole} onValueChange={(value: StaffRole) => setInviteRole(value)} disabled={inviteMutation.isPending}>
                  <SelectTrigger id="staff-role" className="rounded-xl border-gray-200">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {staffRoles.map((role) => (
                      <SelectItem key={role} value={role} className="capitalize">
                        {role.toLowerCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button
                  type="submit"
                  className="w-full bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl"
                  disabled={inviteMutation.isPending}
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  {inviteMutation.isPending ? 'Sending...' : 'Send Invite'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-xl rounded-2xl">
          <CardHeader className="bg-gradient-to-r from-indigo-50 to-white rounded-t-2xl">
            <CardTitle className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <div className="w-8 h-8 bg-indigo-500/20 rounded-lg flex items-center justify-center">
                <Users className="w-5 h-5 text-indigo-500" />
              </div>
              Team directory
            </CardTitle>
            <CardDescription className="text-gray-600">
              Review invites, adjust roles, and keep your team roster up to date.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {staff.length === 0 ? (
              <div className="py-16 text-center">
                <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Users className="w-8 h-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No staff members yet</h3>
                <p className="text-sm text-gray-600">Invite your team to collaborate on orders, menus, and operations.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="text-left p-4 font-semibold text-gray-900">Member</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Role</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Status</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Invited</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staff.map((member) => (
                      <tr key={member.id} className="border-b last:border-b-0 hover:bg-gray-50 transition-colors">
                        <td className="p-4">
                          <div className="font-semibold text-gray-900">{member.email}</div>
                          <div className="text-xs text-gray-500">ID {member.id.slice(0, 8)}...</div>
                        </td>
                        <td className="p-4">
                          <Select
                            defaultValue={member.role}
                            onValueChange={(value: StaffRole) => handleRoleChange(member, value)}
                            disabled={updateRoleMutation.isPending}
                          >
                            <SelectTrigger className="w-40 rounded-lg border-gray-200">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {staffRoles.map((role) => (
                                <SelectItem key={role} value={role} className="capitalize">
                                  {role.toLowerCase()}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="p-4">
                          {member.status === 'invited' ? (
                            <Badge className="bg-amber-100 text-amber-700 border-none rounded-full px-3 py-1 flex items-center gap-1">
                              <Mail className="w-4 h-4" />
                              Invited
                            </Badge>
                          ) : (
                            <Badge className="bg-emerald-100 text-emerald-700 border-none rounded-full px-3 py-1 flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" />
                              Active
                            </Badge>
                          )}
                        </td>
                        <td className="p-4 text-sm text-gray-600">{formatDate(member.invitedAt)}</td>
                        <td className="p-4">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-indigo-600 hover:text-indigo-700 flex items-center gap-2"
                            onClick={() => handleRoleChange(member, member.role)}
                            disabled={updateRoleMutation.isPending}
                          >
                            <ArrowUpRight className="w-4 h-4" />
                            View permissions
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-xl rounded-2xl bg-indigo-50">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-indigo-500 rounded-xl flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-gray-900">Role-based access control</h3>
                <p className="text-sm text-gray-700 leading-relaxed">
                  Owners and managers enjoy full access to reporting, menu configuration, and operations. Staff members
                  are limited to order management, kitchen screens, and table service. Adjust roles anytime to align
                  with real-world responsibilities without disrupting service.
                </p>
                <div className="text-xs uppercase tracking-wide text-gray-600 bg-white/60 border border-indigo-200 rounded-full px-3 py-1 inline-flex">
                  Keep audit logs clean. Update roles instead of sharing passwords.
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StaffPage;
