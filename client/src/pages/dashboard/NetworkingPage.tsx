import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function NetworkingPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Networking</h1>
        <p className="text-gray-600">Connect with professionals and share updates.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Professional Feed</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500 mb-4">Professional networking feed coming soon...</p>
            <p className="text-sm text-gray-400">
              This will include posts, likes, comments, shares, and professional updates.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}