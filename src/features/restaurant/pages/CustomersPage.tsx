import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Users, Phone, Star } from 'lucide-react';

interface CustomerRecord {
  id: string;
  name: string;
  phone?: string | null;
  punches?: number;
  lastVisit?: string | null;
}

const fetchCustomers = async (signal?: AbortSignal): Promise<CustomerRecord[]> => {
  try {
    const response = await fetch('/api/customers', {
      method: 'GET',
      credentials: 'include',
      headers: { 'Accept': 'application/json' },
      signal,
    });

    if (!response.ok) {
      throw new Error('Request failed');
    }

    return (await response.json()) as CustomerRecord[];
  } catch (error) {
    console.warn('[CustomersPage] customers endpoint unavailable', error);
    return [];
  }
};

const CustomersPage = () => {
  const customersQuery = useQuery({
    queryKey: ['customers', 'list'],
    queryFn: ({ signal }) => fetchCustomers(signal),
    staleTime: 60_000,
  });

  const customers = customersQuery.data ?? [];

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
            <Users className="w-8 h-8 text-primary" />
            Customers
          </h1>
          <p className="text-muted-foreground">Keep track of loyal guests and their last visit</p>
        </header>

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Customer Directory</CardTitle>
            <CardDescription>Coming soon: loyalty insights and segmentation</CardDescription>
          </CardHeader>
          <CardContent>
            {customers.length === 0 ? (
              <div className="text-center text-muted-foreground py-12">
                No customer records yet. Orders will automatically populate this list.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className="text-right">Visits</TableHead>
                    <TableHead className="text-right">Last Visit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((customer) => (
                    <TableRow key={customer.id}>
                      <TableCell className="font-medium flex items-center gap-2">
                        <Star className="w-4 h-4 text-primary" />
                        {customer.name}
                      </TableCell>
                      <TableCell>
                        {customer.phone ? (
                          <span className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Phone className="w-4 h-4" />
                            {customer.phone}
                          </span>
                        ) : (
                          <Badge variant="outline">No phone</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">{customer.punches ?? 0}</TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        {customer.lastVisit ? new Date(customer.lastVisit).toLocaleDateString() : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CustomersPage;

