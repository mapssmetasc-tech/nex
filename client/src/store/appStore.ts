import { create } from 'zustand'
import { Company, Notification } from '@/types'

interface AppState {
  // UI State
  sidebarOpen: boolean
  darkMode: boolean
  
  // Current company context
  currentCompany: Company | null
  companies: Company[]
  
  // Notifications
  notifications: Notification[]
  unreadCount: number
  
  // Loading states
  isLoading: boolean
  
  // Actions
  setSidebarOpen: (open: boolean) => void
  toggleSidebar: () => void
  setDarkMode: (dark: boolean) => void
  toggleDarkMode: () => void
  
  setCurrentCompany: (company: Company | null) => void
  setCompanies: (companies: Company[]) => void
  addCompany: (company: Company) => void
  updateCompany: (companyId: number, updates: Partial<Company>) => void
  removeCompany: (companyId: number) => void
  
  setNotifications: (notifications: Notification[]) => void
  addNotification: (notification: Notification) => void
  markNotificationRead: (notificationId: number) => void
  markAllNotificationsRead: () => void
  removeNotification: (notificationId: number) => void
  
  setLoading: (loading: boolean) => void
}

export const useAppStore = create<AppState>((set, get) => ({
  // UI State
  sidebarOpen: true,
  darkMode: false,
  
  // Current company context
  currentCompany: null,
  companies: [],
  
  // Notifications
  notifications: [],
  unreadCount: 0,
  
  // Loading states
  isLoading: false,
  
  // Actions
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  
  setDarkMode: (dark) => {
    set({ darkMode: dark })
    if (dark) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
    localStorage.setItem('darkMode', JSON.stringify(dark))
  },
  
  toggleDarkMode: () => {
    const { darkMode } = get()
    get().setDarkMode(!darkMode)
  },
  
  setCurrentCompany: (company) => set({ currentCompany: company }),
  
  setCompanies: (companies) => set({ companies }),
  
  addCompany: (company) => set((state) => ({
    companies: [...state.companies, company]
  })),
  
  updateCompany: (companyId, updates) => set((state) => ({
    companies: state.companies.map(company =>
      company.id === companyId ? { ...company, ...updates } : company
    ),
    currentCompany: state.currentCompany?.id === companyId
      ? { ...state.currentCompany, ...updates }
      : state.currentCompany
  })),
  
  removeCompany: (companyId) => set((state) => ({
    companies: state.companies.filter(company => company.id !== companyId),
    currentCompany: state.currentCompany?.id === companyId ? null : state.currentCompany
  })),
  
  setNotifications: (notifications) => {
    const unreadCount = notifications.filter(n => !n.isRead).length
    set({ notifications, unreadCount })
  },
  
  addNotification: (notification) => set((state) => ({
    notifications: [notification, ...state.notifications],
    unreadCount: notification.isRead ? state.unreadCount : state.unreadCount + 1
  })),
  
  markNotificationRead: (notificationId) => set((state) => {
    const notifications = state.notifications.map(notification =>
      notification.id === notificationId
        ? { ...notification, isRead: true }
        : notification
    )
    const unreadCount = notifications.filter(n => !n.isRead).length
    return { notifications, unreadCount }
  }),
  
  markAllNotificationsRead: () => set((state) => ({
    notifications: state.notifications.map(notification => ({
      ...notification,
      isRead: true
    })),
    unreadCount: 0
  })),
  
  removeNotification: (notificationId) => set((state) => {
    const notifications = state.notifications.filter(n => n.id !== notificationId)
    const unreadCount = notifications.filter(n => !n.isRead).length
    return { notifications, unreadCount }
  }),
  
  setLoading: (loading) => set({ isLoading: loading }),
}))

// Initialize dark mode from localStorage
const savedDarkMode = localStorage.getItem('darkMode')
if (savedDarkMode) {
  const isDark = JSON.parse(savedDarkMode)
  useAppStore.getState().setDarkMode(isDark)
}