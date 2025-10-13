// User types
export interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: 'individual' | 'business_owner' | 'employee' | 'super_admin';
  profilePicture?: string;
  headline?: string;
  bio?: string;
  location?: string;
  website?: string;
  phone?: string;
  linkedinUrl?: string;
  twitterUrl?: string;
  skills: string[];
  experience: Experience[];
  education: Education[];
  isVerified: boolean;
  emailVerified: boolean;
  createdAt: string;
  lastLogin?: string;
}

export interface Experience {
  id?: number;
  title: string;
  company: string;
  location?: string;
  startDate: string;
  endDate?: string;
  current: boolean;
  description?: string;
}

export interface Education {
  id?: number;
  school: string;
  degree: string;
  field: string;
  startDate: string;
  endDate?: string;
  current: boolean;
  description?: string;
}

// Company types
export interface Company {
  id: number;
  ownerId: number;
  name: string;
  slug: string;
  description?: string;
  industry?: string;
  companySize: '1-10' | '11-50' | '51-200' | '201-500' | '501-1000' | '1000+';
  foundedYear?: number;
  website?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  logo?: string;
  coverImage?: string;
  isVerified: boolean;
  isActive: boolean;
  subscriptionPlan: 'free' | 'basic' | 'premium' | 'enterprise';
  subscriptionExpires?: string;
  employeeCount?: number;
  createdAt: string;
  updatedAt: string;
}

