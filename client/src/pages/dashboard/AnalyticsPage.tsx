import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
        <p className="text-gray-600">View your business analytics and insights.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Analytics Dashboard</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500">Analytics dashboard coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}