import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function AdminDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
        <p className="text-gray-600">Platform administration and management.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Admin Panel</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500">Admin dashboard coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}