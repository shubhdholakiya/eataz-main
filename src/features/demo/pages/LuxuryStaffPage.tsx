import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../../../components/ui/dialog';
import { BackButton } from '../../../components/BackButton';
import { 
  UserPlus, 
  Mail, 
  User, 
  Shield, 
  Edit2, 
  Power, 
  Crown,
  Star,
  Sparkles,
  Users,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  TestTube2,
  Award,
  Target,
  TrendingUp,
  BarChart3,
  Activity,
  Zap,
  Eye,
  Download,
  Settings,
  Bell,
  Calendar,
  MapPin,
  Phone,
  Globe,
  Lock,
  Key,
  UserCheck,
  UserX,
  Plus,
  Search,
  Filter,
  MoreVertical
} from 'lucide-react';

interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'OWNER' | 'MANAGER' | 'WAITER' | 'KITCHEN' | 'CASHIER';
  status: 'active' | 'inactive' | 'pending';
  joinDate: string;
  lastActive: string;
  avatar?: string;
  performance: {
    rating: number;
    ordersServed: number;
    customerRating: number;
    hoursWorked: number;
  };
  permissions: string[];
}

const LuxuryStaffPage = () => {
  const [loading, setLoading] = useState(false);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ 
    email: '', 
    role: 'WAITER' as const,
    name: '',
    phone: ''
  });
  const [inviting, setInviting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState<string>('all');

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

  useEffect(() => {
    if (!isDemo) return;
    loadDemoStaff();
  }, [isDemo]);

  const loadDemoStaff = async () => {
    try {
      setLoading(true);
      
      // Luxury demo staff with premium data
      const demoStaff: StaffMember[] = [
        {
          id: 'demo_owner_1',
          name: 'Alexander Chen',
          email: 'alex@demo-restaurant.com',
          phone: '+1 (555) 123-4567',
          role: 'OWNER',
          status: 'active',
          joinDate: '2024-01-15',
          lastActive: '2 minutes ago',
          avatar: 'AC',
          performance: {
            rating: 5.0,
            ordersServed: 0,
            customerRating: 5.0,
            hoursWorked: 0
          },
          permissions: ['all']
        },
        {
          id: 'demo_manager_1',
          name: 'Sarah Johnson',
          email: 'sarah@demo-restaurant.com',
          phone: '+1 (555) 234-5678',
          role: 'MANAGER',
          status: 'active',
          joinDate: '2024-02-01',
          lastActive: '5 minutes ago',
          avatar: 'SJ',
          performance: {
            rating: 4.9,
            ordersServed: 1247,
            customerRating: 4.8,
            hoursWorked: 168
          },
          permissions: ['manage_orders', 'manage_staff', 'view_analytics']
        },
        {
          id: 'demo_waiter_1',
          name: 'Michael Rodriguez',
          email: 'mike@demo-restaurant.com',
          phone: '+1 (555) 345-6789',
          role: 'WAITER',
          status: 'active',
          joinDate: '2024-02-15',
          lastActive: '1 minute ago',
          avatar: 'MR',
          performance: {
            rating: 4.8,
            ordersServed: 892,
            customerRating: 4.9,
            hoursWorked: 156
          },
          permissions: ['take_orders', 'view_menu']
        },
        {
          id: 'demo_kitchen_1',
          name: 'Emma Wilson',
          email: 'emma@demo-restaurant.com',
          phone: '+1 (555) 456-7890',
          role: 'KITCHEN',
          status: 'active',
          joinDate: '2024-03-01',
          lastActive: '3 minutes ago',
          avatar: 'EW',
          performance: {
            rating: 4.7,
            ordersServed: 1156,
            customerRating: 4.6,
            hoursWorked: 172
          },
          permissions: ['manage_kitchen', 'view_orders']
        },
        {
          id: 'demo_cashier_1',
          name: 'David Kim',
          email: 'david@demo-restaurant.com',
          phone: '+1 (555) 567-8901',
          role: 'CASHIER',
          status: 'active',
          joinDate: '2024-03-15',
          lastActive: '4 minutes ago',
          avatar: 'DK',
          performance: {
            rating: 4.9,
            ordersServed: 743,
            customerRating: 4.8,
            hoursWorked: 140
          },
          permissions: ['process_payments', 'view_orders']
        },
        {
          id: 'demo_waiter_2',
          name: 'Jessica Martinez',
          email: 'jessica@demo-restaurant.com',
          phone: '+1 (555) 678-9012',
          role: 'WAITER',
          status: 'pending',
          joinDate: '2024-04-01',
          lastActive: 'Never',
          avatar: 'JM',
          performance: {
            rating: 0,
            ordersServed: 0,
            customerRating: 0,
            hoursWorked: 0
          },
          permissions: ['take_orders']
        }
      ];

      setStaff(demoStaff);
    } catch (error) {
      console.error('Error loading demo staff:', error);
    } finally {
      setLoading(false);
    }
  };

  const inviteStaff = async () => {
    if (!inviteForm.email || !inviteForm.role || !inviteForm.name) return;

    try {
      setInviting(true);
      
      // Simulate staff invitation
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const newStaff: StaffMember = {
        id: `demo_${inviteForm.role.toLowerCase()}_${Date.now()}`,
        name: inviteForm.name,
        email: inviteForm.email,
        phone: inviteForm.phone,
        role: inviteForm.role,
        status: 'pending',
        joinDate: new Date().toISOString().split('T')[0],
        lastActive: 'Never',
        avatar: inviteForm.name.split(' ').map(n => n[0]).join(''),
        performance: {
          rating: 0,
          ordersServed: 0,
          customerRating: 0,
          hoursWorked: 0
        },
        permissions: getDefaultPermissions(inviteForm.role)
      };
      
      setStaff(prev => [newStaff, ...prev]);
      
      setInviteForm({ email: '', role: 'WAITER', name: '', phone: '' });
      setInviteDialogOpen(false);
    } catch (error) {
      console.error('Error inviting staff:', error);
    } finally {
      setInviting(false);
    }
  };

  const toggleStaffStatus = async (staffId: string) => {
    setStaff(prev => prev.map(member => 
      member.id === staffId 
        ? { 
            ...member, 
            status: member.status === 'active' ? 'inactive' : 'active',
            lastActive: member.status === 'active' ? 'Just now' : new Date().toLocaleTimeString()
          }
        : member
    ));
  };

  const getDefaultPermissions = (role: string): string[] => {
    switch (role) {
      case 'OWNER':
        return ['all'];
      case 'MANAGER':
        return ['manage_orders', 'manage_staff', 'view_analytics'];
      case 'WAITER':
        return ['take_orders', 'view_menu'];
      case 'KITCHEN':
        return ['manage_kitchen', 'view_orders'];
      case 'CASHIER':
        return ['process_payments', 'view_orders'];
      default:
        return [];
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'OWNER':
        return <Crown className="w-5 h-5 text-purple-500" />;
      case 'MANAGER':
        return <Shield className="w-5 h-5 text-blue-500" />;
      case 'WAITER':
        return <User className="w-5 h-5 text-green-500" />;
      case 'KITCHEN':
        return <User className="w-5 h-5 text-orange-500" />;
      case 'CASHIER':
        return <User className="w-5 h-5 text-red-500" />;
      default:
        return <User className="w-5 h-5 text-gray-500" />;
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'OWNER':
        return 'bg-gradient-to-r from-purple-500 to-purple-600 text-white';
      case 'MANAGER':
        return 'bg-gradient-to-r from-blue-500 to-blue-600 text-white';
      case 'WAITER':
        return 'bg-gradient-to-r from-green-500 to-green-600 text-white';
      case 'KITCHEN':
        return 'bg-gradient-to-r from-orange-500 to-orange-600 text-white';
      case 'CASHIER':
        return 'bg-gradient-to-r from-red-500 to-red-600 text-white';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'inactive':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active':
        return <CheckCircle2 className="w-4 h-4 text-green-600" />;
      case 'inactive':
        return <XCircle className="w-4 h-4 text-red-600" />;
      case 'pending':
        return <Clock className="w-4 h-4 text-yellow-600" />;
      default:
        return <AlertCircle className="w-4 h-4 text-gray-600" />;
    }
  };

  const filteredStaff = staff.filter(member => {
    const matchesSearch = member.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         member.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = filterRole === 'all' || member.role === filterRole;
    return matchesSearch && matchesRole;
  });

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
              This luxury staff management dashboard is only available in demo mode.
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
                    <Users className="w-7 h-7 text-white" />
                  </div>
                  Staff
                </h1>
                <p className="text-gray-600 mt-2 flex items-center gap-3">
                  <Award className="w-4 h-4 text-orange-500" />
                  Premium staff management • Demo Mode
                  <Badge className="bg-orange-500/10 text-orange-600 border-orange-200">
                    <TestTube2 className="w-3 h-3 mr-1" />
                    Live Demo
                  </Badge>
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 rounded-2xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300">
                    <UserPlus className="w-5 h-5 mr-2" />
                    Invite Staff
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle className="text-xl font-bold">Invite New Team Member</DialogTitle>
                    <DialogDescription>
                      Add a new staff member to your restaurant team. In demo mode, this is simulated.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="name">Full Name</Label>
                      <Input
                        id="name"
                        placeholder="John Doe"
                        value={inviteForm.name}
                        onChange={(e) => setInviteForm(prev => ({ ...prev, name: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="email">Email Address</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="john@restaurant.com"
                        value={inviteForm.email}
                        onChange={(e) => setInviteForm(prev => ({ ...prev, email: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input
                        id="phone"
                        placeholder="+1 (555) 123-4567"
                        value={inviteForm.phone}
                        onChange={(e) => setInviteForm(prev => ({ ...prev, phone: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="role">Role</Label>
                      <Select value={inviteForm.role} onValueChange={(value: any) => setInviteForm(prev => ({ ...prev, role: value }))}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="WAITER">Waiter</SelectItem>
                          <SelectItem value="KITCHEN">Kitchen Staff</SelectItem>
                          <SelectItem value="CASHIER">Cashier</SelectItem>
                          <SelectItem value="MANAGER">Manager</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex justify-end gap-2 pt-4">
                      <Button variant="outline" onClick={() => setInviteDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button 
                        onClick={inviteStaff} 
                        disabled={inviting || !inviteForm.email || !inviteForm.name}
                        className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
                      >
                        {inviting ? (
                          <>
                            <Clock className="w-4 h-4 mr-2 animate-spin" />
                            Sending...
                          </>
                        ) : (
                          <>
                            <Mail className="w-4 h-4 mr-2" />
                            Send Invitation
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
              <Button variant="outline" className="border-gray-300 hover:bg-gray-50 px-6 py-3 rounded-xl font-semibold">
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
                  <p className="text-gray-600 text-sm font-medium">Total Staff</p>
                  <p className="text-4xl font-bold text-black mt-2">{staff.length}</p>
                  <div className="flex items-center mt-3">
                    <TrendingUp className="w-4 h-4 text-green-500 mr-1" />
                    <span className="text-green-500 text-sm font-medium">+2 this month</span>
                  </div>
                </div>
                <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center">
                  <Users className="w-8 h-8 text-orange-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl">
            <CardContent className="p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Active Staff</p>
                  <p className="text-4xl font-bold text-black mt-2">{staff.filter(s => s.status === 'active').length}</p>
                  <div className="flex items-center mt-3">
                    <CheckCircle2 className="w-4 h-4 text-green-500 mr-1" />
                    <span className="text-green-500 text-sm font-medium">100% availability</span>
                  </div>
                </div>
                <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center">
                  <UserCheck className="w-8 h-8 text-orange-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl">
            <CardContent className="p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Avg. Rating</p>
                  <p className="text-4xl font-bold text-black mt-2">4.8</p>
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

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl">
            <CardContent className="p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Orders Served</p>
                  <p className="text-4xl font-bold text-black mt-2">{staff.reduce((sum, s) => sum + s.performance.ordersServed, 0).toLocaleString()}</p>
                  <div className="flex items-center mt-3">
                    <Target className="w-4 h-4 text-orange-500 mr-1" />
                    <span className="text-orange-500 text-sm font-medium">This month</span>
                  </div>
                </div>
                <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center">
                  <BarChart3 className="w-8 h-8 text-orange-500" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search and Filter */}
        <Card className="border-0 shadow-xl">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                  <Input
                    placeholder="Search staff members..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 pr-4 py-3 rounded-xl border-gray-200 focus:border-blue-500 focus:ring-blue-500"
                  />
                </div>
              </div>
              <Select value={filterRole} onValueChange={setFilterRole}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Filter by role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="OWNER">Owner</SelectItem>
                  <SelectItem value="MANAGER">Manager</SelectItem>
                  <SelectItem value="WAITER">Waiter</SelectItem>
                  <SelectItem value="KITCHEN">Kitchen</SelectItem>
                  <SelectItem value="CASHIER">Cashier</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" className="px-4 py-3 rounded-xl">
                <Filter className="w-5 h-5 mr-2" />
                Filters
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Staff Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredStaff.map((member) => (
            <Card key={member.id} className="border-0 shadow-xl hover:shadow-2xl transition-all duration-300 group">
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center text-white font-bold text-lg shadow-lg">
                      {member.avatar}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">{member.name}</h3>
                      <p className="text-sm text-gray-600 flex items-center gap-1">
                        <Mail className="w-3 h-3" />
                        {member.email}
                      </p>
                      <p className="text-sm text-gray-600 flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        {member.phone}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={`${getRoleBadgeColor(member.role)} flex items-center gap-1`}>
                      {getRoleIcon(member.role)}
                      {member.role}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Status</span>
                    <Badge className={`${getStatusColor(member.status)} flex items-center gap-1`}>
                      {getStatusIcon(member.status)}
                      {member.status}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Performance</span>
                    <div className="flex items-center gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star 
                          key={i} 
                          className={`w-4 h-4 ${i < Math.floor(member.performance.rating) ? 'text-yellow-400 fill-current' : 'text-gray-300'}`} 
                        />
                      ))}
                      <span className="text-sm font-medium text-gray-700 ml-1">
                        {member.performance.rating > 0 ? member.performance.rating.toFixed(1) : 'N/A'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-3 border-t">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-gray-900">{member.performance.ordersServed}</p>
                      <p className="text-xs text-gray-600">Orders Served</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-gray-900">{member.performance.hoursWorked}h</p>
                      <p className="text-xs text-gray-600">Hours Worked</p>
                    </div>
                  </div>

                  <div className="pt-3 border-t">
                    <p className="text-xs text-gray-500 mb-2">Last Active</p>
                    <p className="text-sm text-gray-700">{member.lastActive}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-6">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleStaffStatus(member.id)}
                    className="flex-1"
                  >
                    <Power className="w-4 h-4 mr-2" />
                    {member.status === 'active' ? 'Deactivate' : 'Activate'}
                  </Button>
                  <Button variant="outline" size="sm" className="px-3">
                    <Edit2 className="w-4 h-4" />
                  </Button>
                  <Button variant="outline" size="sm" className="px-3">
                    <MoreVertical className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Demo Notice */}
        <Card className="border-0 shadow-xl bg-gradient-to-r from-blue-50 to-purple-50">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
                <TestTube2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">Premium Team Management</h3>
                <p className="text-gray-700 leading-relaxed">
                  You're experiencing our luxury staff management system in demo mode. All team data, 
                  performance metrics, and management actions are simulated to showcase our premium features. 
                  <span className="font-semibold text-blue-700"> Convert to a real restaurant account</span> to 
                  unlock the full power of our team management system with real staff, 
                  advanced analytics, and premium HR tools.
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

export default LuxuryStaffPage;
