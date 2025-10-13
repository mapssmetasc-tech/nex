import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { User } from '@/types'
import { authAPI } from '@/lib/api'
import toast from 'react-hot-toast'

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  
  // Actions
  login: (email: string, password: string) => Promise<void>
  register: (data: { email: string; password: string; firstName: string; lastName: string; role: string }) => Promise<void>
  logout: () => void
  updateUser: (userData: Partial<User>) => void
  refreshUser: () => Promise<void>
  checkAuth: () => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email: string, password: string) => {
        try {
          set({ isLoading: true })
          
          const response = await authAPI.login({ email, password })
          const { token, user } = response
          
          // Store token in localStorage
          localStorage.setItem('token', token)
          
          set({
            user,
            token,
            isAuthenticated: true,
            isLoading: false,
          })
          
          toast.success('Login successful!')
        } catch (error: any) {
          set({ isLoading: false })
          const message = error.response?.data?.message || 'Login failed'
          toast.error(message)
          throw error
        }
      },

      register: async (data) => {
        try {
          set({ isLoading: true })
          
          const response = await authAPI.register(data)
          const { token, user } = response
          
          // Store token in localStorage
          localStorage.setItem('token', token)
          
          set({
            user,
            token,
            isAuthenticated: true,
            isLoading: false,
          })
          
          toast.success('Registration successful!')
        } catch (error: any) {
          set({ isLoading: false })
          const message = error.response?.data?.message || 'Registration failed'
          toast.error(message)
          throw error
        }
      },

      logout: () => {
        // Clear localStorage
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        
        // Call logout API (fire and forget)
        authAPI.logout().catch(() => {
          // Ignore errors on logout
        })
        
        set({
          user: null,
          token: null,
          isAuthenticated: false,
        })
        
        toast.success('Logged out successfully')
      },

      updateUser: (userData) => {
        const currentUser = get().user
        if (currentUser) {
          const updatedUser = { ...currentUser, ...userData }
          set({ user: updatedUser })
        }
      },

      refreshUser: async () => {
        try {
          const response = await authAPI.getMe()
          const { user } = response
          
          set({ user })
        } catch (error) {
          console.error('Failed to refresh user:', error)
          // Don't logout on refresh failure to avoid infinite loops
        }
      },

      checkAuth: async () => {
        const token = localStorage.getItem('token')
        
        if (!token) {
          set({ isAuthenticated: false, user: null, token: null })
          return
        }
        
        try {
          set({ isLoading: true })
          
          const response = await authAPI.getMe()
          const { user } = response
          
          set({
            user,
            token,
            isAuthenticated: true,
            isLoading: false,
          })
        } catch (error) {
          // Token is invalid, clear auth state
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
          })
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)