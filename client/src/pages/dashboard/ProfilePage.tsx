import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Profile</h1>
        <p className="text-gray-600">Manage your professional profile and settings.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile Management</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500 mb-4">Profile management coming soon...</p>
            <p className="text-sm text-gray-400">
              This will include profile editing, photo upload, skills, experience, and more.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}