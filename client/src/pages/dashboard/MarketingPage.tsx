import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function MarketingPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Marketing</h1>
        <p className="text-gray-600">Manage your marketing campaigns and automation.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Marketing Tools</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500">Marketing tools coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}