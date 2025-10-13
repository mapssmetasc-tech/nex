import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function CompaniesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Companies</h1>
        <p className="text-gray-600">Manage your companies and business entities.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Company Management</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500">Company management coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}