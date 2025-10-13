import 'express';

declare module 'express-serve-static-core' {
  interface Request {
    auth?: {
      userId: string;
      role: 'INDIVIDUAL' | 'BUSINESS_OWNER' | 'EMPLOYEE' | 'SUPER_ADMIN';
    };
  }
}
