import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function ProjectsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Projects</h1>
        <p className="text-gray-600">Manage your projects and tasks.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Project Management</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500">Project management coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}