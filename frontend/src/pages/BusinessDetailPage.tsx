import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function BusinessDetailPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Business Details</h1>
      <Card>
        <CardHeader>
          <CardTitle>Business Information</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Business detail page coming soon...</p>
        </CardContent>
      </Card>
    </div>
  );
}
