import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function ForgotPasswordPage() {
  return (
    <div>
      <div className="mb-6">
        <Link
          to="/auth/login"
          className="flex items-center text-sm text-blue-600 hover:text-blue-500 mb-4"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to login
        </Link>
        <h2 className="text-3xl font-bold text-gray-900">Forgot password?</h2>
        <p className="mt-2 text-sm text-gray-600">
          Enter your email address and we'll send you a link to reset your password.
        </p>
      </div>

      <div className="text-center py-8">
        <p className="text-gray-500">Forgot password functionality coming soon...</p>
        <Button asChild className="mt-4">
          <Link to="/auth/login">Back to Login</Link>
        </Button>
      </div>
    </div>
  )
}