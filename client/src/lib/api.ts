import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios'
import toast from 'react-hot-toast'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

class ApiClient {
  private client: AxiosInstance

  constructor() {
    this.client = axios.create({
      baseURL: `${API_URL}/api`,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    this.setupInterceptors()
  }

  private setupInterceptors() {
    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('token')
        if (token) {
          config.headers.Authorization = `Bearer ${token}`
        }
        return config
      },
      (error) => {
        return Promise.reject(error)
      }
    )

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          window.location.href = '/login'
          toast.error('Session expired. Please login again.')
        } else if (error.response?.status >= 500) {
          toast.error('Server error. Please try again later.')
        } else if (error.response?.data?.message) {
          toast.error(error.response.data.message)
        } else if (error.message) {
          toast.error(error.message)
        }
        
        return Promise.reject(error)
      }
    )
  }

  // Generic HTTP methods
  async get<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response: AxiosResponse<T> = await this.client.get(url, config)
    return response.data
  }

  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response: AxiosResponse<T> = await this.client.post(url, data, config)
    return response.data
  }

  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response: AxiosResponse<T> = await this.client.put(url, data, config)
    return response.data
  }

  async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response: AxiosResponse<T> = await this.client.delete(url, config)
    return response.data
  }

  // File upload
  async uploadFile<T = any>(url: string, file: File, onProgress?: (progress: number) => void): Promise<T> {
    const formData = new FormData()
    formData.append('file', file)

    const config: AxiosRequestConfig = {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total)
          onProgress(progress)
        }
      },
    }

    const response: AxiosResponse<T> = await this.client.post(url, formData, config)
    return response.data
  }

  // Multiple file upload
  async uploadFiles<T = any>(url: string, files: File[], fieldName: string = 'files', onProgress?: (progress: number) => void): Promise<T> {
    const formData = new FormData()
    files.forEach(file => {
      formData.append(fieldName, file)
    })

    const config: AxiosRequestConfig = {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total)
          onProgress(progress)
        }
      },
    }

    const response: AxiosResponse<T> = await this.client.post(url, formData, config)
    return response.data
  }

  // Download file
  async downloadFile(url: string, filename?: string): Promise<void> {
    const response = await this.client.get(url, {
      responseType: 'blob',
    })

    const blob = new Blob([response.data])
    const downloadUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = filename || 'download'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(downloadUrl)
  }
}

// Create and export API client instance
export const api = new ApiClient()

// Auth API
export const authAPI = {
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  
  register: (data: { email: string; password: string; firstName: string; lastName: string; role: string }) =>
    api.post('/auth/register', data),
  
  logout: () =>
    api.post('/auth/logout'),
  
  getMe: () =>
    api.get('/auth/me'),
  
  refreshToken: () =>
    api.post('/auth/refresh'),
  
  forgotPassword: (email: string) =>
    api.post('/auth/forgot-password', { email }),
  
  resetPassword: (token: string, password: string) =>
    api.post('/auth/reset-password', { token, password }),
}

// Users API
export const usersAPI = {
  getProfile: () =>
    api.get('/users/profile'),
  
  updateProfile: (data: any) =>
    api.put('/users/profile', data),
  
  uploadProfilePicture: (file: File) =>
    api.uploadFile('/users/profile/picture', file),
  
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put('/users/password', data),
  
  searchUsers: (params: any) =>
    api.get('/users/search', { params }),
  
  getUserById: (userId: number) =>
    api.get(`/users/${userId}`),
  
  getUserCompanies: (userId: number) =>
    api.get(`/users/${userId}/companies`),
  
  deactivateAccount: () =>
    api.delete('/users/account'),
}

