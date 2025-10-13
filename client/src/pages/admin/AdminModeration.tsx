import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function AdminModeration() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Content Moderation</h1>
        <p className="text-gray-600">Review and moderate platform content.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Moderation Queue</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500">Content moderation coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}