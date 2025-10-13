import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

export default function ResetPasswordPage() {
  return (
    <div>
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-gray-900">Reset password</h2>
        <p className="mt-2 text-sm text-gray-600">
          Enter your new password below.
        </p>
      </div>

      <div className="text-center py-8">
        <p className="text-gray-500">Reset password functionality coming soon...</p>
        <Button asChild className="mt-4">
          <Link to="/auth/login">Back to Login</Link>
        </Button>
      </div>
    </div>
  )
}