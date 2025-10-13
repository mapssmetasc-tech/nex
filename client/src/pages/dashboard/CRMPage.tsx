import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function CRMPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">CRM</h1>
        <p className="text-gray-600">Manage your customer relationships and sales pipeline.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Customer Relationship Management</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500">CRM functionality coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}