import { Link } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BackButton } from '@/components/BackButton';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useTenantStore } from '@/stores/tenantStore';
import { buildPublicTableUrl, useTenantHref } from '@/lib/urls';
import { fetchTables, generateTableQr, type RestaurantTable } from '@/lib/api/tables';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Eye,
  MapPin,
  Printer,
  QrCode,
  RefreshCcw,
  Sparkles,
  Table as TableIcon,
  Lightbulb,
} from 'lucide-react';

type GeneratedAssets = {
  svg: string;
  pngDataUrl: string;
  deepLink: string;
};

const statusBadgeVariant = (status?: RestaurantTable['status']) => {
  switch (status) {
    case 'OCCUPIED':
      return 'destructive';
    case 'RESERVED':
      return 'secondary';
    default:
      return 'outline';
  }
};

const statusLabel = (status?: RestaurantTable['status']) => {
  if (!status) {
    return 'Available';
  }
  switch (status) {
    case 'OCCUPIED':
      return 'In Use';
    case 'RESERVED':
      return 'Reserved';
    default:
      return 'Available';
  }
};

const QRCodesPage = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const activeRestaurantId = useTenantStore((state) => state.activeRestaurantId);
  const activeSubdomain = useTenantStore((state) => state.activeSubdomain);
  const restaurantName = useTenantStore((state) => state.activeRestaurantName) ?? 'Your Restaurant';
  const backHref = useTenantHref('dashboard');
  const isRestaurantSelected = Boolean(activeRestaurantId);

  const tablesQuery = useQuery({
    queryKey: ['tables', { restaurantId: activeRestaurantId }],
    queryFn: ({ signal }) => fetchTables(signal),
    enabled: isRestaurantSelected,
  });

  const tables = tablesQuery.data?.tables ?? [];

  const [generatedAssets, setGeneratedAssets] = useState<Record<string, GeneratedAssets>>({});
  const [copiedTableId, setCopiedTableId] = useState<string | null>(null);
  const [generatingTableId, setGeneratingTableId] = useState<string | null>(null);
  const [isBulkGenerating, setIsBulkGenerating] = useState(false);

  useEffect(() => {
    if (!activeRestaurantId) {
      return;
    }

    const channel = supabase
      .channel(`tables-${activeRestaurantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'restaurant_tables',
          filter: `restaurant_id=eq.${activeRestaurantId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['tables'] });
          queryClient.invalidateQueries({ queryKey: ['tables', { restaurantId: activeRestaurantId }] });
          if (import.meta.env?.DEV) {
            console.debug('[QRCodesPage] realtime table update received');
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeRestaurantId, queryClient]);

  useEffect(() => {
    if (!copiedTableId) {
      return;
    }
    const timeout = window.setTimeout(() => setCopiedTableId(null), 2000);
    return () => window.clearTimeout(timeout);
  }, [copiedTableId]);

  const summary = useMemo(() => {
    const total = tables.length;
    const occupied = tables.filter((table) => table.status === 'OCCUPIED').length;
    const reserved = tables.filter((table) => table.status === 'RESERVED').length;
    const availableRaw = total - occupied - reserved;
    const available = availableRaw < 0 ? 0 : availableRaw;

    return { total, occupied, reserved, available };
  }, [tables]);

  const ensureAssets = useCallback(
    async (table: RestaurantTable): Promise<GeneratedAssets> => {
      const existing = generatedAssets[table.id];
      if (existing) {
        return existing;
      }

      const response = await generateTableQr(table.id);
      const assets: GeneratedAssets = {
        svg: response.assets.svg,
        pngDataUrl: response.assets.pngDataUrl,
        deepLink: response.table.deepLink,
      };

      setGeneratedAssets((prev) => ({ ...prev, [table.id]: assets }));
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      queryClient.invalidateQueries({ queryKey: ['tables', { restaurantId: activeRestaurantId }] });
      if (import.meta.env?.DEV) {
        console.debug('[QRCodesPage] QR assets regenerated for table', table.id);
      }
      return assets;
    },
    [activeRestaurantId, generatedAssets, queryClient]
  );

  const handleCopyLink = useCallback(
    async (table: RestaurantTable) => {
      if (!activeSubdomain) {
        toast({
          title: 'Select a restaurant',
          description: 'Choose a restaurant to copy deep links.',
          variant: 'destructive',
        });
        return;
      }

      const url = buildPublicTableUrl({ subdomain: activeSubdomain, qrCodeSlug: table.qrCodeSlug, demo: false });

      try {
        await navigator.clipboard.writeText(url);
        setCopiedTableId(table.id);
        toast({
          title: 'Link copied',
          description: 'Public ordering link copied to clipboard.',
        });
      } catch (error) {
        console.error('Failed to copy link', error);
        toast({
          title: 'Unable to copy',
          description: 'Copy the link manually.',
          variant: 'destructive',
        });
      }
    },
    [activeSubdomain, toast]
  );

  const handlePreview = useCallback(
    (table: RestaurantTable) => {
      if (!activeSubdomain) {
        toast({
          title: 'Select a restaurant',
          description: 'Choose a restaurant to preview customer links.',
          variant: 'destructive',
        });
        return;
      }

      const url = buildPublicTableUrl({ subdomain: activeSubdomain, qrCodeSlug: table.qrCodeSlug, demo: false });
      window.open(url, '_blank', 'noopener');
    },
    [activeSubdomain, toast]
  );

  const handleGenerate = useCallback(
    async (table: RestaurantTable) => {
      try {
        setGeneratingTableId(table.id);
        const assets = await ensureAssets(table);
        toast({
          title: 'QR ready',
          description: assets.deepLink,
        });
      } catch (error) {
        console.error('Failed to generate QR', error);
        toast({
          title: 'Unable to generate QR',
          description: error instanceof Error ? error.message : 'Please try again.',
          variant: 'destructive',
        });
      } finally {
        setGeneratingTableId(null);
      }
    },
    [ensureAssets, toast]
  );

  const handleDownload = useCallback(
    async (table: RestaurantTable) => {
      try {
        const assets = await ensureAssets(table);
        if (!assets?.pngDataUrl) {
          throw new Error('QR image unavailable');
        }

        const link = document.createElement('a');
        link.href = assets.pngDataUrl;
        link.download = `${table.tableNumber ?? table.qrCodeSlug}-qr.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (error) {
        console.error('Failed to download QR', error);
        toast({
          title: 'Unable to download',
          description: error instanceof Error ? error.message : 'Please try again.',
          variant: 'destructive',
        });
      }
    },
    [ensureAssets, toast]
  );

  const handleDownloadAll = useCallback(async () => {
    if (!tables.length) {
      return;
    }

    setIsBulkGenerating(true);
    try {
      for (const table of tables) {
        const assets = await ensureAssets(table);
        if (!assets?.pngDataUrl) {
          continue;
        }
        const link = document.createElement('a');
        link.href = assets.pngDataUrl;
        link.download = `${table.tableNumber ?? table.qrCodeSlug}-qr.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        await new Promise((resolve) => window.setTimeout(resolve, 120));
      }

      toast({
        title: 'Downloads started',
        description: 'Check your downloads folder for QR images.',
      });
    } catch (error) {
      console.error('Failed to download all QRs', error);
      toast({
        title: 'Unable to download all',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsBulkGenerating(false);
    }
  }, [ensureAssets, tables, toast]);

  const handlePrintAll = useCallback(async () => {
    if (!tables.length) {
      return;
    }

    setIsBulkGenerating(true);
    try {
      const assetsList: Array<{ table: RestaurantTable; assets: GeneratedAssets }> = [];

      for (const table of tables) {
        const assets = await ensureAssets(table);
        assetsList.push({ table, assets });
      }

      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        throw new Error('Pop-up blocked. Allow pop-ups to print QR codes.');
      }

      const content = assetsList
        .map(({ table, assets }) => {
          const deepLink = assets.deepLink ?? (activeSubdomain ? buildPublicTableUrl({ subdomain: activeSubdomain, qrCodeSlug: table.qrCodeSlug, demo: false }) : '');
          return `
            <div style="page-break-inside: avoid; margin-bottom: 40px; text-align: center;">
              <h2 style="margin-bottom: 20px;">Table ${table.tableNumber ?? table.qrCodeSlug}</h2>
              <img
                src="${assets.pngDataUrl}"
                alt="QR Code for ${table.tableNumber ?? table.qrCodeSlug}"
                style="border: 2px solid #ccc; padding: 10px;"
              />
              <p style="margin-top: 15px; font-size: 14px; color: #666;">
                Scan to order from ${restaurantName}
              </p>
              <p style="margin-top: 5px; font-size: 12px; color: #999; word-break: break-all;">
                ${deepLink}
              </p>
            </div>
          `;
        })
        .join('');

      printWindow.document.write(`
        <html>
          <head>
            <title>QR Codes - ${restaurantName}</title>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; }
              @media print {
                body { margin: 0; }
                .no-print { display: none; }
              }
            </style>
          </head>
          <body>
            <h1 style="text-align: center; margin-bottom: 40px;">QR Codes for ${restaurantName}</h1>
            ${content}
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    } catch (error) {
      console.error('Failed to print QRs', error);
      toast({
        title: 'Unable to print',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsBulkGenerating(false);
    }
  }, [ensureAssets, tables, restaurantName, activeSubdomain, toast]);

  const handleRefresh = useCallback(() => {
    if (!activeRestaurantId) {
      return;
    }

    queryClient.invalidateQueries({ queryKey: ['tables'] });
    queryClient.invalidateQueries({ queryKey: ['tables', { restaurantId: activeRestaurantId }] });
    if (import.meta.env?.DEV) {
      console.debug('[QRCodesPage] manual refresh requested');
    }
  }, [activeRestaurantId, queryClient]);  if (!isRestaurantSelected) {
    return (
      <div className="min-h-screen bg-white p-6">
        <div className="max-w-3xl mx-auto py-20">
          <Card className="shadow-xl">
            <CardHeader className="space-y-2 text-center">
              <CardTitle className="text-2xl font-semibold text-gray-900">Select a restaurant to manage QR codes</CardTitle>
              <CardDescription className="text-gray-600">
                Choose a restaurant from the switcher to access table QR codes. Once selected, this page will refresh automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-3">
              <Button asChild className="rounded-xl px-6">
                <Link to={backHref}>Go to Dashboard</Link>
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                Use the restaurant switcher in the header to pick a different location.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }


  if (tablesQuery.isLoading) {
    return (
      <div className="min-h-screen bg-white p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-6 mb-6">
            <BackButton to={backHref} text="Back to Dashboard" />
            <div>
              <h1 className="text-4xl font-bold text-black flex items-center gap-4">
                <div className="w-12 h-12 bg-orange-500 rounded-2xl flex items-center justify-center shadow-lg">
                  <QrCode className="w-7 h-7 text-white" />
                </div>
                QR Codes
              </h1>
              <p className="text-gray-600 mt-2">Generate and manage QR codes for table ordering</p>
            </div>
          </div>
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <QrCode className="w-8 h-8 text-orange-500 animate-pulse" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Loading QR Codes...</h2>
              <p className="text-gray-600">Please wait while we fetch your tables.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (tablesQuery.isError) {
    return (
      <div className="min-h-screen bg-white p-6">
        <div className="max-w-3xl mx-auto py-20">
          <Card className="shadow-xl">
            <CardHeader className="space-y-2 text-center">
              <CardTitle className="text-2xl font-semibold text-gray-900">Unable to load QR codes</CardTitle>
              <CardDescription className="text-gray-600">{errorMessage}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-3">
              <Button onClick={handleRefresh} disabled={tablesQuery.isFetching} className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl px-6">
                Try Again
              </Button>
              <p className="text-xs text-muted-foreground">Ensure a restaurant is selected in the header switcher.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const lastUpdated = tablesQuery.dataUpdatedAt
    ? new Date(tablesQuery.dataUpdatedAt).toLocaleTimeString()
    : 'Just now';

  return (
    <div className="min-h-screen bg-white p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="flex items-center gap-6">
            <BackButton to={backHref} text="Back to Dashboard" />
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-4xl font-bold text-gray-900 flex items-center gap-3">
                  <div className="w-12 h-12 bg-orange-500 rounded-2xl flex items-center justify-center shadow-lg">
                    <QrCode className="w-7 h-7 text-white" />
                  </div>
                  QR Codes
                </h1>
                <Badge variant="secondary" className="rounded-full px-3 py-1 text-xs">
                  Realtime sync on
                </Badge>
              </div>
              <p className="text-gray-600 mt-2">
                Generate, print, and share table ordering QR codes for {restaurantName}
              </p>
              <p className="text-xs text-gray-400 mt-1">Last updated {lastUpdated}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className="border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl"
              onClick={handleRefresh}
              disabled={tablesQuery.isFetching}
            >
              <RefreshCcw className="w-4 h-4 mr-2" />
              Refresh
            </Button>
            <Button
              className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl"
              onClick={handleDownloadAll}
              disabled={isBulkGenerating}
            >
              <Download className="w-4 h-4 mr-2" />
              Download All
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card className="bg-gray-900 text-white shadow-xl border-0 rounded-2xl">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="uppercase text-xs tracking-widest text-gray-400">Active QR Codes</span>
                <Sparkles className="w-5 h-5 text-orange-400" />
              </div>
              <div className="text-4xl font-semibold">{summary.total}</div>
              <p className="text-sm text-gray-400">Total tables with QR enablement</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg rounded-2xl">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="uppercase text-xs tracking-widest text-gray-500">In Use Now</span>
                <ArrowUpRight className="w-5 h-5 text-green-500" />
              </div>
              <div className="text-3xl font-semibold text-gray-900">{summary.occupied}</div>
              <p className="text-sm text-gray-500">Tables currently seated</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg rounded-2xl">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="uppercase text-xs tracking-widest text-gray-500">Available</span>
                <TableIcon className="w-5 h-5 text-blue-500" />
              </div>
              <div className="text-3xl font-semibold text-gray-900">{summary.available}</div>
              <p className="text-sm text-gray-500">Ready for new guests</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg rounded-2xl">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="uppercase text-xs tracking-widest text-gray-500">Reservations</span>
                <MapPin className="w-5 h-5 text-purple-500" />
              </div>
              <div className="text-3xl font-semibold text-gray-900">{summary.reserved}</div>
              <p className="text-sm text-gray-500">Upcoming arrivals</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-0 shadow-xl rounded-2xl bg-gradient-to-r from-orange-50 to-amber-50">
          <CardHeader className="flex flex-col gap-2">
            <CardTitle className="text-2xl font-semibold text-gray-900 flex items-center gap-3">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow">
                <QrCode className="w-5 h-5 text-orange-500" />
              </div>
              Generate &amp; Manage QRs
            </CardTitle>
            <CardDescription className="text-gray-600">
              Use these quick actions to keep your QR codes fresh and accessible.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white border border-orange-100 shadow-sm p-5">
              <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center mb-3">
                <Printer className="w-6 h-6 text-orange-500" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Print All QR Codes</h3>
              <p className="text-sm text-gray-600 mb-4">Print a full pack of QR codes in a single step.</p>
              <Button
                size="sm"
                className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-xl"
                onClick={handlePrintAll}
                disabled={isBulkGenerating}
              >
                Print QR Codes
              </Button>
            </div>

            <div className="rounded-2xl bg-white border border-orange-100 shadow-sm p-5">
              <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center mb-3">
                <Download className="w-6 h-6 text-orange-500" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Download Package</h3>
              <p className="text-sm text-gray-600 mb-4">Grab a zip-ready set of PNG files for every table.</p>
              <Button
                variant="outline"
                size="sm"
                className="w-full border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl"
                onClick={handleDownloadAll}
                disabled={isBulkGenerating}
              >
                Download All
              </Button>
            </div>

            <div className="rounded-2xl bg-white border border-orange-100 shadow-sm p-5">
              <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center mb-3">
                <Eye className="w-6 h-6 text-orange-500" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Customer Preview</h3>
              <p className="text-sm text-gray-600 mb-4">Open the guest-facing flow in a new tab instantly.</p>
              <Button
                variant="outline"
                size="sm"
                className="w-full border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl"
                onClick={() => tables[0] && handlePreview(tables[0])}
                disabled={!tables.length}
              >
                Preview Menu
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-xl rounded-2xl">
          <CardHeader className="bg-gradient-to-r from-gray-50 to-orange-50 rounded-t-2xl">
            <CardTitle className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <div className="w-8 h-8 bg-orange-500/20 rounded-lg flex items-center justify-center">
                <TableIcon className="w-5 h-5 text-orange-500" />
              </div>
              Table QR Inventory
            </CardTitle>
            <CardDescription className="text-gray-600">
              Track each table&apos;s QR code, download assets, and share deep links.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            {tables.length === 0 ? (
              <div className="text-center py-16">
                <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <QrCode className="w-8 h-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No tables yet</h3>
                <p className="text-sm text-gray-600 max-w-md mx-auto">
                  Create tables in the Tables page to generate QR codes for ordering.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {tables.map((table) => {
                  const assets = generatedAssets[table.id];
                  const tableLabel = table.tableNumber ?? table.qrCodeSlug;
                  const deepLink =
                    assets?.deepLink ??
                    (activeSubdomain ? buildPublicTableUrl({ subdomain: activeSubdomain, qrCodeSlug: table.qrCodeSlug, demo: false }) : '');

                  return (
                    <Card key={table.id} className="border border-gray-200 shadow-lg hover:shadow-xl transition-shadow rounded-2xl">
                      <CardHeader>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <CardTitle className="flex items-center gap-2">
                              <QrCode className="w-5 h-5 text-orange-500" />
                              Table {tableLabel}
                            </CardTitle>
                            <CardDescription className="flex items-center gap-1 mt-1">
                              <MapPin className="w-4 h-4" />
                              {table.location ?? 'Dine-in service'}
                            </CardDescription>
                          </div>
                          <Badge variant={statusBadgeVariant(table.status)} className="rounded-full">
                            {statusLabel(table.status)}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex justify-center">
                          {assets?.pngDataUrl ? (
                            <img
                              src={assets.pngDataUrl}
                              alt={`QR Code for table ${tableLabel}`}
                              className="w-40 h-40 border border-border rounded-lg"
                            />
                          ) : (
                            <div className="w-40 h-40 border border-dashed border-border rounded-lg flex items-center justify-center text-muted-foreground bg-muted/40">
                              <QrCode className="w-10 h-10" />
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          <p className="text-xs text-muted-foreground font-mono break-all bg-muted/60 border border-border rounded-lg p-2">
                            {deepLink || 'Generate to view deep link'}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl"
                            onClick={() => handleCopyLink(table)}
                          >
                            {copiedTableId === table.id ? (
                              <>
                                <Check className="w-4 h-4 mr-1" />
                                Copied!
                              </>
                            ) : (
                              <>
                                <Copy className="w-4 h-4 mr-1" />
                                Copy Link
                              </>
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl"
                            onClick={() => handlePreview(table)}
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            Preview
                          </Button>
                        </div>

                        <Button
                          onClick={() => handleDownload(table)}
                          size="sm"
                          className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-semibold"
                        >
                          <Download className="w-4 h-4 mr-2" />
                          Download QR
                        </Button>
                        <Button
                          onClick={() => handleGenerate(table)}
                          size="sm"
                          variant="secondary"
                          className="w-full rounded-xl"
                          disabled={generatingTableId === table.id}
                        >
                          <Sparkles className="w-4 h-4 mr-2" />
                          {generatingTableId === table.id ? 'Generating...' : 'Generate QR'}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="mt-6 bg-orange-50 border-orange-200 rounded-2xl">
          <CardContent className="p-8">
            <div className="flex items-start gap-4">
              <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                <Lightbulb className="w-5 h-5 text-orange-500" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">Pro Tips for QR Code Placement</h3>
                <div className="text-sm text-gray-700 space-y-1">
                  <p>&bull; Place QR codes at eye level on each table for easy scanning.</p>
                  <p>&bull; Use table tents or laminated cards to protect the codes.</p>
                  <p>&bull; Add a short instruction: "Scan to view menu &amp; order".</p>
                  <p>&bull; Test each QR code after printing to ensure it works correctly.</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default QRCodesPage;