// Connection types
export interface Connection {
  id: number;
  requesterId: number;
  receiverId: number;
  status: 'pending' | 'accepted' | 'declined' | 'blocked';
  message?: string;
  connectionUserId: number;
  firstName: string;
  lastName: string;
  headline?: string;
  profilePicture?: string;
  location?: string;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

// Post types
export interface Post {
  id: number;
  userId: number;
  companyId?: number;
  content: string;
  mediaUrls: string[];
  postType: 'text' | 'image' | 'video' | 'link' | 'job' | 'event';
  visibility: 'public' | 'connections' | 'company';
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  userLiked: boolean;
  firstName: string;
  lastName: string;
  profilePicture?: string;
  headline?: string;
  companyName?: string;
  companyLogo?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PostComment {
  id: number;
  postId: number;
  userId: number;
  parentId?: number;
  content: string;
  likesCount: number;
  firstName: string;
  lastName: string;
  profilePicture?: string;
  headline?: string;
  createdAt: string;
  updatedAt: string;
}

// Business listing types
export interface BusinessListing {
  id: number;
  companyId: number;
  category: string;
  subcategory?: string;
  services: string[];
  pricingInfo?: string;
  businessHours: BusinessHours;
  contactPerson?: string;
  contactEmail?: string;
  contactPhone?: string;
  whatsappNumber?: string;
  rating: number;
  reviewsCount: number;
  viewsCount: number;
  isFeatured: boolean;
  isVerified: boolean;
  isActive: boolean;
  name: string;
  logo?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  phone?: string;
  email?: string;
  website?: string;
  companyVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessHours {
  monday?: { open: string; close: string; closed?: boolean };
  tuesday?: { open: string; close: string; closed?: boolean };
  wednesday?: { open: string; close: string; closed?: boolean };
  thursday?: { open: string; close: string; closed?: boolean };
  friday?: { open: string; close: string; closed?: boolean };
  saturday?: { open: string; close: string; closed?: boolean };
  sunday?: { open: string; close: string; closed?: boolean };
}

export interface BusinessReview {
  id: number;
  businessListingId: number;
  userId: number;
  rating: number;
  reviewText?: string;
  photos: string[];
  isVerified: boolean;
  helpfulCount: number;
  firstName: string;
  lastName: string;
  profilePicture?: string;
  createdAt: string;
  updatedAt: string;
}

// CRM types
export interface CRMContact {
  id: number;
  companyId: number;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  companyName?: string;
  position?: string;
  source: 'website' | 'referral' | 'social_media' | 'cold_call' | 'event' | 'other';
  status: 'lead' | 'prospect' | 'customer' | 'lost';
  priority: 'low' | 'medium' | 'high';
  tags: string[];
  notes?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  assignedTo?: number;
  lastContactDate?: string;
  nextFollowUp?: string;
  dealValue?: number;
  assignedFirstName?: string;
  assignedLastName?: string;
  assignedProfilePicture?: string;
  createdAt: string;
  updatedAt: string;
}

// Project types
export interface Project {
  id: number;
  companyId: number;
  name: string;
  description?: string;
  status: 'planning' | 'in_progress' | 'on_hold' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  startDate?: string;
  endDate?: string;
  budget?: number;
  actualCost?: number;
  progressPercentage: number;
  projectManagerId?: number;
  clientId?: number;
  tags: string[];
  attachments: string[];
  pmFirstName?: string;
  pmLastName?: string;
  pmProfilePicture?: string;
  clientFirstName?: string;
  clientLastName?: string;
  clientCompanyName?: string;
  totalTasks?: number;
  completedTasks?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectTask {
  id: number;
  projectId: number;
  title: string;
  description?: string;
  status: 'todo' | 'in_progress' | 'review' | 'completed';
  priority: 'low' | 'medium' | 'high';
  assignedTo?: number;
  dueDate?: string;
  estimatedHours?: number;
  actualHours?: number;
  parentTaskId?: number;
  orderIndex: number;
  assignedFirstName?: string;
  assignedLastName?: string;
  assignedProfilePicture?: string;
  createdAt: string;
  updatedAt: string;
}

// Invoice types
export interface Invoice {
  id: number;
  companyId: number;
  contactId?: number;
  invoiceNumber: string;
  title: string;
  description?: string;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  issueDate: string;
  dueDate: string;
  paidDate?: string;
  paymentMethod?: string;
  paymentReference?: string;
  notes?: string;
  termsConditions?: string;
  contactFirstName?: string;
  contactLastName?: string;
  contactCompanyName?: string;
  contactEmail?: string;
  items?: InvoiceItem[];
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceItem {
  id: number;
  invoiceId: number;
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

// Employee types
export interface Employee {
  id: number;
  companyId: number;
  userId: number;
  employeeId: string;
  position: string;
  department?: string;
  employmentType: 'full_time' | 'part_time' | 'contract' | 'intern';
  hireDate: string;
  salary?: number;
  salaryCurrency: string;
  managerId?: number;
  permissions: string[];
  isActive: boolean;
  terminationDate?: string;
  terminationReason?: string;
  firstName: string;
  lastName: string;
  email: string;
  profilePicture?: string;
  headline?: string;
  phone?: string;
  managerFirstName?: string;
  managerLastName?: string;
  createdAt: string;
  updatedAt: string;
}

// Notification types
export interface Notification {
  id: number;
  userId: number;
  type: string;
  title: string;
  message: string;
  data?: any;
  isRead: boolean;
  createdAt: string;
}

// API Response types
export interface ApiResponse<T = any> {
  success?: boolean;
  message?: string;
  data?: T;
  error?: boolean;
  errors?: any[];
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination?: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

// Form types
export interface LoginForm {
  email: string;
  password: string;
}

export interface RegisterForm {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: 'individual' | 'business_owner';
}

export interface ProfileForm {
  firstName: string;
  lastName: string;
  headline?: string;
  bio?: string;
  location?: string;
  website?: string;
  phone?: string;
  linkedinUrl?: string;
  twitterUrl?: string;
  skills: string[];
  experience: Experience[];
  education: Education[];
}

// Analytics types
export interface AnalyticsData {
  metrics: {
    employees: number;
    projects: {
      total: number;
      completed: number;
      inProgress: number;
    };
    revenue: {
      totalRevenue: number;
      paidInvoices: number;
    };
    crm: {
      totalContacts: number;
      customers: number;
      leads: number;
    };
  };
  recentActivity: Array<{
    type: string;
    title: string;
    action: string;
    createdAt: string;
  }>;
  revenueTrend: Array<{
    month: string;
    revenue: number;
    invoiceCount: number;
  }>;
  projectTrend: Array<{
    month: string;
    totalProjects: number;
    completedProjects: number;
  }>;
}

// Website builder types
export interface WebsiteTemplate {
  id: number;
  name: string;
  description?: string;
  category: string;
  previewImage?: string;
  templateData: any;
  isPremium: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserWebsite {
  id: number;
  companyId: number;
  templateId?: number;
  domain?: string;
  title: string;
  description?: string;
  contentData: any;
  isPublished: boolean;
  customCss?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  templateName?: string;
  templateCategory?: string;
  createdAt: string;
  updatedAt: string;
}

// Marketing types
export interface EmailCampaign {
  id: number;
  companyId: number;
  name: string;
  subject: string;
  content: string;
  senderName?: string;
  senderEmail?: string;
  status: 'draft' | 'scheduled' | 'sending' | 'sent' | 'paused';
  scheduledAt?: string;
  sentAt?: string;
  recipientsCount: number;
  openedCount: number;
  clickedCount: number;
  bouncedCount: number;
  createdAt: string;
  updatedAt: string;
}