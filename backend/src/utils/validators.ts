import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(['INDIVIDUAL', 'BUSINESS_OWNER', 'EMPLOYEE']).default('INDIVIDUAL'),
  profileData: z.any().optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const companySchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  industry: z.string().optional(),
  location: z.string().optional(),
});

export const postSchema = z.object({
  content: z.string().min(1),
  companyId: z.string().optional(),
  mediaUrl: z.string().url().optional(),
});

export const listingSchema = z.object({
  companyId: z.string(),
  category: z.string(),
  services: z.any().optional(),
  contactInfo: z.any().optional(),
  location: z.string().optional(),
  priceRange: z.string().optional(),
  hours: z.any().optional(),
});

export const reviewSchema = z.object({
  listingId: z.string(),
  rating: z.number().min(1).max(5),
  comment: z.string().optional(),
});

export const crmContactSchema = z.object({
  companyId: z.string(),
  name: z.string(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  status: z.string().optional(),
  source: z.string().optional(),
});

export const projectSchema = z.object({
  companyId: z.string(),
  name: z.string(),
  description: z.string().optional(),
  status: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const taskSchema = z.object({
  projectId: z.string(),
  title: z.string(),
  assigneeId: z.string().optional(),
  dueDate: z.string().optional(),
  status: z.string().optional(),
});

export const invoiceSchema = z.object({
  companyId: z.string(),
  contactId: z.string(),
  amount: z.number().positive(),
  status: z.string().optional(),
  dueDate: z.string().optional(),
});

export const messageSchema = z.object({
  receiverId: z.string(),
  content: z.string().min(1),
});

export const searchSchema = z.object({
  q: z.string().min(1),
  type: z.enum(['all','people','companies','posts','listings']).optional(),
});
