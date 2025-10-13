import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function ConnectionsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Connections</h1>
        <p className="text-gray-600">Manage your professional connections and network.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Connections Management</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500">Connections management coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}