import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { QrCode, Download, Printer, Eye, Trash2, Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useTenantStore } from '@/stores/tenantStore';
import { useDemo } from '@/hooks/useDemo';
import { buildCustomerUrl, getUrlStatusBadge } from '@/lib/urls';
import QRCodeLib from 'qrcode';

interface TableQR {
  id: string;
  tableName: string;
  location?: string;
  qrSlug: string;
  qrCode: string;
  qrUrl: string;
}

export default function QRGenerator() {
  const { activeSubdomain } = useTenantStore();
  const { isDemo } = useDemo();
  const { toast } = useToast();
  
  const [tables, setTables] = useState<TableQR[]>([]);
  const [newTableName, setNewTableName] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    loadQRCodes();
  }, []);

  const loadQRCodes = () => {
    const saved = localStorage.getItem('qr_codes');
    if (saved) {
      setTables(JSON.parse(saved));
    } else {
      generateDemoTables();
    }
  };

  const generateDemoTables = () => {
    const demoTables: TableQR[] = [
      { 
        id: '1', 
        tableName: 'Table 1', 
        location: 'Main Dining', 
        qrSlug: 'table-1-main',
        qrCode: '',
        qrUrl: getTableUrl('table-1-main')
      },
      { 
        id: '2', 
        tableName: 'Table 2', 
        location: 'Patio', 
        qrSlug: 'table-2-patio',
        qrCode: '',
        qrUrl: getTableUrl('table-2-patio')
      },
    ];

    // Generate QR codes for demo tables
    Promise.all(
      demoTables.map(async (table) => {
        try {
          const qrCode = await QRCodeLib.toDataURL(table.qrUrl, {
            width: 200,
            margin: 2,
            color: {
              dark: '#000000',
              light: '#FFFFFF'
            }
          });
          return { ...table, qrCode };
        } catch (error) {
          console.error('Error generating QR code:', error);
          return table;
        }
      })
    ).then((tablesWithQR) => {
      setTables(tablesWithQR);
      localStorage.setItem('qr_codes', JSON.stringify(tablesWithQR));
    });
  };

  const getTableUrl = (qrSlug: string) => {
    return buildCustomerUrl({
      subdomain: activeSubdomain || 'demo',
      qrSlug,
      isDemo,
      domainVerified: false // For now, always unverified
    });
  };

  const generateQRCode = async () => {
    if (!newTableName.trim()) {
      toast({
        title: "Error",
        description: "Please enter a table name",
        variant: "destructive"
      });
      return;
    }

    if (!activeSubdomain) {
      toast({
        title: "Error",
        description: "No active restaurant found",
        variant: "destructive"
      });
      return;
    }

    setIsGenerating(true);

    try {
      const qrSlug = `${newTableName.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
      const qrUrl = getTableUrl(qrSlug);
      
      const qrCode = await QRCodeLib.toDataURL(qrUrl, {
        width: 200,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });

      const newTable: TableQR = {
        id: Date.now().toString(),
        tableName: newTableName,
        location: newLocation || undefined,
        qrSlug,
        qrCode,
        qrUrl
      };

      const updatedTables = [...tables, newTable];
      setTables(updatedTables);
      localStorage.setItem('qr_codes', JSON.stringify(updatedTables));

      setNewTableName('');
      setNewLocation('');

      toast({
        title: "QR Code Generated",
        description: `QR code for ${newTableName} has been created successfully.`
      });
    } catch (error) {
      console.error('Error generating QR code:', error);
      toast({
        title: "Error",
        description: "Failed to generate QR code. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadQRCode = (table: TableQR) => {
    if (!table.qrCode) return;

    const link = document.createElement('a');
    link.download = `${table.tableName}-qr-code.png`;
    link.href = table.qrCode;
    link.click();
  };

  const printQRCode = (table: TableQR) => {
    if (!table.qrCode) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>QR Code - ${table.tableName}</title>
          <style>
            body { 
              font-family: Arial, sans-serif; 
              text-align: center; 
              padding: 20px; 
            }
            .qr-container { 
              max-width: 300px; 
              margin: 0 auto; 
              border: 2px solid #ddd; 
              padding: 20px; 
              border-radius: 8px; 
            }
            h1 { 
              margin-bottom: 10px; 
              color: #333; 
            }
            p { 
              margin: 5px 0; 
              color: #666; 
            }
            img { 
              max-width: 100%; 
              height: auto; 
            }
          </style>
        </head>
        <body>
          <div class="qr-container">
            <h1>${table.tableName}</h1>
            ${table.location ? `<p>${table.location}</p>` : ''}
            <img src="${table.qrCode}" alt="QR Code" />
            <p>Scan to view menu and place your order</p>
            <p><small>${isDemo ? 'Demo Restaurant' : `${activeSubdomain}.eataz.com`}</small></p>
          </div>
        </body>
      </html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const deleteTable = (tableId: string) => {
    const updatedTables = tables.filter(table => table.id !== tableId);
    setTables(updatedTables);
    localStorage.setItem('qr_codes', JSON.stringify(updatedTables));
    
    toast({
      title: "QR Code Deleted",
      description: "The QR code has been removed successfully."
    });
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-foreground mb-2">
            QR Code Generator
          </h1>
          <p className="text-muted-foreground">
            Generate QR codes for your tables to enable contactless ordering
          </p>
        </div>

        {/* Generate New QR Code */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5 text-primary" />
              Generate New QR Code
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tableName">Table Name *</Label>
                <Input
                  id="tableName"
                  placeholder="e.g., Table 1, Booth A"
                  value={newTableName}
                  onChange={(e) => setNewTableName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location">Location (Optional)</Label>
                <Input
                  id="location"
                  placeholder="e.g., Main Dining, Patio"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                />
              </div>
            </div>
            <Button 
              onClick={generateQRCode} 
              disabled={isGenerating || !newTableName.trim()}
              className="w-full md:w-auto"
            >
              <QrCode className="w-4 h-4 mr-2" />
              {isGenerating ? 'Generating...' : 'Generate QR Code'}
            </Button>
          </CardContent>
        </Card>

        {/* Generated QR Codes */}
        {tables.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tables.map((table) => (
              <Card key={table.id} className="card-elevated">
                <CardHeader className="text-center">
                  <CardTitle className="text-lg">{table.tableName}</CardTitle>
                  {table.location && (
                    <Badge variant="outline" className="w-fit mx-auto">
                      {table.location}
                    </Badge>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  {table.qrCode ? (
                    <div className="flex justify-center">
                      <img 
                        src={table.qrCode} 
                        alt={`QR Code for ${table.tableName}`}
                        className="w-32 h-32 border border-border rounded-lg"
                      />
                    </div>
                  ) : (
                    <div className="w-32 h-32 mx-auto bg-muted rounded-lg flex items-center justify-center">
                      <QrCode className="w-8 h-8 text-muted-foreground" />
                    </div>
                  )}
                   
                   <div className="text-center space-y-2">
                     <div className="flex items-center justify-center gap-2">
                       <Badge variant="secondary" className="text-xs">
                         {getUrlStatusBadge(isDemo, false)}
                       </Badge>
                     </div>
                     <p className="text-xs text-muted-foreground break-all">
                       {table.qrUrl}
                     </p>
                   </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => downloadQRCode(table)}
                      disabled={!table.qrCode}
                    >
                      <Download className="w-3 h-3 mr-1" />
                      Download
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => printQRCode(table)}
                      disabled={!table.qrCode}
                    >
                      <Printer className="w-3 h-3 mr-1" />
                      Print
                    </Button>
                     <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const previewWindow = window.open(table.qrUrl, '_blank', 'noopener,noreferrer');
                        if (previewWindow) previewWindow.focus();
                      }}
                    >
                      <Eye className="w-3 h-3 mr-1" />
                      Preview
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => deleteTable(table.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="w-3 h-3 mr-1" />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="card-elevated">
            <CardContent className="text-center py-12">
              <QrCode className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No QR Codes Yet</h3>
              <p className="text-muted-foreground mb-4">
                Generate your first QR code to get started with contactless ordering.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}