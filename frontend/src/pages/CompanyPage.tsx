import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function CompanyPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Company Profile</h1>
      <Card>
        <CardHeader>
          <CardTitle>Company Details</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Company page coming soon...</p>
        </CardContent>
      </Card>
    </div>
  );
}
