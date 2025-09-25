import { ChangeEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BackButton } from '@/components/BackButton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { formatTimestamp, safeDate } from '@/lib/utils';
import { useTenantHref, tenantPath } from '@/lib/urls';
import { useTenantSlug, useTenantStore } from '@/stores/tenantStore';
import { fetchPayments, exportPaymentsCsv, type PaymentRecord } from '@/lib/api/payments';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Download,
  FileDown,
  Globe,
  PieChart,
  RefreshCcw,
  Shield,
  Sparkles,
  Star,
  TrendingUp,
  Wallet,
  XCircle,
  Smartphone as Phone,
  Zap,
} from 'lucide-react';

const formatCurrency = (cents: number, currency: string) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format((cents ?? 0) / 100);

const formatPercent = (value: number) => `${value.toFixed(1)}%`;

const formatRelativeTime = (iso?: string) => {
  if (!iso) {
    return '—';
  }

  const date = new Date(iso);
  if (!safeDate(date)) {
    return '—';
  }

  const value = date.getTime();
  const diffMs = Date.now() - value;
  const diffMinutes = Math.floor(diffMs / 60000);
  if (diffMinutes < 1) {
    return 'Just now';
  }
  if (diffMinutes < 60) {
    return diffMinutes + ' min ago';
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return diffHours + ' hr' + (diffHours === 1 ? '' : 's') + ' ago';
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return diffDays + ' day' + (diffDays === 1 ? '' : 's') + ' ago';
  }

  return formatTimestamp(date);
};

const createDefaultDateRange = () => {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - 6);
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
};

const renderStatusBadge = (status: PaymentRecord['status']) => {
  switch (status) {
    case 'completed':
      return (
        <Badge className="bg-emerald-100 text-emerald-700 border-none rounded-full px-3 py-1 flex items-center gap-1">
          <CheckCircle2 className="w-4 h-4" />
          Completed
        </Badge>
      );
    case 'pending':
      return (
        <Badge className="bg-amber-100 text-amber-700 border-none rounded-full px-3 py-1 flex items-center gap-1">
          <Clock className="w-4 h-4" />
          Pending
        </Badge>
      );
    case 'failed':
      return (
        <Badge className="bg-rose-100 text-rose-700 border-none rounded-full px-3 py-1 flex items-center gap-1">
          <XCircle className="w-4 h-4" />
          Failed
        </Badge>
      );
    case 'refunded':
    case 'voided':
      return (
        <Badge className="bg-slate-100 text-slate-700 border-none rounded-full px-3 py-1 flex items-center gap-1">
          <ArrowDownRight className="w-4 h-4" />
          Refunded
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="rounded-full px-3 py-1">
          {status}
        </Badge>
      );
  }
};

const renderMethod = (method: string) => {
  const normalized = method.toLowerCase();
  let icon = <CreditCard className="w-4 h-4 text-gray-500" />;

  if (normalized.includes('apple')) {
    icon = <Phone className="w-4 h-4 text-gray-500" />;
  } else if (normalized.includes('google')) {
    icon = <Globe className="w-4 h-4 text-gray-500" />;
  } else if (normalized.includes('wallet')) {
    icon = <Wallet className="w-4 h-4 text-gray-500" />;
  } else if (normalized.includes('cash')) {
    icon = <Shield className="w-4 h-4 text-gray-500" />;
  } else if (normalized.includes('crypto') || normalized.includes('bitcoin')) {
    icon = <Zap className="w-4 h-4 text-gray-500" />;
  } else if (normalized.includes('bank') || normalized.includes('transfer')) {
    icon = <Globe className="w-4 h-4 text-gray-500" />;
  }

  return (
    <div className="flex items-center gap-2 text-sm text-gray-700">
      {icon}
      <span className="font-medium text-gray-900">{method}</span>
    </div>
  );
};

const renderRating = (rating?: number | null) => {
  if (!rating || rating <= 0) {
    return <span className="text-gray-400 text-sm">-</span>;
  }

  const rounded = Math.max(0, Math.min(5, Math.round(rating)));

  return (
    <div className="flex items-center gap-1">
      {[...Array(5)].map((_, index) => (
        <Star
          key={index}
          className={`w-4 h-4 ${index < rounded ? 'text-yellow-400 fill-current' : 'text-gray-300'}`}
        />
      ))}
      <span className="text-sm font-medium text-gray-700 ml-1">{rating.toFixed(1)}</span>
    </div>
  );
};

