import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { useAppStore } from '@/store/appStore'

// Layout components
import AuthLayout from '@/components/layout/AuthLayout'
import DashboardLayout from '@/components/layout/DashboardLayout'
import PublicLayout from '@/components/layout/PublicLayout'

// Auth pages
import LoginPage from '@/pages/auth/LoginPage'
import RegisterPage from '@/pages/auth/RegisterPage'
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage'
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage'

// Public pages
import LandingPage from '@/pages/public/LandingPage'
import BusinessDirectoryPage from '@/pages/public/BusinessDirectoryPage'
import BusinessDetailPage from '@/pages/public/BusinessDetailPage'

// Dashboard pages
import DashboardPage from '@/pages/dashboard/DashboardPage'
import ProfilePage from '@/pages/dashboard/ProfilePage'
import NetworkingPage from '@/pages/dashboard/NetworkingPage'
import ConnectionsPage from '@/pages/dashboard/ConnectionsPage'
import CompaniesPage from '@/pages/dashboard/CompaniesPage'
import CompanyDetailPage from '@/pages/dashboard/CompanyDetailPage'
import CRMPage from '@/pages/dashboard/CRMPage'
import ProjectsPage from '@/pages/dashboard/ProjectsPage'
import InvoicesPage from '@/pages/dashboard/InvoicesPage'
import WebsitePage from '@/pages/dashboard/WebsitePage'
import MarketingPage from '@/pages/dashboard/MarketingPage'
import AnalyticsPage from '@/pages/dashboard/AnalyticsPage'
import SettingsPage from '@/pages/dashboard/SettingsPage'

// Admin pages
import AdminDashboard from '@/pages/admin/AdminDashboard'
import AdminUsers from '@/pages/admin/AdminUsers'
import AdminCompanies from '@/pages/admin/AdminCompanies'
import AdminModeration from '@/pages/admin/AdminModeration'

// Components
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import ProtectedRoute from '@/components/auth/ProtectedRoute'

function App() {
  const { isAuthenticated, isLoading, checkAuth } = useAuthStore()
  const { setLoading } = useAppStore()

  useEffect(() => {
    const initAuth = async () => {
      setLoading(true)
      await checkAuth()
      setLoading(false)
    }

    initAuth()
  }, [checkAuth, setLoading])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<PublicLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="directory" element={<BusinessDirectoryPage />} />
        <Route path="directory/:listingId" element={<BusinessDetailPage />} />
      </Route>

      {/* Auth Routes */}
      <Route path="/auth" element={<AuthLayout />}>
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* Dashboard Routes */}
      <Route path="/dashboard" element={
        <ProtectedRoute>
          <DashboardLayout />
        </ProtectedRoute>
      }>
        <Route index element={<DashboardPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="networking" element={<NetworkingPage />} />
        <Route path="connections" element={<ConnectionsPage />} />
        <Route path="companies" element={<CompaniesPage />} />
        <Route path="companies/:companyId" element={<CompanyDetailPage />} />
        <Route path="crm" element={<CRMPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="invoices" element={<InvoicesPage />} />
        <Route path="website" element={<WebsitePage />} />
        <Route path="marketing" element={<MarketingPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      {/* Admin Routes */}
      <Route path="/admin" element={
        <ProtectedRoute requiredRole="super_admin">
          <DashboardLayout />
        </ProtectedRoute>
      }>
        <Route index element={<AdminDashboard />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="companies" element={<AdminCompanies />} />
        <Route path="moderation" element={<AdminModeration />} />
      </Route>

      {/* Redirects */}
      <Route path="/login" element={<Navigate to="/auth/login" replace />} />
      <Route path="/register" element={<Navigate to="/auth/register" replace />} />
      
      {/* Catch all - redirect to dashboard if authenticated, otherwise home */}
      <Route path="*" element={
        <Navigate to={isAuthenticated ? "/dashboard" : "/"} replace />
      } />
    </Routes>
  )
}

export default App