import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function AdminCompanies() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Company Management</h1>
        <p className="text-gray-600">Manage companies and business listings.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Companies</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500">Company management coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}