import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Search, MapPin, Star, Filter } from 'lucide-react';

const BusinessDirectoryPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-foreground">Business Directory</h1>
        <Button>
          <Filter className="mr-2 h-4 w-4" />
          Filters
        </Button>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search for businesses, services, or locations..."
                className="pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm">Restaurants</Button>
              <Button variant="outline" size="sm">Technology</Button>
              <Button variant="outline" size="sm">Healthcare</Button>
              <Button variant="outline" size="sm">Finance</Button>
              <Button variant="outline" size="sm">Education</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Featured Businesses */}
      <Card>
        <CardHeader>
          <CardTitle>Featured Businesses</CardTitle>
          <CardDescription>
            Highly rated businesses in your area
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Sample business cards */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold">TechCorp Solutions</h3>
                    <p className="text-sm text-muted-foreground">Technology Consulting</p>
                    <div className="flex items-center mt-2">
                      <Star className="h-4 w-4 text-yellow-500 fill-current" />
                      <span className="ml-1 text-sm">4.8 (24 reviews)</span>
                    </div>
                    <div className="flex items-center mt-1">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <span className="ml-1 text-sm text-muted-foreground">New York, NY</span>
                    </div>
                  </div>
                </div>
                <Button className="w-full mt-4" size="sm">
                  View Details
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold">Bella Vista Restaurant</h3>
                    <p className="text-sm text-muted-foreground">Fine Dining</p>
                    <div className="flex items-center mt-2">
                      <Star className="h-4 w-4 text-yellow-500 fill-current" />
                      <span className="ml-1 text-sm">4.6 (18 reviews)</span>
                    </div>
                    <div className="flex items-center mt-1">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <span className="ml-1 text-sm text-muted-foreground">Chicago, IL</span>
                    </div>
                  </div>
                </div>
                <Button className="w-full mt-4" size="sm">
                  View Details
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold">Digital Marketing Pro</h3>
                    <p className="text-sm text-muted-foreground">Marketing Agency</p>
                    <div className="flex items-center mt-2">
                      <Star className="h-4 w-4 text-yellow-500 fill-current" />
                      <span className="ml-1 text-sm">4.7 (31 reviews)</span>
                    </div>
                    <div className="flex items-center mt-1">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <span className="ml-1 text-sm text-muted-foreground">San Francisco, CA</span>
                    </div>
                  </div>
                </div>
                <Button className="w-full mt-4" size="sm">
                  View Details
                </Button>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default BusinessDirectoryPage;