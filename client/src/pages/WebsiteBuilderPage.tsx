import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Globe, Plus, Eye, Edit, Trash2 } from 'lucide-react';

const WebsiteBuilderPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-foreground">Website Builder</h1>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create Website
        </Button>
      </div>

      {/* Website Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-2xl font-bold">3</p>
              <p className="text-sm text-muted-foreground">Total Websites</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-2xl font-bold">2</p>
              <p className="text-sm text-muted-foreground">Published</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-2xl font-bold">1</p>
              <p className="text-sm text-muted-foreground">Draft</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Website Templates */}
      <Card>
        <CardHeader>
          <CardTitle>Website Templates</CardTitle>
          <CardDescription>
            Choose from our collection of professional templates
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card className="cursor-pointer hover:shadow-md transition-shadow">
              <CardContent className="p-0">
                <div className="h-48 bg-gradient-to-br from-blue-500 to-purple-600 rounded-t-lg flex items-center justify-center">
                  <Globe className="h-16 w-16 text-white" />
                </div>
                <div className="p-4">
                  <h3 className="font-semibold">Business Professional</h3>
                  <p className="text-sm text-muted-foreground">Perfect for corporate websites</p>
                  <Button className="w-full mt-2" size="sm">Use Template</Button>
                </div>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow">
              <CardContent className="p-0">
                <div className="h-48 bg-gradient-to-br from-green-500 to-teal-600 rounded-t-lg flex items-center justify-center">
                  <Globe className="h-16 w-16 text-white" />
                </div>
                <div className="p-4">
                  <h3 className="font-semibold">Restaurant</h3>
                  <p className="text-sm text-muted-foreground">Ideal for food businesses</p>
                  <Button className="w-full mt-2" size="sm">Use Template</Button>
                </div>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow">
              <CardContent className="p-0">
                <div className="h-48 bg-gradient-to-br from-orange-500 to-red-600 rounded-t-lg flex items-center justify-center">
                  <Globe className="h-16 w-16 text-white" />
                </div>
                <div className="p-4">
                  <h3 className="font-semibold">E-commerce</h3>
                  <p className="text-sm text-muted-foreground">Built for online stores</p>
                  <Button className="w-full mt-2" size="sm">Use Template</Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      {/* My Websites */}
      <Card>
        <CardHeader>
          <CardTitle>My Websites</CardTitle>
          <CardDescription>
            Manage your existing websites
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-4">
                <div className="h-12 w-12 bg-primary/10 rounded-lg flex items-center justify-center">
                  <Globe className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold">TechCorp Solutions</h3>
                  <p className="text-sm text-muted-foreground">techcorp.socialbiz.com</p>
                  <div className="flex items-center space-x-2 mt-1">
                    <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">Published</span>
                    <span className="text-xs text-muted-foreground">Last updated: 2 days ago</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Button variant="outline" size="sm">
                  <Eye className="h-4 w-4 mr-1" />
                  Preview
                </Button>
                <Button variant="outline" size="sm">
                  <Edit className="h-4 w-4 mr-1" />
                  Edit
                </Button>
                <Button variant="outline" size="sm">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-4">
                <div className="h-12 w-12 bg-primary/10 rounded-lg flex items-center justify-center">
                  <Globe className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold">Bella Vista Restaurant</h3>
                  <p className="text-sm text-muted-foreground">bellavista.socialbiz.com</p>
                  <div className="flex items-center space-x-2 mt-1">
                    <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">Published</span>
                    <span className="text-xs text-muted-foreground">Last updated: 1 week ago</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Button variant="outline" size="sm">
                  <Eye className="h-4 w-4 mr-1" />
                  Preview
                </Button>
                <Button variant="outline" size="sm">
                  <Edit className="h-4 w-4 mr-1" />
                  Edit
                </Button>
                <Button variant="outline" size="sm">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-4">
                <div className="h-12 w-12 bg-primary/10 rounded-lg flex items-center justify-center">
                  <Globe className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold">Digital Marketing Pro</h3>
                  <p className="text-sm text-muted-foreground">dmp.socialbiz.com</p>
                  <div className="flex items-center space-x-2 mt-1">
                    <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">Draft</span>
                    <span className="text-xs text-muted-foreground">Last updated: 3 days ago</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Button variant="outline" size="sm">
                  <Eye className="h-4 w-4 mr-1" />
                  Preview
                </Button>
                <Button variant="outline" size="sm">
                  <Edit className="h-4 w-4 mr-1" />
                  Edit
                </Button>
                <Button variant="outline" size="sm">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default WebsiteBuilderPage;