// Companies API
export const companiesAPI = {
  getCompanies: () =>
    api.get('/companies'),
  
  createCompany: (data: any) =>
    api.post('/companies', data),
  
  getCompany: (companyId: number) =>
    api.get(`/companies/${companyId}`),
  
  updateCompany: (companyId: number, data: any) =>
    api.put(`/companies/${companyId}`, data),
  
  deleteCompany: (companyId: number) =>
    api.delete(`/companies/${companyId}`),
  
  uploadLogo: (companyId: number, file: File) =>
    api.uploadFile(`/companies/${companyId}/logo`, file),
  
  uploadCover: (companyId: number, file: File) =>
    api.uploadFile(`/companies/${companyId}/cover`, file),
  
  getEmployees: (companyId: number) =>
    api.get(`/companies/${companyId}/employees`),
  
  addEmployee: (companyId: number, data: any) =>
    api.post(`/companies/${companyId}/employees`, data),
  
  updateEmployee: (companyId: number, employeeId: number, data: any) =>
    api.put(`/companies/${companyId}/employees/${employeeId}`, data),
  
  removeEmployee: (companyId: number, employeeId: number, data?: any) =>
    api.delete(`/companies/${companyId}/employees/${employeeId}`, { data }),
}

// Connections API
export const connectionsAPI = {
  getConnections: (params?: any) =>
    api.get('/connections', { params }),
  
  getConnectionRequests: (params?: any) =>
    api.get('/connections/requests', { params }),
  
  getSentRequests: (params?: any) =>
    api.get('/connections/sent', { params }),
  
  sendConnectionRequest: (data: { userId: number; message?: string }) =>
    api.post('/connections/request', data),
  
  respondToRequest: (connectionId: number, action: 'accept' | 'decline') =>
    api.put(`/connections/request/${connectionId}`, { action }),
  
  removeConnection: (connectionId: number) =>
    api.delete(`/connections/${connectionId}`),
  
  blockUser: (userId: number) =>
    api.post('/connections/block', { userId }),
  
  unblockUser: (userId: number) =>
    api.delete(`/connections/block/${userId}`),
  
  getMutualConnections: (userId: number) =>
    api.get(`/connections/mutual/${userId}`),
  
  getConnectionSuggestions: (params?: any) =>
    api.get('/connections/suggestions', { params }),
}

// Posts API
export const postsAPI = {
  getFeed: (params?: any) =>
    api.get('/posts/feed', { params }),
  
  getUserPosts: (userId: number, params?: any) =>
    api.get(`/posts/user/${userId}`, { params }),
  
  createPost: (data: any, files?: File[]) => {
    if (files && files.length > 0) {
      return api.uploadFiles('/posts', files, 'media', undefined)
    }
    return api.post('/posts', data)
  },
  
  getPost: (postId: number) =>
    api.get(`/posts/${postId}`),
  
  updatePost: (postId: number, data: any) =>
    api.put(`/posts/${postId}`, data),
  
  deletePost: (postId: number) =>
    api.delete(`/posts/${postId}`),
  
  likePost: (postId: number) =>
    api.post(`/posts/${postId}/like`),
  
  getComments: (postId: number, params?: any) =>
    api.get(`/posts/${postId}/comments`, { params }),
  
  addComment: (postId: number, data: { content: string; parentId?: number }) =>
    api.post(`/posts/${postId}/comments`, data),
  
  deleteComment: (postId: number, commentId: number) =>
    api.delete(`/posts/${postId}/comments/${commentId}`),
}

// Business API
export const businessAPI = {
  getListings: (params?: any) =>
    api.get('/business/listings', { params }),
  
  getCategories: () =>
    api.get('/business/categories'),
  
  getListing: (listingId: number) =>
    api.get(`/business/listings/${listingId}`),
  
  createListing: (companyId: number, data: any) =>
    api.post(`/business/listings`, { ...data, companyId }),
  
  updateListing: (listingId: number, data: any) =>
    api.put(`/business/listings/${listingId}`, data),
  
  getReviews: (listingId: number, params?: any) =>
    api.get(`/business/listings/${listingId}/reviews`, { params }),
  
  addReview: (listingId: number, data: any) =>
    api.post(`/business/listings/${listingId}/reviews`, data),
  
  updateReview: (reviewId: number, data: any) =>
    api.put(`/business/reviews/${reviewId}`, data),
  
  deleteReview: (reviewId: number) =>
    api.delete(`/business/reviews/${reviewId}`),
  
  markReviewHelpful: (reviewId: number) =>
    api.post(`/business/reviews/${reviewId}/helpful`),
  
  searchBusinesses: (params: any) =>
    api.get('/business/search', { params }),
}

