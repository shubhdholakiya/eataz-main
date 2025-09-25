import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { fetchSalesReport, fetchItemsReport, downloadSalesReportCsv, downloadItemsReportCsv } from '@/lib/api/reports';
import { useToast } from '@/hooks/use-toast';
import { BarChart3, ListOrdered, Download } from 'lucide-react';

const currencyFormatter = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
});

const ReportsPage = () => {
  const { toast } = useToast();
  const today = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);

  const salesQuery = useQuery({
    queryKey: ['reports', 'sales', { from, to }],
    queryFn: ({ signal }) => fetchSalesReport({ from, to }, signal),
  });

  const itemsQuery = useQuery({
    queryKey: ['reports', 'items', { from, to }],
    queryFn: ({ signal }) => fetchItemsReport({ from, to }, signal),
  });

  const handleDownload = async (type: 'sales' | 'items') => {
    try {
      const csv = type === 'sales'
        ? await downloadSalesReportCsv({ from, to })
        : await downloadItemsReportCsv({ from, to });
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = type === 'sales' ? 'sales-report.csv' : 'items-report.csv';
      link.click();
      URL.revokeObjectURL(url);
      toast({ title: 'Export ready', description: 'CSV download started.' });
    } catch (error) {
      toast({
        title: 'Unable to export',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  const summary = salesQuery.data?.summary;
  const series = salesQuery.data?.series ?? [];
  const items = itemsQuery.data?.rows ?? [];

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
            <BarChart3 className="w-8 h-8 text-primary" />
            Reports
          </h1>
          <p className="text-muted-foreground">Understand your sales performance and top items</p>
        </header>

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Date Range</CardTitle>
            <CardDescription>Select the reporting window</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col md:flex-row gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground" htmlFor="from-date">From</label>
              <Input id="from-date" type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-muted-foreground" htmlFor="to-date">To</label>
              <Input id="to-date" type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} />
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="sales" className="space-y-6">
          <TabsList>
            <TabsTrigger value="sales">Sales</TabsTrigger>
            <TabsTrigger value="items">Items</TabsTrigger>
          </TabsList>

          <TabsContent value="sales" className="space-y-6">
            <Card className="card-elevated">
              <CardHeader>
                <CardTitle>Sales Summary</CardTitle>
                <CardDescription>Key metrics for the selected period</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <div className="text-sm text-muted-foreground">Total Orders</div>
                  <div className="text-2xl font-semibold">{summary?.totalOrders ?? 0}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Revenue</div>
                  <div className="text-2xl font-semibold">{currencyFormatter.format((summary?.revenueCents ?? 0) / 100)}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Average Order</div>
                  <div className="text-2xl font-semibold">{currencyFormatter.format((summary?.averageOrderCents ?? 0) / 100)}</div>
                </div>
              </CardContent>
            </Card>

            <Card className="card-elevated">
              <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between">
                <div>
                  <CardTitle>Sales Trend</CardTitle>
                  <CardDescription>Daily breakdown across the selected range</CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={() => handleDownload('sales')}>
                  <Download className="w-4 h-4 mr-2" />
                  Download CSV
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Orders</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {series.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                          No sales data for this period.
                        </TableCell>
                      </TableRow>
                    ) : (
                      series.map((row) => (
                        <TableRow key={row.date}>
                          <TableCell>{new Date(row.date).toLocaleDateString()}</TableCell>
                          <TableCell className="text-right">{row.totalOrders}</TableCell>
                          <TableCell className="text-right">{currencyFormatter.format(row.revenueCents / 100)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="items" className="space-y-6">
            <Card className="card-elevated">
              <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <ListOrdered className="w-5 h-5 text-primary" />
                    Top Items
                  </CardTitle>
                  <CardDescription>Ranked by quantity sold</CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={() => handleDownload('items')}>
                  <Download className="w-4 h-4 mr-2" />
                  Download CSV
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                          No item data for this range.
                        </TableCell>
                      </TableRow>
                    ) : (
                      items.map((item) => (
                        <TableRow key={item.itemId}>
                          <TableCell className="font-medium">{item.name}</TableCell>
                          <TableCell className="text-right">{item.quantity}</TableCell>
                          <TableCell className="text-right">{currencyFormatter.format(item.revenueCents / 100)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default ReportsPage;
