import axios from 'axios';

const API_URL = '/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle response errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;

// Auth APIs
export const authAPI = {
  register: (data: any) => api.post('/auth/register', data),
  login: (data: any) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data: any) => api.put('/auth/profile', data),
};

// Company APIs
export const companyAPI = {
  create: (data: any) => api.post('/companies', data),
  getAll: (params?: any) => api.get('/companies', { params }),
  getMy: () => api.get('/companies/my'),
  getById: (id: number) => api.get(`/companies/${id}`),
  update: (id: number, data: any) => api.put(`/companies/${id}`, data),
  delete: (id: number) => api.delete(`/companies/${id}`),
};

// Post APIs
export const postAPI = {
  create: (data: any) => api.post('/posts', data),
  getAll: (params?: any) => api.get('/posts', { params }),
  getById: (id: number) => api.get(`/posts/${id}`),
  like: (id: number) => api.post(`/posts/${id}/like`),
  comment: (id: number, content: string) => api.post(`/posts/${id}/comment`, { content }),
  delete: (id: number) => api.delete(`/posts/${id}`),
};

// Connection APIs
export const connectionAPI = {
  sendRequest: (receiverId: number, message?: string) => 
    api.post('/connections/request', { receiver_id: receiverId, message }),
  accept: (id: number) => api.put(`/connections/${id}/accept`),
  decline: (id: number) => api.put(`/connections/${id}/decline`),
  getConnections: () => api.get('/connections'),
  getRequests: () => api.get('/connections/requests'),
  getSuggestions: () => api.get('/connections/suggestions'),
  remove: (id: number) => api.delete(`/connections/${id}`),
};

// Listing APIs
export const listingAPI = {
  create: (data: any) => api.post('/listings', data),
  getAll: (params?: any) => api.get('/listings', { params }),
  getById: (id: number) => api.get(`/listings/${id}`),
  update: (id: number, data: any) => api.put(`/listings/${id}`, data),
  addReview: (id: number, data: any) => api.post(`/listings/${id}/review`, data),
};

// CRM APIs
export const crmAPI = {
  createContact: (data: any) => api.post('/crm/contacts', data),
  getContacts: (params: any) => api.get('/crm/contacts', { params }),
  getContact: (id: number) => api.get(`/crm/contacts/${id}`),
  updateContact: (id: number, data: any) => api.put(`/crm/contacts/${id}`, data),
  addActivity: (data: any) => api.post('/crm/activities', data),
  getPipeline: (companyId: number) => api.get('/crm/pipeline', { params: { company_id: companyId } }),
};

// Project APIs
export const projectAPI = {
  create: (data: any) => api.post('/projects', data),
  getAll: (params: any) => api.get('/projects', { params }),
  getById: (id: number) => api.get(`/projects/${id}`),
  update: (id: number, data: any) => api.put(`/projects/${id}`, data),
  addTask: (projectId: number, data: any) => api.post(`/projects/${projectId}/tasks`, data),
  updateTask: (projectId: number, taskId: number, data: any) => 
    api.put(`/projects/${projectId}/tasks/${taskId}`, data),
};

// Invoice APIs
export const invoiceAPI = {
  create: (data: any) => api.post('/invoices', data),
  getAll: (params: any) => api.get('/invoices', { params }),
  getById: (id: number) => api.get(`/invoices/${id}`),
  update: (id: number, data: any) => api.put(`/invoices/${id}`, data),
};

// Employee APIs
export const employeeAPI = {
  create: (data: any) => api.post('/employees', data),
  getAll: (params: any) => api.get('/employees', { params }),
  getById: (id: number) => api.get(`/employees/${id}`),
  update: (id: number, data: any) => api.put(`/employees/${id}`, data),
  delete: (id: number) => api.delete(`/employees/${id}`),
};

// Notification APIs
export const notificationAPI = {
  getAll: (params?: any) => api.get('/notifications', { params }),
  markAsRead: (id: number) => api.put(`/notifications/${id}/read`),
  markAllAsRead: () => api.put('/notifications/read-all'),
  getUnreadCount: () => api.get('/notifications/unread-count'),
};

// Analytics APIs
export const analyticsAPI = {
  getDashboard: (companyId: number) => 
    api.get('/analytics/dashboard', { params: { company_id: companyId } }),
};