// CRM API
export const crmAPI = {
  getContacts: (companyId: number, params?: any) =>
    api.get(`/crm/${companyId}/contacts`, { params }),
  
  getContact: (companyId: number, contactId: number) =>
    api.get(`/crm/${companyId}/contacts/${contactId}`),
  
  createContact: (companyId: number, data: any) =>
    api.post(`/crm/${companyId}/contacts`, data),
  
  updateContact: (companyId: number, contactId: number, data: any) =>
    api.put(`/crm/${companyId}/contacts/${contactId}`, data),
  
  deleteContact: (companyId: number, contactId: number) =>
    api.delete(`/crm/${companyId}/contacts/${contactId}`),
  
  getPipeline: (companyId: number) =>
    api.get(`/crm/${companyId}/pipeline`),
  
  importContacts: (companyId: number, contacts: any[]) =>
    api.post(`/crm/${companyId}/contacts/import`, { contacts }),
  
  exportContacts: (companyId: number, params?: any) =>
    api.get(`/crm/${companyId}/contacts/export`, { params }),
}

// Projects API
export const projectsAPI = {
  getProjects: (companyId: number, params?: any) =>
    api.get(`/projects/${companyId}/projects`, { params }),
  
  getProject: (companyId: number, projectId: number) =>
    api.get(`/projects/${companyId}/projects/${projectId}`),
  
  createProject: (companyId: number, data: any) =>
    api.post(`/projects/${companyId}/projects`, data),
  
  updateProject: (companyId: number, projectId: number, data: any) =>
    api.put(`/projects/${companyId}/projects/${projectId}`, data),
  
  deleteProject: (companyId: number, projectId: number) =>
    api.delete(`/projects/${companyId}/projects/${projectId}`),
  
  getTasks: (companyId: number, projectId: number, params?: any) =>
    api.get(`/projects/${companyId}/projects/${projectId}/tasks`, { params }),
  
  createTask: (companyId: number, projectId: number, data: any) =>
    api.post(`/projects/${companyId}/projects/${projectId}/tasks`, data),
  
  updateTask: (companyId: number, projectId: number, taskId: number, data: any) =>
    api.put(`/projects/${companyId}/projects/${projectId}/tasks/${taskId}`, data),
  
  deleteTask: (companyId: number, projectId: number, taskId: number) =>
    api.delete(`/projects/${companyId}/projects/${projectId}/tasks/${taskId}`),
  
  getProjectStats: (companyId: number) =>
    api.get(`/projects/${companyId}/projects/stats`),
}

// Invoices API
export const invoicesAPI = {
  getInvoices: (companyId: number, params?: any) =>
    api.get(`/invoices/${companyId}/invoices`, { params }),
  
  getInvoice: (companyId: number, invoiceId: number) =>
    api.get(`/invoices/${companyId}/invoices/${invoiceId}`),
  
  createInvoice: (companyId: number, data: any) =>
    api.post(`/invoices/${companyId}/invoices`, data),
  
  updateInvoice: (companyId: number, invoiceId: number, data: any) =>
    api.put(`/invoices/${companyId}/invoices/${invoiceId}`, data),
  
  deleteInvoice: (companyId: number, invoiceId: number) =>
    api.delete(`/invoices/${companyId}/invoices/${invoiceId}`),
  
  sendInvoice: (companyId: number, invoiceId: number) =>
    api.post(`/invoices/${companyId}/invoices/${invoiceId}/send`),
  
  recordPayment: (companyId: number, invoiceId: number, data: any) =>
    api.post(`/invoices/${companyId}/invoices/${invoiceId}/payment`, data),
  
  getInvoiceStats: (companyId: number) =>
    api.get(`/invoices/${companyId}/invoices/stats`),
  
  generatePDF: (companyId: number, invoiceId: number) =>
    api.get(`/invoices/${companyId}/invoices/${invoiceId}/pdf`),
}