const PaymentsPage = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const tenantSlug = useTenantSlug();
  const backHref = useTenantHref('dashboard');
  const activeRestaurantId = useTenantStore((state) => state.activeRestaurantId);
  const buildTenantHref = useCallback(
    (page: string) => tenantPath(tenantSlug ?? undefined, page),
    [tenantSlug]
  );
  const [dateRange, setDateRange] = useState(createDefaultDateRange);
  const [isExporting, setIsExporting] = useState(false);

  const paymentsQuery = useQuery({
    queryKey: ['payments', 'list', dateRange],
    queryFn: ({ signal }) =>
      fetchPayments({
        from: dateRange.from || undefined,
        to: dateRange.to || undefined,
      }, signal),
  });

  const payments = paymentsQuery.data?.payments ?? paymentsQuery.data?.data ?? [];
  const currency = payments[0]?.currency ?? 'USD';

  const summary = useMemo(() => {
    const source = paymentsQuery.data?.summary;
    const totalAmountCents =
      source?.totalAmountCents ?? payments.reduce((sum, payment) => sum + (payment.amountCents ?? 0), 0);
    const totalTipCents =
      source?.totalTipCents ?? payments.reduce((sum, payment) => sum + (payment.tipCents ?? 0), 0);
    const totalCount = source?.totalCount ?? payments.length;
    const refundedCount =
      source?.refundedCount ?? payments.filter((payment) => payment.status === 'refunded' || payment.status === 'voided').length;
    const refundedAmountCents =
      source?.refundedAmountCents ??
      payments
        .filter((payment) => payment.status === 'refunded' || payment.status === 'voided')
        .reduce((sum, payment) => sum + (payment.amountCents ?? 0), 0);
    const completedCount = payments.filter((payment) => payment.status === 'completed').length;

    const successRate = totalCount ? (completedCount / totalCount) * 100 : 0;
    const averageTicketCents = totalCount ? Math.round(totalAmountCents / totalCount) : 0;

    return {
      totalAmountCents,
      totalTipCents,
      totalCount,
      refundedCount,
      refundedAmountCents,
      successRate,
      averageTicketCents,
    };
  }, [paymentsQuery.data, payments]);

  useEffect(() => {
    if (!activeRestaurantId) {
      return;
    }

    const channel = supabase
      .channel(`payments-live-${activeRestaurantId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'payments', filter: `restaurant_id=eq.${activeRestaurantId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['payments', 'list'] });
          queryClient.invalidateQueries({ queryKey: ['reports', 'sales'] });
          if (import.meta.env?.DEV) {
            console.debug('[PaymentsPage] realtime payment change detected');
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeRestaurantId, queryClient]);

  const handleDateChange = useCallback(
    (key: 'from' | 'to') =>
      (event: ChangeEvent<HTMLInputElement>) => {
        const value = event.target.value;
        setDateRange((prev) => ({ ...prev, [key]: value }));
      },
    []
  );

  const handleRefresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['payments', 'list'] });
    queryClient.invalidateQueries({ queryKey: ['reports', 'sales'] });
  }, [queryClient]);

  const handleExportCsv = useCallback(async () => {
    try {
      setIsExporting(true);
      const blob = await exportPaymentsCsv({
        from: dateRange.from || undefined,
        to: dateRange.to || undefined,
      });

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `payments-${dateRange.from || 'all'}-to-${dateRange.to || 'today'}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      toast({
        title: 'Export started',
        description: 'Check your downloads folder for payments.csv.',
      });
    } catch (error) {
      console.error('CSV export failed', error);
      toast({
        title: 'Unable to export payments',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsExporting(false);
    }
  }, [dateRange.from, dateRange.to, toast]);

  const lastUpdated = paymentsQuery.dataUpdatedAt
    ? new Date(paymentsQuery.dataUpdatedAt).toLocaleTimeString()
    : 'Just now';

  if (paymentsQuery.isLoading) {
    return (
      <div className="min-h-screen bg-white p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-6 mb-6">
            <BackButton to={backHref} text="Back to Dashboard" />
            <div>
              <h1 className="text-4xl font-bold text-black flex items-center gap-4">
                <div className="w-12 h-12 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-lg">
                  <CreditCard className="w-7 h-7 text-white" />
                </div>
                Payments
              </h1>
              <p className="text-gray-600 mt-2">Loading live payment data...</p>
            </div>
          </div>
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="w-16 h-16 bg-emerald-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Sparkles className="w-8 h-8 text-emerald-500 animate-pulse" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Syncing payments...</h2>
              <p className="text-gray-600">Please wait while we connect to your payment provider.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (paymentsQuery.isError) {
    return (
      <div className="min-h-screen bg-white p-6">
        <div className="max-w-3xl mx-auto py-20">
          <Card className="shadow-xl">
            <CardHeader className="space-y-2 text-center">
              <CardTitle className="text-2xl font-semibold text-gray-900">Unable to load payments</CardTitle>
              <CardDescription className="text-gray-600">
                We could not reach the payments API. Please retry || verify your network connection.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-3">
              <Button onClick={handleRefresh} className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl px-6">
                Try Again
              </Button>
              <p className="text-xs text-muted-foreground">Payments will resume syncing automatically once available.</p>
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
            <BackButton to={backHref} text="Back to Dashboard" />
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-4xl font-bold text-gray-900 flex items-center gap-3">
                  <div className="w-12 h-12 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-lg">
                    <CreditCard className="w-7 h-7 text-white" />
                  </div>
                  Payments
                </h1>
                <Badge variant="secondary" className="rounded-full px-3 py-1 text-xs">
                  Realtime sync on
                </Badge>
              </div>
              <p className="text-gray-600 mt-2">
                Monitor every settlement, tip, and refund across your restaurant.
              </p>
              <p className="text-xs text-gray-400 mt-1">Last updated {lastUpdated}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-2">
              <Label htmlFor="payments-from" className="text-xs uppercase text-gray-500 tracking-wide">
                From
              </Label>
              <Input
                id="payments-from"
                type="date"
                value={dateRange.from}
                onChange={handleDateChange('from')}
                className="rounded-xl border-gray-200"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="payments-to" className="text-xs uppercase text-gray-500 tracking-wide">
                To
              </Label>
              <Input
                id="payments-to"
                type="date"
                value={dateRange.to}
                onChange={handleDateChange('to')}
                className="rounded-xl border-gray-200"
              />
            </div>
            <Button
              variant="outline"
              className="border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl self-end"
              onClick={handleRefresh}
              disabled={paymentsQuery.isFetching}
            >
              <RefreshCcw className="w-4 h-4 mr-2" />
              Refresh
            </Button>
            <Button
              className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl self-end"
              onClick={handleExportCsv}
              disabled={isExporting}
            >
              <FileDown className="w-4 h-4 mr-2" />
              {isExporting ? 'Exporting...' : 'Export CSV'}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card className="bg-gray-900 text-white shadow-xl rounded-2xl border-0">
            <CardContent className="p-6 space-y-3">
              <span className="uppercase text-xs tracking-widest text-gray-400">Total Revenue</span>
              <div className="text-4xl font-semibold">{formatCurrency(summary.totalAmountCents, currency)}</div>
              <p className="text-sm text-gray-400">Across {summary.totalCount} transactions</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg rounded-2xl">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="uppercase text-xs tracking-widest text-gray-500">Average Ticket</span>
                <TrendingUp className="w-5 h-5 text-emerald-500" />
              </div>
              <div className="text-3xl font-semibold text-gray-900">{formatCurrency(summary.averageTicketCents, currency)}</div>
              <p className="text-sm text-gray-500">Per completed transaction</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg rounded-2xl">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="uppercase text-xs tracking-widest text-gray-500">Success Rate</span>
                <BarChart3 className="w-5 h-5 text-sky-500" />
              </div>
              <div className="text-3xl font-semibold text-gray-900">{formatPercent(summary.successRate)}</div>
              <p className="text-sm text-gray-500">Completed transactions vs total</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg rounded-2xl">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="uppercase text-xs tracking-widest text-gray-500">Tip Volume</span>
                <Crown className="w-5 h-5 text-amber-500" />
              </div>
              <div className="text-3xl font-semibold text-gray-900">{formatCurrency(summary.totalTipCents, currency)}</div>
              <p className="text-sm text-gray-500">Guest tips collected</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-0 shadow-xl rounded-2xl bg-gradient-to-r from-emerald-50 to-white">
          <CardHeader className="flex flex-col gap-2">
            <CardTitle className="text-2xl font-semibold text-gray-900 flex items-center gap-3">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow">
                <Download className="w-5 h-5 text-emerald-500" />
              </div>
              Quick Settlement Actions
            </CardTitle>
            <CardDescription className="text-gray-600">
              Export payouts, audit settlements, and monitor refund exposure in a single view.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white border border-emerald-100 shadow-sm p-5">
              <div className="w-12 h-12 bg-emerald-100 rounded-2xl flex items-center justify-center mb-3">
                <PieChart className="w-6 h-6 text-emerald-500" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Export Settlements</h3>
              <p className="text-sm text-gray-600 mb-4">Download a payments CSV filtered by the date range above.</p>
              <Button
                variant="outline"
                size="sm"
                className="w-full border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl"
                onClick={handleExportCsv}
                disabled={isExporting}
              >
                <FileDown className="w-4 h-4 mr-2" />
                {isExporting ? 'Preparing...' : 'Export CSV'}
              </Button>
            </div>

            <div className="rounded-2xl bg-white border border-emerald-100 shadow-sm p-5">
              <div className="w-12 h-12 bg-emerald-100 rounded-2xl flex items-center justify-center mb-3">
                <Shield className="w-6 h-6 text-emerald-500" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Track Refunds</h3>
              <p className="text-sm text-gray-600 mb-4">{summary.refundedCount} refunds totaling {formatCurrency(summary.refundedAmountCents, currency)}.</p>
              <div className="text-xs text-gray-500">
                <span className="font-semibold text-gray-800">Tip:</span> Export and share with finance weekly.
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-emerald-100 shadow-sm p-5">
              <div className="w-12 h-12 bg-emerald-100 rounded-2xl flex items-center justify-center mb-3">
                <ArrowUpRight className="w-6 h-6 text-emerald-500" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Review Payouts</h3>
              <p className="text-sm text-gray-600 mb-4">Ensure payout schedule aligns with provider settlements.</p>
              <Button
                variant="secondary"
                size="sm"
                className="w-full rounded-xl"
                onClick={handleRefresh}
              >
                <RefreshCcw className="w-4 h-4 mr-2" />
                Refresh data
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-xl rounded-2xl">
          <CardHeader className="bg-gradient-to-r from-emerald-50 to-white rounded-t-2xl">
            <CardTitle className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <div className="w-8 h-8 bg-emerald-500/20 rounded-lg flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-emerald-500" />
              </div>
              Recent Payments
            </CardTitle>
            <CardDescription className="text-gray-600">
              Latest payment activity for the selected timeframe
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {payments.length === 0 ? (
              <div className="py-16 text-center">
                <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <CreditCard className="w-8 h-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No payments found</h3>
                <p className="text-sm text-gray-600">Adjust the date range || check back once new orders arrive.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="text-left p-4 font-semibold text-gray-900">Order</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Customer</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Amount</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Method</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Status</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Time</th>
                      <th className="text-left p-4 font-semibold text-gray-900">Rating</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((payment) => {
                      const paymentHref = buildTenantHref(`orders/${payment.orderId}`);
                      const tipDisplay = payment.tipCents ? formatCurrency(payment.tipCents, currency) : '-';
                      const rating = payment.customerRating ?? null;
                      const relativeTime = formatRelativeTime(payment.createdAt);

                      return (
                        <tr key={payment.id} className="border-b last:border-b-0 hover:bg-gray-50 transition-colors">
                          <td className="p-4">
                            <Link
                              to={paymentHref}
                              className="font-semibold text-gray-900 flex items-center gap-2 hover:text-emerald-600 transition-colors"
                            >
                              <ArrowUpRight className="w-4 h-4 text-emerald-600" />
                              #{payment.orderId}
                            </Link>
                            <div className="text-xs text-gray-500">Tip: {tipDisplay}</div>
                            <div className="text-xs text-gray-400">Payment ID {payment.id.slice(0, 8)}...</div>
                          </td>
                          <td className="p-4">
                            <div className="font-medium text-gray-900">{payment.customerName ?? 'Guest'}</div>
                          </td>
                          <td className="p-4">
                            <div className="font-bold text-gray-900">{formatCurrency(payment.amountCents, currency)}</div>
                          </td>
                          <td className="p-4">{renderMethod(payment.method)}</td>
                          <td className="p-4">{renderStatusBadge(payment.status)}</td>
                          <td className="p-4 text-sm text-gray-600">{relativeTime}</td>
                          <td className="p-4">{renderRating(rating)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-xl rounded-2xl bg-emerald-50">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-emerald-500 rounded-xl flex items-center justify-center flex-shrink-0">
                <Shield className="w-6 h-6 text-white" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-gray-900">Secure, multi-channel payment processing</h3>
                <p className="text-sm text-gray-700 leading-relaxed">
                  Payments are processed through PCI-compliant providers with automatic settlement tracking,
                  instant refunds, and detailed audit trails. Keep finance, service, and operations aligned with
                  real-time data and export-ready reports.
                </p>
                <div className="flex items-center gap-4 mt-3 flex-wrap">
                  <span className="text-xs uppercase tracking-wide text-gray-600 bg-white/60 border border-emerald-200 rounded-full px-3 py-1">
                    Stripe | Cash | Wallet integrations
                  </span>
                  <span className="text-xs uppercase tracking-wide text-gray-600 bg-white/60 border border-emerald-200 rounded-full px-3 py-1">
                    Instant dispute visibility
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default PaymentsPage;
