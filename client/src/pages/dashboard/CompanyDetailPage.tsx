import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function CompanyDetailPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Company Details</h1>
        <p className="text-gray-600">View and manage company information.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Company Information</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500">Company details coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}