// Analytics API
export const analyticsAPI = {
  getDashboard: (companyId: number, params?: any) =>
    api.get(`/analytics/${companyId}/dashboard`, { params }),
  
  getSocialAnalytics: (userId?: number) =>
    api.get(`/analytics/social${userId ? `/${userId}` : ''}`),
  
  getBusinessAnalytics: (listingId: number) =>
    api.get(`/analytics/business/${listingId}`),
  
  getPlatformAnalytics: () =>
    api.get('/analytics/platform'),
  
  exportAnalytics: (companyId: number, params?: any) =>
    api.get(`/analytics/${companyId}/export`, { params }),
}

// Websites API
export const websitesAPI = {
  getTemplates: (params?: any) =>
    api.get('/websites/templates', { params }),
  
  getWebsite: (companyId: number) =>
    api.get(`/websites/${companyId}/website`),
  
  saveWebsite: (companyId: number, data: any) =>
    api.put(`/websites/${companyId}/website`, data),
  
  publishWebsite: (companyId: number, isPublished: boolean) =>
    api.post(`/websites/${companyId}/website/publish`, { isPublished }),
  
  getPublicWebsite: (domain: string) =>
    api.get(`/websites/public/${domain}`),
  
  generateDomain: (companyId: number, subdomain: string) =>
    api.post(`/websites/${companyId}/website/domain`, { subdomain }),
}

// Marketing API
export const marketingAPI = {
  getCampaigns: (companyId: number, params?: any) =>
    api.get(`/marketing/${companyId}/campaigns`, { params }),
  
  getCampaign: (companyId: number, campaignId: number) =>
    api.get(`/marketing/${companyId}/campaigns/${campaignId}`),
  
  createCampaign: (companyId: number, data: any) =>
    api.post(`/marketing/${companyId}/campaigns`, data),
  
  updateCampaign: (companyId: number, campaignId: number, data: any) =>
    api.put(`/marketing/${companyId}/campaigns/${campaignId}`, data),
  
  deleteCampaign: (companyId: number, campaignId: number) =>
    api.delete(`/marketing/${companyId}/campaigns/${campaignId}`),
  
  sendCampaign: (companyId: number, campaignId: number, data: any) =>
    api.post(`/marketing/${companyId}/campaigns/${campaignId}/send`, data),
  
  getCampaignAnalytics: (companyId: number, campaignId: number) =>
    api.get(`/marketing/${companyId}/campaigns/${campaignId}/analytics`),
  
  getMarketingDashboard: (companyId: number) =>
    api.get(`/marketing/${companyId}/dashboard`),
  
  getEmailTemplates: (companyId: number) =>
    api.get(`/marketing/${companyId}/templates`),
}

// Admin API
export const adminAPI = {
  getOverview: () =>
    api.get('/admin/overview'),
  
  getUsers: (params?: any) =>
    api.get('/admin/users', { params }),
  
  updateUserStatus: (userId: number, data: any) =>
    api.put(`/admin/users/${userId}/status`, data),
  
  getCompanies: (params?: any) =>
    api.get('/admin/companies', { params }),
  
  verifyCompany: (companyId: number, data: any) =>
    api.put(`/admin/companies/${companyId}/verify`, data),
  
  getModerationPosts: (params?: any) =>
    api.get('/admin/moderation/posts', { params }),
  
  moderatePost: (postId: number, data: any) =>
    api.put(`/admin/moderation/posts/${postId}`, data),
  
  getModerationListings: (params?: any) =>
    api.get('/admin/moderation/listings', { params }),
  
  moderateListing: (listingId: number, data: any) =>
    api.put(`/admin/moderation/listings/${listingId}`, data),
  
  getStats: (params?: any) =>
    api.get('/admin/stats', { params }),
  
  sendAnnouncement: (data: any) =>
    api.post('/admin/announcements', data),
}