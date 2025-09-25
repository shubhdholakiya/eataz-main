import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { Input } from '../../../components/ui/input';
import { Switch } from '../../../components/ui/switch';
import { BackButton } from '../../../components/BackButton';
import { 
  CreditCard, 
  DollarSign, 
  TrendingUp, 
  Shield, 
  Settings, 
  Check, 
  X, 
  Plus, 
  Smartphone,
  Zap,
  Star,
  Crown,
  Sparkles,
  Wallet,
  Banknote,
  Smartphone as Phone,
  Globe,
  Lock,
  Eye,
  Download,
  BarChart3,
  PieChart,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  AlertCircle,
  CheckCircle2,
  XCircle,
  TestTube2
} from 'lucide-react';

const LuxuryPaymentsPage = () => {
  const [stripeEnabled, setStripeEnabled] = useState(true);
  const [cashEnabled, setCashEnabled] = useState(true);
  const [digitalWalletEnabled, setDigitalWalletEnabled] = useState(true);
  const [cryptoEnabled, setCryptoEnabled] = useState(false);
  const [bankTransferEnabled, setBankTransferEnabled] = useState(false);

  // Check for demo session directly from localStorage
  const [isDemo, setIsDemo] = useState(false);
  const [demoSlug, setDemoSlug] = useState<string | null>(null);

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
        }
      }
    };

    checkDemoSession();
    const interval = setInterval(checkDemoSession, 1000);
    return () => clearInterval(interval);
  }, []);

  // Luxury payment stats with premium metrics
  const paymentStats = {
    totalTransactions: 1247,
    totalRevenue: '$28,247.50',
    avgTransactionValue: '$22.65',
    successRate: '99.8%',
    refunds: 8,
    chargebacks: 0,
    monthlyGrowth: '+24.5%',
    customerSatisfaction: '4.9/5',
    processingTime: '1.2s'
  };

  const recentTransactions = [
    {
      id: 'txn_001',
      orderId: '#2345',
      amount: '$124.99',
      method: 'Stripe Premium',
      status: 'completed',
      time: '2 min ago',
      customer: 'John D.',
      tip: '$18.75',
      rating: 5
    },
    {
      id: 'txn_002',
      orderId: '#2346',
      amount: '$89.50',
      method: 'Apple Pay',
      status: 'completed',
      time: '5 min ago',
      customer: 'Sarah M.',
      tip: '$12.50',
      rating: 5
    },
    {
      id: 'txn_003',
      orderId: '#2347',
      amount: '$156.75',
      method: 'Google Pay',
      status: 'completed',
      time: '8 min ago',
      customer: 'Mike C.',
      tip: '$23.50',
      rating: 4
    },
    {
      id: 'txn_004',
      orderId: '#2348',
      amount: '$67.99',
      method: 'Crypto (Bitcoin)',
      status: 'completed',
      time: '12 min ago',
      customer: 'Emily R.',
      tip: '$10.00',
      rating: 5
    },
    {
      id: 'txn_005',
      orderId: '#2349',
      amount: '$203.25',
      method: 'Bank Transfer',
      status: 'pending',
      time: '15 min ago',
      customer: 'David L.',
      tip: '$30.50',
      rating: null
    }
  ];

  const paymentMethods = [
    {
      id: 'stripe',
      name: 'Stripe Premium',
      description: 'Advanced payment processing with fraud protection',
      icon: <CreditCard className="w-6 h-6" />,
      enabled: stripeEnabled,
      onToggle: setStripeEnabled,
      features: ['Fraud Protection', 'Instant Payouts', 'Multi-Currency', 'Analytics'],
      color: 'from-blue-500 to-purple-600',
      status: 'active',
      fee: '2.9% + $0.30'
    },
    {
      id: 'cash',
      name: 'Cash Payments',
      description: 'Traditional cash transactions with digital tracking',
      icon: <Banknote className="w-6 h-6" />,
      enabled: cashEnabled,
      onToggle: setCashEnabled,
      features: ['No Fees', 'Instant Settlement', 'Offline Mode', 'Receipts'],
      color: 'from-green-500 to-emerald-600',
      status: 'active',
      fee: '0%'
    },
    {
      id: 'digital',
      name: 'Digital Wallets',
      description: 'Apple Pay, Google Pay, Samsung Pay integration',
      icon: <Smartphone className="w-6 h-6" />,
      enabled: digitalWalletEnabled,
      onToggle: setDigitalWalletEnabled,
      features: ['Touch ID', 'Face ID', 'NFC Payments', 'Loyalty Points'],
      color: 'from-purple-500 to-pink-600',
      status: 'active',
      fee: '2.5%'
    },
    {
      id: 'crypto',
      name: 'Cryptocurrency',
      description: 'Bitcoin, Ethereum, and other crypto payments',
      icon: <Zap className="w-6 h-6" />,
      enabled: cryptoEnabled,
      onToggle: setCryptoEnabled,
      features: ['Bitcoin', 'Ethereum', 'USDC', 'Low Fees'],
      color: 'from-orange-500 to-yellow-600',
      status: 'beta',
      fee: '1.5%'
    },
    {
      id: 'bank',
      name: 'Bank Transfer',
      description: 'Direct bank transfers and ACH payments',
      icon: <Globe className="w-6 h-6" />,
      enabled: bankTransferEnabled,
      onToggle: setBankTransferEnabled,
      features: ['ACH', 'Wire Transfer', 'SEPA', 'Bulk Payments'],
      color: 'from-indigo-500 to-blue-600',
      status: 'coming_soon',
      fee: '0.5%'
    }
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'failed':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-4 h-4 text-green-600" />;
      case 'pending':
        return <Clock className="w-4 h-4 text-yellow-600" />;
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-600" />;
      default:
        return <AlertCircle className="w-4 h-4 text-gray-600" />;
    }
  };

  if (!isDemo) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-0 shadow-2xl">
          <CardHeader className="text-center pb-4">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <TestTube2 className="w-8 h-8 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold text-gray-900">Demo Not Active</CardTitle>
            <CardDescription className="text-gray-600">
              This luxurious payments dashboard is only available in demo mode.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Button 
              onClick={() => window.location.href = '/'}
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-8 py-3 rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300"
            >
              <Sparkles className="w-5 h-5 mr-2" />
              Start Demo
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Apple-Style Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <BackButton to={`/r/${demoSlug}/dashboard?mode=demo`} text="Back to Dashboard" />
              <div>
                <h1 className="text-4xl font-bold text-black flex items-center gap-4">
                  <div className="w-12 h-12 bg-orange-500 rounded-2xl flex items-center justify-center shadow-lg">
                    <CreditCard className="w-7 h-7 text-white" />
                  </div>
                  Payments
                </h1>
                <p className="text-gray-600 mt-2 flex items-center gap-3">
                  <Crown className="w-4 h-4 text-orange-500" />
                  Premium payment processing • Demo Mode
                  <Badge className="bg-orange-500/10 text-orange-600 border-orange-200">
                    <TestTube2 className="w-3 h-3 mr-1" />
                    Live Demo
                  </Badge>
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <Button className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 rounded-2xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300">
                <Plus className="w-5 h-5 mr-2" />
                Add Payment Method
              </Button>
              <Button variant="outline" className="border-gray-300 hover:bg-gray-50 text-gray-700 px-8 py-3 rounded-2xl font-semibold">
                <Download className="w-5 h-5 mr-2" />
                Export Data
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6 space-y-8">
        {/* Apple-Style Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl">
            <CardContent className="p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Total Revenue</p>
                  <p className="text-4xl font-bold text-black mt-2">{paymentStats.totalRevenue}</p>
                  <div className="flex items-center mt-3">
                    <ArrowUpRight className="w-4 h-4 text-green-500 mr-1" />
                    <span className="text-green-500 text-sm font-medium">{paymentStats.monthlyGrowth}</span>
                  </div>
                </div>
                <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center">
                  <DollarSign className="w-8 h-8 text-orange-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl">
            <CardContent className="p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Transactions</p>
                  <p className="text-4xl font-bold text-black mt-2">{paymentStats.totalTransactions.toLocaleString()}</p>
                  <div className="flex items-center mt-3">
                    <CheckCircle2 className="w-4 h-4 text-green-500 mr-1" />
                    <span className="text-green-500 text-sm font-medium">{paymentStats.successRate} success</span>
                  </div>
                </div>
                <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center">
                  <BarChart3 className="w-8 h-8 text-orange-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl">
            <CardContent className="p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Avg. Transaction</p>
                  <p className="text-4xl font-bold text-black mt-2">{paymentStats.avgTransactionValue}</p>
                  <div className="flex items-center mt-3">
                    <Clock className="w-4 h-4 text-orange-500 mr-1" />
                    <span className="text-orange-500 text-sm font-medium">{paymentStats.processingTime} avg</span>
                  </div>
                </div>
                <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center">
                  <TrendingUp className="w-8 h-8 text-orange-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl">
            <CardContent className="p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Satisfaction</p>
                  <p className="text-4xl font-bold text-black mt-2">{paymentStats.customerSatisfaction}</p>
                  <div className="flex items-center mt-3">
                    <Star className="w-4 h-4 text-orange-500 mr-1" />
                    <span className="text-orange-500 text-sm font-medium">Excellent</span>
                  </div>
                </div>
                <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center">
                  <Star className="w-8 h-8 text-orange-500" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Payment Methods */}
        <Card className="border-0 shadow-xl">
          <CardHeader className="bg-gradient-to-r from-gray-50 to-blue-50 rounded-t-xl">
            <CardTitle className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                <Settings className="w-5 h-5 text-white" />
              </div>
              Payment Methods
            </CardTitle>
            <CardDescription className="text-gray-600">
              Configure and manage your payment processing options
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {paymentMethods.map((method) => (
                <div 
                  key={method.id}
                  className={`relative p-6 rounded-2xl border-2 transition-all duration-300 hover:shadow-lg ${
                    method.enabled 
                      ? 'border-blue-200 bg-gradient-to-br from-blue-50 to-purple-50' 
                      : 'border-gray-200 bg-gray-50'
                  }`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 bg-gradient-to-br ${method.color} rounded-xl flex items-center justify-center text-white shadow-lg`}>
                        {method.icon}
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">{method.name}</h3>
                        <p className="text-sm text-gray-600">{method.description}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge 
                            variant="outline" 
                            className={`text-xs ${
                              method.status === 'active' ? 'bg-green-50 text-green-700 border-green-200' :
                              method.status === 'beta' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                              'bg-gray-50 text-gray-700 border-gray-200'
                            }`}
                          >
                            {method.status === 'active' ? 'Active' : 
                             method.status === 'beta' ? 'Beta' : 'Coming Soon'}
                          </Badge>
                          <span className="text-xs text-gray-500">Fee: {method.fee}</span>
                        </div>
                      </div>
                    </div>
                    <Switch
                      checked={method.enabled}
                      onCheckedChange={method.onToggle}
                      disabled={method.status === 'coming_soon'}
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2">
                    {method.features.map((feature, index) => (
                      <div key={index} className="flex items-center gap-2 text-sm text-gray-600">
                        <Check className="w-3 h-3 text-green-500" />
                        {feature}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Recent Transactions */}
        <Card className="border-0 shadow-xl">
          <CardHeader className="bg-gradient-to-r from-gray-50 to-green-50 rounded-t-xl">
            <CardTitle className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center">
                <Activity className="w-5 h-5 text-white" />
              </div>
              Recent Transactions
            </CardTitle>
            <CardDescription className="text-gray-600">
              Latest payment activity and transaction details
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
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
                  {recentTransactions.map((txn) => (
                    <tr key={txn.id} className="border-b hover:bg-gray-50 transition-colors">
                      <td className="p-4">
                        <div className="font-semibold text-gray-900">{txn.orderId}</div>
                        <div className="text-sm text-gray-500">Tip: {txn.tip}</div>
                      </td>
                      <td className="p-4 font-medium text-gray-900">{txn.customer}</td>
                      <td className="p-4">
                        <div className="font-bold text-gray-900">{txn.amount}</div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {txn.method.includes('Apple') && <Phone className="w-4 h-4 text-gray-500" />}
                          {txn.method.includes('Google') && <Globe className="w-4 h-4 text-gray-500" />}
                          {txn.method.includes('Stripe') && <CreditCard className="w-4 h-4 text-gray-500" />}
                          {txn.method.includes('Crypto') && <Zap className="w-4 h-4 text-gray-500" />}
                          {txn.method.includes('Bank') && <Globe className="w-4 h-4 text-gray-500" />}
                          <span className="text-gray-700">{txn.method}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <Badge className={`${getStatusColor(txn.status)} flex items-center gap-1 w-fit`}>
                          {getStatusIcon(txn.status)}
                          {txn.status}
                        </Badge>
                      </td>
                      <td className="p-4 text-gray-600">{txn.time}</td>
                      <td className="p-4">
                        {txn.rating ? (
                          <div className="flex items-center gap-1">
                            {[...Array(5)].map((_, i) => (
                              <Star 
                                key={i} 
                                className={`w-4 h-4 ${i < txn.rating! ? 'text-yellow-400 fill-current' : 'text-gray-300'}`} 
                              />
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Demo Notice */}
        <Card className="border-0 shadow-xl bg-gradient-to-r from-blue-50 to-purple-50">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
                <TestTube2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">Premium Demo Experience</h3>
                <p className="text-gray-700 leading-relaxed">
                  You're experiencing our luxury payment processing dashboard in demo mode. All transactions, 
                  analytics, and configurations are simulated to showcase our premium features. 
                  <span className="font-semibold text-blue-700"> Convert to a real restaurant account</span> to 
                  unlock the full power of our payment processing system with real transactions, 
                  advanced analytics, and premium support.
                </p>
                <div className="flex items-center gap-4 mt-4">
                  <Button className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-6 py-3 rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300">
                    <Crown className="w-5 h-5 mr-2" />
                    Convert to Real Account
                  </Button>
                  <Button variant="outline" className="border-gray-300 hover:bg-gray-50 px-6 py-3 rounded-xl font-semibold">
                    <Eye className="w-5 h-5 mr-2" />
                    View Documentation
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default LuxuryPaymentsPage;
