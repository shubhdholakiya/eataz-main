import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useRole } from '@/hooks/useRole';
import { useTenant } from '@/hooks/useTenant';
import { Loader2, QrCode, Download, Printer, Eye, RotateCcw } from 'lucide-react';

interface Location {
  id: string;
  name: string;
  address: string;
}

interface Table {
  id: string;
  table_number: string;
  qr_slug: string;
  location_id: string;
}

interface QRCodeData {
  table_id: string;
  qr_url: string;
  png_url: string;
  svg_url: string;
}

export function QRCodesSettings() {
  const [loading, setLoading] = useState(true);
  const [locations, setLocations] = useState<Location[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [bulkGenerating, setBulkGenerating] = useState(false);
  const [qrCodes, setQrCodes] = useState<Record<string, QRCodeData>>({});

  const { toast } = useToast();
  const { hasPermission } = useRole();
  const { restaurantData } = useTenant();

  useEffect(() => {
    if (!hasPermission('manage_restaurant')) {
      toast({
        title: 'Access Denied',
        description: 'You do not have permission to access QR codes.',
        variant: 'destructive',
      });
      return;
    }

    loadData();
  }, [hasPermission, restaurantData]);

  const loadData = async () => {
    if (!restaurantData?.restaurant_id) return;

    try {
      // Load locations
      const { data: locationsData, error: locationsError } = await supabase
        .from('locations')
        .select('*')
        .eq('restaurant_id', restaurantData.restaurant_id);

      if (locationsError) throw locationsError;

      // Load tables
      const { data: tablesData, error: tablesError } = await supabase
        .from('tables')
        .select('*')
        .in('location_id', (locationsData || []).map(l => l.id))
        .eq('is_active', true);

      if (tablesError) throw tablesError;

      setLocations(locationsData || []);
      setTables(tablesData || []);
      
      if (locationsData && locationsData.length > 0) {
        setSelectedLocationId(locationsData[0].id);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load locations and tables.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const generateQRCode = async (tableId: string) => {
    try {
      setGenerating(true);

      const { data, error } = await supabase.functions.invoke('generate-table-qr', {
        body: { table_id: tableId },
      });

      if (error) throw error;

      if (data.ok) {
        setQrCodes(prev => ({
          ...prev,
          [tableId]: data.data
        }));
        
        toast({
          title: 'QR Code Generated',
          description: 'QR code has been generated successfully.',
        });
      } else {
        throw new Error(data.error?.message || 'Failed to generate QR code');
      }
    } catch (error) {
      console.error('Error generating QR code:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to generate QR code.',
        variant: 'destructive',
      });
    } finally {
      setGenerating(false);
    }
  };

  const generateBulkQRCodes = async () => {
    if (!restaurantData?.restaurant_id) return;

    try {
      setBulkGenerating(true);

      const { data, error } = await supabase.functions.invoke('generate-table-qr', {
        body: { 
          all: true,
          restaurant_id: restaurantData.restaurant_id 
        },
      });

      if (error) throw error;

      if (data.ok) {
        // Update QR codes for all tables
        const newQrCodes: Record<string, QRCodeData> = {};
        data.data.forEach((qr: QRCodeData) => {
          newQrCodes[qr.table_id] = qr;
        });
        
        setQrCodes(prev => ({ ...prev, ...newQrCodes }));
        
        toast({
          title: 'Bulk QR Codes Generated',
          description: `Generated QR codes for ${data.data.length} tables.`,
        });
      } else {
        throw new Error(data.error?.message || 'Failed to generate bulk QR codes');
      }
    } catch (error) {
      console.error('Error generating bulk QR codes:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to generate bulk QR codes.',
        variant: 'destructive',
      });
    } finally {
      setBulkGenerating(false);
    }
  };

  const downloadQRCode = (qrData: QRCodeData, format: 'png' | 'svg') => {
    const url = format === 'png' ? qrData.png_url : qrData.svg_url;
    const table = tables.find(t => t.id === qrData.table_id);
    const filename = `qr-code-${table?.table_number || 'table'}.${format}`;
    
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
  };

  const previewQRCode = (qrData: QRCodeData) => {
    window.open(qrData.png_url, '_blank');
  };

  const printQRCode = (qrData: QRCodeData) => {
    const table = tables.find(t => t.id === qrData.table_id);
    const location = locations.find(l => l.id === table?.location_id);
    
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>QR Code - ${table?.table_number}</title>
            <style>
              body { 
                font-family: Arial, sans-serif; 
                text-align: center; 
                padding: 20px;
                margin: 0;
              }
              .qr-container {
                width: 3.5in;
                height: 3.5in;
                margin: 0 auto;
                border: 1px solid #ccc;
                padding: 20px;
                box-sizing: border-box;
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
              }
              .qr-code {
                width: 200px;
                height: 200px;
                margin: 10px 0;
              }
              .table-info {
                margin: 10px 0;
                font-size: 18px;
                font-weight: bold;
              }
              .location-info {
                font-size: 14px;
                color: #666;
              }
              .url-info {
                font-size: 12px;
                color: #999;
                word-break: break-all;
              }
            </style>
          </head>
          <body>
            <div class="qr-container">
              <h2>${restaurantData?.name || 'Restaurant'}</h2>
              <img src="${qrData.png_url}" alt="QR Code" class="qr-code" />
              <div class="table-info">${table?.table_number}</div>
              <div class="location-info">${location?.name}</div>
              <div class="url-info">${qrData.qr_url}</div>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const filteredTables = selectedLocationId 
    ? tables.filter(t => t.location_id === selectedLocationId)
    : tables;

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!hasPermission('manage_restaurant')) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">You do not have permission to access this page.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">QR Code Management</h1>
          <p className="text-muted-foreground">Generate and manage QR codes for your tables.</p>
        </div>
        
        <Button 
          onClick={generateBulkQRCodes}
          disabled={bulkGenerating || tables.length === 0}
          className="bg-primary hover:bg-primary/90"
        >
          {bulkGenerating ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <RotateCcw className="w-4 h-4 mr-2" />
              Generate All QR Codes
            </>
          )}
        </Button>
      </div>

      {/* Generation Controls */}
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle>Generate Individual QR Code</CardTitle>
          <CardDescription>Generate a QR code for a specific table</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Location</label>
              <Select value={selectedLocationId} onValueChange={setSelectedLocationId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((location) => (
                    <SelectItem key={location.id} value={location.id}>
                      {location.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium">Table</label>
              <Select value={selectedTableId} onValueChange={setSelectedTableId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select table" />
                </SelectTrigger>
                <SelectContent>
                  {filteredTables.map((table) => (
                    <SelectItem key={table.id} value={table.id}>
                      {table.table_number}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="flex items-end">
              <Button 
                onClick={() => selectedTableId && generateQRCode(selectedTableId)}
                disabled={generating || !selectedTableId}
                className="w-full"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <QrCode className="w-4 h-4 mr-2" />
                    Generate QR Code
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Generated QR Codes */}
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle>Generated QR Codes</CardTitle>
          <CardDescription>
            {Object.keys(qrCodes).length} QR code{Object.keys(qrCodes).length !== 1 ? 's' : ''} generated
          </CardDescription>
        </CardHeader>
        <CardContent>
          {Object.keys(qrCodes).length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Object.entries(qrCodes).map(([tableId, qrData]) => {
                const table = tables.find(t => t.id === tableId);
                const location = locations.find(l => l.id === table?.location_id);
                
                return (
                  <div key={tableId} className="border rounded-lg p-4 space-y-4">
                    <div className="text-center">
                      <img 
                        src={qrData.png_url} 
                        alt={`QR Code for ${table?.table_number}`}
                        className="w-32 h-32 mx-auto border rounded"
                      />
                      <div className="mt-2">
                        <h3 className="font-medium">{table?.table_number}</h3>
                        <p className="text-sm text-muted-foreground">{location?.name}</p>
                        <Badge variant="outline" className="mt-1">
                          {table?.qr_slug}
                        </Badge>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => downloadQRCode(qrData, 'png')}
                      >
                        <Download className="w-3 h-3 mr-1" />
                        PNG
                      </Button>
                      
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => downloadQRCode(qrData, 'svg')}
                      >
                        <Download className="w-3 h-3 mr-1" />
                        SVG
                      </Button>
                      
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => previewQRCode(qrData)}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        Preview
                      </Button>
                      
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => printQRCode(qrData)}
                      >
                        <Printer className="w-3 h-3 mr-1" />
                        Print
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8">
              <QrCode className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No QR codes generated yet</h3>
              <p className="text-muted-foreground mb-4">
                Generate QR codes for your tables to enable customer ordering.
              </p>
              <Button onClick={generateBulkQRCodes} disabled={tables.length === 0}>
                <RotateCcw className="w-4 h-4 mr-2" />
                Generate All QR Codes
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default QRCodesSettings;