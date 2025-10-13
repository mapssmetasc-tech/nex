import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Building2, Users, TrendingUp, Briefcase, Search, BarChart3 } from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      {/* Header */}
      <header className="py-4 border-b bg-white/80 backdrop-blur-sm">
        <div className="container flex items-center justify-between mx-auto">
          <Link to="/" className="flex items-center gap-2 text-2xl font-bold text-primary">
            <Building2 className="w-8 h-8" />
            <span>BizNetwork</span>
          </Link>
          <div className="flex gap-4">
            <Button variant="ghost" asChild>
              <Link to="/login">Login</Link>
            </Button>
            <Button asChild>
              <Link to="/register">Get Started</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 text-center">
        <div className="container mx-auto">
          <h1 className="mb-6 text-5xl font-bold text-gray-900">
            The All-in-One Platform for<br />
            <span className="text-primary">Business Growth & Networking</span>
          </h1>
          <p className="max-w-2xl mx-auto mb-8 text-xl text-gray-600">
            Connect with professionals, discover local businesses, and manage your company
            operations - all in one powerful platform.
          </p>
          <div className="flex justify-center gap-4">
            <Button size="lg" asChild>
              <Link to="/register">Start Free Trial</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/directory">Explore Directory</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 bg-white">
        <div className="container mx-auto">
          <h2 className="mb-12 text-3xl font-bold text-center">Everything You Need to Succeed</h2>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <Users className="w-12 h-12 mb-4 text-primary" />
                <CardTitle>Professional Networking</CardTitle>
                <CardDescription>
                  Connect with industry leaders, expand your network, and build meaningful
                  relationships.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <Search className="w-12 h-12 mb-4 text-primary" />
                <CardTitle>Business Directory</CardTitle>
                <CardDescription>
                  Discover local businesses, read reviews, and find the perfect service
                  providers for your needs.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <Briefcase className="w-12 h-12 mb-4 text-primary" />
                <CardTitle>CRM & Sales</CardTitle>
                <CardDescription>
                  Manage contacts, track leads, and close deals with our powerful CRM
                  system.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <TrendingUp className="w-12 h-12 mb-4 text-primary" />
                <CardTitle>Project Management</CardTitle>
                <CardDescription>
                  Plan, execute, and track projects with ease. Keep your team aligned and
                  productive.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <BarChart3 className="w-12 h-12 mb-4 text-primary" />
                <CardTitle>Analytics & Reports</CardTitle>
                <CardDescription>
                  Get insights into your business performance with detailed analytics and
                  reporting.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <Building2 className="w-12 h-12 mb-4 text-primary" />
                <CardTitle>Multi-Company Management</CardTitle>
                <CardDescription>
                  Manage multiple businesses from a single account. Perfect for
                  entrepreneurs.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-20">
        <div className="container mx-auto">
          <h2 className="mb-12 text-3xl font-bold text-center">Simple, Transparent Pricing</h2>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Freelancer</CardTitle>
                <div className="mt-4 text-4xl font-bold">Free</div>
                <CardDescription>Perfect for individuals</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  <li>✓ Professional profile</li>
                  <li>✓ Network connections</li>
                  <li>✓ Basic CRM</li>
                  <li>✓ 1 company profile</li>
                </ul>
                <Button className="w-full mt-6" variant="outline" asChild>
                  <Link to="/register">Get Started</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="border-primary">
              <CardHeader>
                <CardTitle>Business</CardTitle>
                <div className="mt-4 text-4xl font-bold">$49<span className="text-lg">/mo</span></div>
                <CardDescription>For growing businesses</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  <li>✓ Everything in Freelancer</li>
                  <li>✓ Unlimited connections</li>
                  <li>✓ Advanced CRM</li>
                  <li>✓ Up to 50 employees</li>
                  <li>✓ Project management</li>
                  <li>✓ Invoice generation</li>
                </ul>
                <Button className="w-full mt-6" asChild>
                  <Link to="/register">Start Free Trial</Link>
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Enterprise</CardTitle>
                <div className="mt-4 text-4xl font-bold">$199<span className="text-lg">/mo</span></div>
                <CardDescription>For large organizations</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  <li>✓ Everything in Business</li>
                  <li>✓ Unlimited employees</li>
                  <li>✓ Multiple companies</li>
                  <li>✓ Advanced analytics</li>
                  <li>✓ Priority support</li>
                  <li>✓ Custom integrations</li>
                </ul>
                <Button className="w-full mt-6" variant="outline" asChild>
                  <Link to="/register">Contact Sales</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-gray-900 text-white">
        <div className="container mx-auto text-center">
          <div className="flex items-center justify-center gap-2 mb-4 text-2xl font-bold">
            <Building2 className="w-8 h-8" />
            <span>BizNetwork</span>
          </div>
          <p className="mb-4 text-gray-400">
            © 2024 BizNetwork. All rights reserved.
          </p>
          <div className="flex justify-center gap-8">
            <Link to="#" className="text-gray-400 hover:text-white">About</Link>
            <Link to="#" className="text-gray-400 hover:text-white">Features</Link>
            <Link to="#" className="text-gray-400 hover:text-white">Pricing</Link>
            <Link to="#" className="text-gray-400 hover:text-white">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
