import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import { BackButton } from "../../../components/BackButton";
import { QrCode, Download, Eye, Printer, Copy, Check, ExternalLink } from "lucide-react";

const QRCodesPage = () => {
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [demoSlug, setDemoSlug] = useState<string | null>(null);
  const [demoRestaurantName, setDemoRestaurantName] = useState<string>('Demo Restaurant');
  const [demoQRs, setDemoQRs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkDemoSession = () => {
      const jwt = localStorage.getItem('eataz:demo_jwt_v2');
      const slug = localStorage.getItem('eataz:demo_slug_v2');
      const expiresAt = localStorage.getItem('eataz:demo_expires_at_v2');
      
      if (jwt && slug && expiresAt) {
        const expiresAtDate = new Date(expiresAt);
        const now = Date.now();
        const timeLeft = Math.max(0, Math.floor((expiresAtDate.getTime() - now) / 1000));
        
        if (timeLeft > 0) {
          setIsDemo(true);
          setDemoSlug(slug);
          setDemoRestaurantName(slug.charAt(0).toUpperCase() + slug.slice(1) + ' Restaurant');
          
          // Generate demo QR codes
          const qrs = [];
          for (let i = 1; i <= 8; i++) {
            qrs.push({
              table_id: `demo_table_${i}`,
              table_number: i,
              qr_slug: `table-${i}`,
              url: `${window.location.origin}/r/${slug}/table/${i}?mode=demo`
            });
          }
          setDemoQRs(qrs);
          setIsLoading(false);
        } else {
          setIsLoading(false);
        }
      } else {
        setIsLoading(false);
      }
    };

    checkDemoSession();
    const interval = setInterval(checkDemoSession, 1000);
    return () => clearInterval(interval);
  }, []);

  const copyToClipboard = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 2000);
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  };

  const downloadQR = (qr: any) => {
    const link = document.createElement('a');
    link.href = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qr.url)}`;
    link.download = `${demoSlug}-table-${qr.table_number}-qr.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadAllQRs = () => {
    demoQRs.forEach((qr, index) => {
      setTimeout(() => downloadQR(qr), index * 500); // Stagger downloads
    });
  };

  const printQRs = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const qrContent = demoQRs.map(qr => `
      <div style="page-break-inside: avoid; margin-bottom: 40px; text-align: center;">
        <h2 style="margin-bottom: 20px;">Table ${qr.table_number}</h2>
        <img src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qr.url)}" 
             alt="QR Code for Table ${qr.table_number}" 
             style="border: 2px solid #ccc; padding: 10px;" />
        <p style="margin-top: 15px; font-size: 14px; color: #666;">
          Scan to order from ${demoRestaurantName}
        </p>
        <p style="margin-top: 5px; font-size: 12px; color: #999; word-break: break-all;">
          ${qr.url}
        </p>
      </div>
    `).join('');

    printWindow.document.write(`
      <html>
        <head>
          <title>QR Codes - ${demoRestaurantName}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            @media print {
              body { margin: 0; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <h1 style="text-align: center; margin-bottom: 40px;">QR Codes for ${demoRestaurantName}</h1>
          ${qrContent}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-6 mb-6">
            <BackButton to={`/r/${demoSlug || 'demo'}/dashboard?mode=demo`} text="Back to Dashboard" />
            <div>
              <h1 className="text-4xl font-bold text-black flex items-center gap-4">
                <div className="w-12 h-12 bg-orange-500 rounded-2xl flex items-center justify-center shadow-lg">
                  <QrCode className="w-7 h-7 text-white" />
                </div>
                QR Codes
              </h1>
              <p className="text-gray-600 mt-2">
                Generate and manage QR codes for table ordering • Demo Mode
              </p>
            </div>
          </div>
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <QrCode className="w-8 h-8 text-orange-500 animate-pulse" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Loading QR Codes...</h2>
              <p className="text-gray-600">Please wait while we generate your QR codes.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isDemo) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-center">Demo Not Active</CardTitle>
            <CardDescription className="text-center">
              This page is only available in demo mode.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white p-6">
      <div className="max-w-7xl mx-auto">
        {/* Apple-Style Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-6">
              <BackButton to={`/r/${demoSlug}/dashboard?mode=demo`} text="Back to Dashboard" />
              <div>
                <h1 className="text-4xl font-bold text-black flex items-center gap-4">
                  <div className="w-12 h-12 bg-orange-500 rounded-2xl flex items-center justify-center shadow-lg">
                    <QrCode className="w-7 h-7 text-white" />
                  </div>
                  QR Codes
                </h1>
                <p className="text-gray-600 mt-2">
                  Generate and manage QR codes for table ordering • Demo Mode
                </p>
              </div>
            </div>
            
            <div className="flex gap-4">
              <Button 
                onClick={downloadAllQRs}
                variant="outline"
                className="border-gray-300 hover:bg-gray-50 text-gray-700 px-8 py-3 rounded-2xl font-semibold"
              >
                <Download className="w-5 h-5 mr-2" />
                Download All
              </Button>
              <Button 
                onClick={printQRs}
                className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 rounded-2xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300"
              >
                <Printer className="w-5 h-5 mr-2" />
                Print QR Codes
              </Button>
            </div>
          </div>
        </div>

        {/* Apple-Style QR Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl">
            <CardContent className="p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Total QR Codes</p>
                  <p className="text-4xl font-bold text-black mt-2">{demoQRs.length}</p>
                </div>
                <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center">
                  <QrCode className="w-8 h-8 text-orange-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl">
            <CardContent className="p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Active Tables</p>
                  <p className="text-4xl font-bold text-black mt-2">{demoQRs.length}</p>
                </div>
                <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center">
                  <Check className="w-8 h-8 text-orange-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl">
            <CardContent className="p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Today's Scans</p>
                  <p className="text-4xl font-bold text-black mt-2">47</p>
                </div>
                <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center">
                  <Eye className="w-8 h-8 text-orange-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl">
            <CardContent className="p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Conversion Rate</p>
                  <p className="text-4xl font-bold text-black mt-2">73%</p>
                </div>
                <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center">
                  <ExternalLink className="w-8 h-8 text-orange-500" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Instructions */}
        <Card className="mb-6 bg-orange-50 border-orange-200 rounded-2xl">
          <CardContent className="p-8">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center flex-shrink-0">
                <QrCode className="w-6 h-6 text-orange-500" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">How to Use QR Codes</h3>
                <div className="text-sm text-gray-700 space-y-1">
                  <p>• <strong>Print & Place:</strong> Download and print these QR codes, then place them on each table</p>
                  <p>• <strong>Customer Scanning:</strong> Customers scan the QR code with their phone camera</p>
                  <p>• <strong>Direct Ordering:</strong> They'll see your menu and can place orders instantly</p>
                  <p>• <strong>Real-time Updates:</strong> Orders appear live in your Kitchen and Orders dashboards</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* QR Codes Grid */}
        <Card className="bg-white border border-gray-200 shadow-lg rounded-2xl">
          <CardHeader className="p-8">
            <CardTitle className="flex items-center justify-between text-2xl">
              <span>Table QR Codes ({demoQRs.length})</span>
              <Badge className="bg-orange-500/10 text-orange-600 border-orange-200">
                All Active
              </Badge>
            </CardTitle>
            <CardDescription className="text-gray-600">
              Each QR code links directly to your menu for the specific table
            </CardDescription>
          </CardHeader>
          <CardContent className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {demoQRs.map((qr) => (
                <Card key={qr.table_id} className="border border-gray-200 hover:border-orange-300 transition-all duration-300 rounded-2xl shadow-lg hover:shadow-xl">
                  <CardContent className="p-8 text-center">
                    {/* QR Code Image */}
                    <div className="mb-6">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(qr.url)}`}
                        alt={`QR Code for Table ${qr.table_number}`}
                        className="w-40 h-40 mx-auto border-2 border-gray-200 rounded-2xl shadow-lg"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.style.display = 'none';
                          target.nextElementSibling?.classList.remove('hidden');
                        }}
                      />
                      <div className="w-40 h-40 mx-auto bg-gray-100 border-2 border-gray-200 rounded-2xl flex items-center justify-center hidden">
                        <div className="text-center">
                          <QrCode className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                          <div className="text-sm text-gray-500">QR Code</div>
                        </div>
                      </div>
                    </div>

                    {/* Table Info */}
                    <div className="mb-6">
                      <h3 className="text-xl font-bold text-black mb-2">
                        Table {qr.table_number}
                      </h3>
                      <Badge className="bg-orange-500/10 text-orange-600 border-orange-200 mb-3">
                        {qr.qr_slug}
                      </Badge>
                      <p className="text-sm text-gray-600 break-all">
                        {qr.url}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl"
                          onClick={() => copyToClipboard(qr.url)}
                        >
                          {copiedUrl === qr.url ? (
                            <>
                              <Check className="w-4 h-4 mr-1" />
                              Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4 mr-1" />
                              Copy URL
                            </>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl"
                          onClick={() => window.open(qr.url, '_blank')}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          Test
                        </Button>
                      </div>
                      
                      <Button
                        onClick={() => downloadQR(qr)}
                        size="sm"
                        className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-semibold"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download QR
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-shadow cursor-pointer rounded-2xl">
            <CardContent className="p-8 text-center">
              <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Printer className="w-6 h-6 text-orange-500" />
              </div>
              <h3 className="font-semibold mb-2">Print All QR Codes</h3>
              <p className="text-sm text-gray-600 mb-3">Print all QR codes in a printer-friendly format</p>
              <Button onClick={printQRs} size="sm" className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-xl">
                Print QR Codes
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-shadow cursor-pointer rounded-2xl">
            <CardContent className="p-8 text-center">
              <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Download className="w-6 h-6 text-orange-500" />
              </div>
              <h3 className="font-semibold mb-2">Download Package</h3>
              <p className="text-sm text-gray-600 mb-3">Download all QR codes as image files</p>
              <Button onClick={downloadAllQRs} variant="outline" size="sm" className="w-full border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl">
                Download All
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-shadow cursor-pointer rounded-2xl">
            <CardContent className="p-8 text-center">
              <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Eye className="w-6 h-6 text-orange-500" />
              </div>
              <h3 className="font-semibold mb-2">Customer Preview</h3>
              <p className="text-sm text-gray-600 mb-3">See what customers see when they scan</p>
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl"
                onClick={() => demoQRs[0] && window.open(demoQRs[0].url, '_blank')}
              >
                Preview Menu
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Pro Tip */}
        <Card className="mt-6 bg-orange-50 border-orange-200 rounded-2xl">
          <CardContent className="p-8">
            <div className="flex items-start gap-4">
              <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-orange-500 text-lg">💡</span>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">Pro Tips for QR Code Placement</h3>
                <div className="text-sm text-gray-700 space-y-1">
                  <p>• Place QR codes at eye level on each table for easy scanning</p>
                  <p>• Use table tents or laminated cards to protect the codes</p>
                  <p>• Consider adding a small instruction: "Scan to view menu & order"</p>
                  <p>• Test each QR code after printing to ensure they work correctly</p>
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