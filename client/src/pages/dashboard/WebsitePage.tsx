import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function WebsitePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Website Builder</h1>
        <p className="text-gray-600">Create and manage your business website.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Website Builder</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500">Website builder coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}