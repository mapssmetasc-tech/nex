import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Users, 
  Building2, 
  TrendingUp, 
  DollarSign, 
  Briefcase, 
  UserCheck,
  Plus,
  ArrowUpRight,
  Calendar,
  MessageSquare,
  Bell
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '../components/ui/avatar';
import LoadingSpinner from '../components/ui/loading-spinner';
import { generateInitials, formatCurrency, formatDate } from '../lib/utils';

interface DashboardStats {
  connections: number;
  companies: number;
  projects: number;
  revenue: number;
  employees: number;
  invoices: number;
}

interface RecentActivity {
  id: number;
  type: 'connection' | 'project' | 'invoice' | 'message';
  title: string;
  description: string;
  timestamp: string;
  user?: {
    name: string;
    avatar?: string;
  };
}

const DashboardPage: React.FC = () => {
  const { user } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats>({
    connections: 0,
    companies: 0,
    projects: 0,
    revenue: 0,
    employees: 0,
    invoices: 0,
  });
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Simulate loading dashboard data
    const loadDashboardData = async () => {
      setIsLoading(true);
      
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Mock data - in real app, this would come from API
      setStats({
        connections: 156,
        companies: 3,
        projects: 12,
        revenue: 125000,
        employees: 8,
        invoices: 24,
      });

      setRecentActivity([
        {
          id: 1,
          type: 'connection',
          title: 'New Connection',
          description: 'Sarah Johnson connected with you',
          timestamp: '2 hours ago',
          user: {
            name: 'Sarah Johnson',
            avatar: undefined,
          },
        },
        {
          id: 2,
          type: 'project',
          title: 'Project Update',
          description: 'E-commerce Platform Development is 65% complete',
          timestamp: '4 hours ago',
        },
        {
          id: 3,
          type: 'invoice',
          title: 'Invoice Paid',
          description: 'Invoice #INV-2024-001 has been paid',
          timestamp: '1 day ago',
        },
        {
          id: 4,
          type: 'message',
          title: 'New Message',
          description: 'You have 3 unread messages',
          timestamp: '2 days ago',
        },
      ]);

      setIsLoading(false);
    };

    loadDashboardData();
  }, []);

  const statCards = [
    {
      title: 'Connections',
      value: stats.connections,
      icon: Users,
      change: '+12%',
      changeType: 'positive' as const,
      description: 'Professional connections',
    },
    {
      title: 'Companies',
      value: stats.companies,
      icon: Building2,
      change: '+1',
      changeType: 'positive' as const,
      description: 'Businesses managed',
    },
    {
      title: 'Active Projects',
      value: stats.projects,
      icon: Briefcase,
      change: '+3',
      changeType: 'positive' as const,
      description: 'Projects in progress',
    },
    {
      title: 'Total Revenue',
      value: formatCurrency(stats.revenue),
      icon: DollarSign,
      change: '+8.2%',
      changeType: 'positive' as const,
      description: 'This month',
    },
    {
      title: 'Team Members',
      value: stats.employees,
      icon: UserCheck,
      change: '+2',
      changeType: 'positive' as const,
      description: 'Active employees',
    },
    {
      title: 'Invoices',
      value: stats.invoices,
      icon: TrendingUp,
      change: '+5',
      changeType: 'positive' as const,
      description: 'This month',
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">
            Welcome back, {user?.profileData?.firstName || 'User'}!
          </h1>
          <p className="text-muted-foreground">
            Here's what's happening with your business today.
          </p>
        </div>
        <div className="flex space-x-2">
          <Button variant="outline">
            <Calendar className="mr-2 h-4 w-4" />
            Calendar
          </Button>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Quick Add
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                <p className="text-xs text-muted-foreground">
                  <span className={`inline-flex items-center ${
                    stat.changeType === 'positive' ? 'text-green-600' : 'text-red-600'
                  }`}>
                    <ArrowUpRight className="h-3 w-3 mr-1" />
                    {stat.change}
                  </span>
                  {' '}from last month
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {stat.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>
              Your latest updates and notifications
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentActivity.map((activity) => (
                <div key={activity.id} className="flex items-start space-x-3">
                  <div className="flex-shrink-0">
                    {activity.user ? (
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={activity.user.avatar} />
                        <AvatarFallback>
                          {generateInitials(activity.user.name.split(' ')[0], activity.user.name.split(' ')[1])}
                        </AvatarFallback>
                      </Avatar>
                    ) : (
                      <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                        {activity.type === 'connection' && <Users className="h-4 w-4" />}
                        {activity.type === 'project' && <Briefcase className="h-4 w-4" />}
                        {activity.type === 'invoice' && <DollarSign className="h-4 w-4" />}
                        {activity.type === 'message' && <MessageSquare className="h-4 w-4" />}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {activity.title}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {activity.description}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {activity.timestamp}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4">
              <Button variant="outline" className="w-full">
                View all activity
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>
              Common tasks and shortcuts
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <Link to="/networking">
                <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center space-y-2">
                  <Users className="h-6 w-6" />
                  <span className="text-sm">Connect</span>
                </Button>
              </Link>
              <Link to="/business-directory">
                <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center space-y-2">
                  <Building2 className="h-6 w-6" />
                  <span className="text-sm">Find Business</span>
                </Button>
              </Link>
              <Link to="/projects">
                <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center space-y-2">
                  <Briefcase className="h-6 w-6" />
                  <span className="text-sm">New Project</span>
                </Button>
              </Link>
              <Link to="/invoices">
                <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center space-y-2">
                  <DollarSign className="h-6 w-6" />
                  <span className="text-sm">Create Invoice</span>
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Tasks */}
      <Card>
        <CardHeader>
          <CardTitle>Upcoming Tasks</CardTitle>
          <CardDescription>
            Your tasks and deadlines for the next 7 days
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="h-2 w-2 bg-red-500 rounded-full"></div>
                <div>
                  <p className="font-medium">Review project proposal</p>
                  <p className="text-sm text-muted-foreground">Due tomorrow</p>
                </div>
              </div>
              <Button variant="outline" size="sm">
                View
              </Button>
            </div>
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="h-2 w-2 bg-yellow-500 rounded-full"></div>
                <div>
                  <p className="font-medium">Client meeting preparation</p>
                  <p className="text-sm text-muted-foreground">Due in 2 days</p>
                </div>
              </div>
              <Button variant="outline" size="sm">
                View
              </Button>
            </div>
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="h-2 w-2 bg-green-500 rounded-full"></div>
                <div>
                  <p className="font-medium">Submit monthly report</p>
                  <p className="text-sm text-muted-foreground">Due in 5 days</p>
                </div>
              </div>
              <Button variant="outline" size="sm">
                View
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default DashboardPage;