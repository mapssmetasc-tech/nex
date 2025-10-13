import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, MapPin, Star, Building2 } from 'lucide-react';
import { listingAPI } from '@/lib/api';

interface BusinessListing {
  id: number;
  company: {
    name: string;
    logo?: string;
    location?: string;
    city?: string;
    rating: number;
    reviewsCount: number;
  };
  category: string;
  services: string[];
  priceRange?: string;
}

export default function DirectoryPage() {
  const [listings, setListings] = useState<BusinessListing[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadListings();
  }, []);

  const loadListings = async (search?: string) => {
    try {
      const response = await listingAPI.getAll({ search });
      setListings(response.data.listings);
    } catch (error) {
      console.error('Error loading listings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    loadListings(searchTerm);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg">Loading directory...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Business Directory</h1>
        <p className="text-muted-foreground">
          Discover local businesses and professional services
        </p>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search businesses, services, categories..."
                className="pl-10"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              />
            </div>
            <Button onClick={handleSearch}>Search</Button>
          </div>
        </CardContent>
      </Card>

      {/* Listings Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {listings.length === 0 ? (
          <div className="col-span-full">
            <Card>
              <CardContent className="py-12 text-center">
                <Building2 className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">
                  No businesses found. Try a different search.
                </p>
              </CardContent>
            </Card>
          </div>
        ) : (
          listings.map((listing) => (
            <Link key={listing.id} to={`/directory/${listing.id}`}>
              <Card className="h-full hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start gap-4">
                    {listing.company.logo ? (
                      <img
                        src={listing.company.logo}
                        alt={listing.company.name}
                        className="w-16 h-16 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Building2 className="w-8 h-8 text-primary" />
                      </div>
                    )}
                    <div className="flex-1">
                      <CardTitle className="text-lg">
                        {listing.company.name}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-1 mt-1">
                        <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                        <span>{listing.company.rating.toFixed(1)}</span>
                        <span className="text-muted-foreground">
                          ({listing.company.reviewsCount} reviews)
                        </span>
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="w-4 h-4" />
                      <span>{listing.company.city || listing.company.location}</span>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {listing.services.slice(0, 3).map((service, index) => (
                        <span
                          key={index}
                          className="px-2 py-1 text-xs bg-primary/10 text-primary rounded"
                        >
                          {service}
                        </span>
                      ))}
                    </div>
                    {listing.priceRange && (
                      <div className="text-sm font-medium text-green-600">
                        {listing.priceRange}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
