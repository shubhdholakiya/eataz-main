import { useCallback, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useTenantStore } from '@/stores/tenantStore';
import { fetchTables, generateTableQr, type RestaurantTable } from '@/lib/api/tables';
import { buildPublicTableUrl } from '@/lib/urls';
import { useToast } from '@/hooks/use-toast';
import { Table as TableIcon, Copy, QrCode, Users2, Link2 } from 'lucide-react';

const TablesPage = () => {
  const { activeRestaurantId, activeSubdomain } = useTenantStore();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const tablesQuery = useQuery({
    queryKey: ['tables', { restaurantId: activeRestaurantId }],
    queryFn: ({ signal }) => fetchTables(signal),
    enabled: Boolean(activeRestaurantId),
  });

  const tables = tablesQuery.data?.tables ?? [];

  const copyLink = useCallback(async (table: RestaurantTable) => {
    if (!activeSubdomain) {
      toast({
        title: 'Subdomain unavailable',
        description: 'Select a restaurant to copy deep links.',
        variant: 'destructive',
      });
      return;
    }

    const url = buildPublicTableUrl({ subdomain: activeSubdomain, qrCodeSlug: table.qrCodeSlug });
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'Link copied', description: 'Public ordering link copied to clipboard.' });
    } catch (error) {
      console.error('Failed to copy link', error);
      toast({
        title: 'Unable to copy',
        description: 'Copy the link manually.',
        variant: 'destructive',
      });
    }
  }, [activeSubdomain, toast]);

  const qrMutation = useMutation({
    mutationFn: (tableId: string) => generateTableQr(tableId),
    onSuccess: ({ table }) => {
      toast({ title: 'QR generated', description: `Deep link: ${table.deepLink}` });
      queryClient.invalidateQueries({ queryKey: ['tables'] });
    },
    onError: (error: unknown) => {
      toast({
        title: 'Unable to generate QR',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  useEffect(() => {
    if (!activeRestaurantId) {
      return;
    }

    const channel = supabase
      .channel(`tables-${activeRestaurantId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'restaurant_tables',
        filter: `restaurant_id=eq.${activeRestaurantId}`,
      }, () => {
        console.debug('[TablesPage] realtime update received');
        queryClient.invalidateQueries({ queryKey: ['tables'] });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeRestaurantId, queryClient]);

  const statusBadge = (status?: RestaurantTable['status']) => {
    switch (status) {
      case 'OCCUPIED':
        return <Badge variant="destructive">Occupied</Badge>;
      case 'RESERVED':
        return <Badge variant="secondary">Reserved</Badge>;
      default:
        return <Badge variant="outline">Open</Badge>;
    }
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
            <TableIcon className="w-8 h-8 text-primary" />
            Tables & QR Codes
          </h1>
          <p className="text-muted-foreground">Manage dine-in tables and share instant ordering links</p>
        </header>

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users2 className="w-5 h-5 text-primary" />
              Table Overview
            </CardTitle>
            <CardDescription>Real-time view of table status and QR codes</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {tables.length === 0 ? (
              <div className="text-center text-muted-foreground py-10">
                No tables configured yet.
              </div>
            ) : (
              tables.map((table) => (
                <div key={table.id} className="rounded-xl border bg-card p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <h3 className="text-xl font-semibold">Table {table.tableNumber}</h3>
                      {statusBadge(table.status)}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Seats {table.seats ?? '—'} &bull; QR slug {table.qrCodeSlug}
                    </p>
                    {table.lastOrderAt && (
                      <p className="text-xs text-muted-foreground">
                        Last order {new Date(table.lastOrderAt).toLocaleTimeString()}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => copyLink(table)}>
                      <Copy className="w-4 h-4 mr-2" />
                      Copy Deep Link
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => qrMutation.mutate(table.id)}
                      disabled={qrMutation.isPending}
                    >
                      <QrCode className="w-4 h-4 mr-2" />
                      Generate QR
                    </Button>
                    {activeSubdomain && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => window.open(buildPublicTableUrl({ subdomain: activeSubdomain, qrCodeSlug: table.qrCodeSlug }), '_blank')}
                      >
                        <Link2 className="w-4 h-4 mr-2" />
                        Open Menu
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default TablesPage;
