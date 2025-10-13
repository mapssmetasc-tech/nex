# Social Business Network Platform

A comprehensive multi-tenant SaaS platform that combines LinkedIn-style professional networking, Justdial-style local business discovery, and complete business management tools. Scale from freelancer to managing 10,000+ employee companies.

## 🚀 Features

### 🤝 Professional Networking (LinkedIn-style)
- **User Profiles**: Professional profiles with skills, experience, education
- **Connections**: Send/accept connection requests with messaging
- **Professional Feed**: Posts, likes, comments, shares with engagement tracking
- **Groups & Discussions**: Industry-specific professional groups
- **Job Board**: Post jobs and apply to opportunities
- **Endorsements**: Skill endorsements and professional recommendations
- **People Discovery**: Find professionals by skills, location, industry

### 🏢 Business Directory (Justdial-style)
- **Business Listings**: Comprehensive business profiles with photos and info
- **Category Search**: Browse businesses by category and subcategory
- **Location-based Discovery**: Find businesses near you with map integration
- **Reviews & Ratings**: 5-star rating system with detailed reviews
- **Advanced Filters**: Filter by rating, price range, hours, verified status
- **Booking System**: Direct inquiry and appointment booking
- **Business Hours**: Display operating hours and availability
- **Verified Badges**: Verified business status and premium listings

### 📊 Business Management Suite
- **Multi-Company Dashboard**: Manage multiple businesses from one account
- **CRM System**: Complete customer relationship management
  - Contact management with lead scoring
  - Sales pipeline with kanban board
  - Activity tracking and follow-up reminders
  - Deal management and revenue forecasting
- **Project Management**: 
  - Project planning with tasks and milestones
  - Team collaboration and assignment
  - Progress tracking and reporting
  - Time tracking and resource management
- **Invoice & Billing**:
  - Professional invoice generation
  - Payment tracking and reminders
  - Multi-currency support
  - Tax calculation and reporting
- **Employee Management**:
  - Employee profiles and permissions
  - Role-based access control
  - Basic HR functions and records
  - Performance tracking

### 🌐 Website Builder
- **Drag-and-Drop Editor**: Visual website builder with live preview
- **Industry Templates**: Pre-designed templates for different business types
- **Mobile Responsive**: Automatic mobile optimization
- **SEO Tools**: Built-in SEO optimization and meta tag management
- **Custom Domains**: Connect your own domain name
- **E-commerce Ready**: Basic online store functionality
- **Contact Forms**: Integrated lead capture forms

### 📈 Marketing & Analytics
- **Email Campaigns**: Design and send professional email campaigns
- **Marketing Automation**: Automated follow-up sequences
- **Customer Segmentation**: Target specific customer groups
- **Social Media Integration**: Schedule and manage social posts
- **Analytics Dashboard**: Comprehensive business analytics
- **Performance Tracking**: Monitor growth and engagement metrics
- **ROI Reporting**: Track marketing campaign effectiveness

### 🔐 Enterprise Features
- **Multi-tenant Architecture**: Secure data isolation
- **Role-based Permissions**: Granular access control
- **API Integration**: RESTful API for third-party integrations
- **Real-time Updates**: Live notifications and updates
- **Data Export**: Export data in multiple formats
- **Advanced Security**: Enterprise-grade security measures

## 🛠 Tech Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS, Shadcn/ui components
- **Backend**: Node.js, Express.js, SQLite/PostgreSQL
- **Authentication**: JWT with role-based permissions
- **Real-time**: Socket.io for live updates
- **File Storage**: Multer with cloud storage support
- **Charts & Analytics**: Recharts for data visualization
- **Forms**: React Hook Form with Zod validation
- **State Management**: Zustand for client state
- **API Client**: Axios with interceptors
- **Date Handling**: date-fns for date operations
- **Icons**: Lucide React icon library

## 🚀 Quick Start

### Automated Setup (Recommended)

```bash
# Clone the repository
git clone <repository-url>
cd social-business-network

# Run the setup script
./setup.sh
```

### Manual Setup

1. **Install dependencies**:
   ```bash
   npm run install:all
   ```

2. **Set up database**:
   ```bash
   npm run db:setup
   ```

3. **Seed with sample data**:
   ```bash
   npm run db:seed
   ```

4. **Start development servers**:
   ```bash
   npm run dev
   ```

### Access the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **API Documentation**: http://localhost:5000/api-docs (coming soon)

### Sample Login Credentials

- **Admin**: admin@businessnet.com / admin123
- **Business Owner**: john.doe@example.com / password123
- **Freelancer**: mike.chen@example.com / password123

## 📁 Project Structure

```
social-business-network/
├── client/                 # React TypeScript frontend
│   ├── public/            # Static assets
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   │   ├── ui/        # Base UI components (Shadcn/ui)
│   │   │   ├── layout/    # Layout components
│   │   │   └── auth/      # Authentication components
│   │   ├── pages/         # Page components
│   │   │   ├── auth/      # Authentication pages
│   │   │   ├── dashboard/ # Dashboard pages
│   │   │   ├── public/    # Public pages
│   │   │   └── admin/     # Admin pages
│   │   ├── hooks/         # Custom React hooks
│   │   ├── store/         # Zustand state management
│   │   ├── types/         # TypeScript type definitions
│   │   ├── lib/           # Utility libraries
│   │   └── utils/         # Utility functions
│   ├── package.json       # Frontend dependencies
│   └── vite.config.ts     # Vite configuration
├── server/                # Node.js Express backend
│   ├── src/
│   │   ├── config/        # Configuration files
│   │   ├── controllers/   # Route controllers (future)
│   │   ├── middleware/    # Express middleware
│   │   ├── models/        # Database models (future)
│   │   ├── routes/        # API route definitions
│   │   ├── scripts/       # Database setup and seed scripts
│   │   ├── utils/         # Backend utilities
│   │   └── index.js       # Main server file
│   ├── uploads/           # File upload directory
│   ├── package.json       # Backend dependencies
│   └── .env               # Environment variables
├── shared/                # Shared types and utilities (future)
├── setup.sh              # Automated setup script
├── package.json          # Root package.json for scripts
├── README.md             # This file
├── DEPLOYMENT.md         # Deployment guide
└── .gitignore            # Git ignore rules
```

## 🔧 Available Scripts

### Root Level
- `npm run dev` - Start both frontend and backend in development mode
- `npm run install:all` - Install dependencies for all packages
- `npm run setup` - Complete setup including database initialization
- `npm run build` - Build frontend for production

### Backend (`server/`)
- `npm run dev` - Start backend server with nodemon
- `npm start` - Start backend server in production mode
- `npm run db:setup` - Initialize database schema
- `npm run db:seed` - Seed database with sample data

### Frontend (`client/`)
- `npm run dev` - Start Vite development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint

## 🌐 Environment Variables

### Backend Environment (server/.env)
```bash
NODE_ENV=development
PORT=5000
JWT_SECRET=social-business-network-super-secret-key-2024
JWT_EXPIRES_IN=7d
DATABASE_URL=./database.sqlite
UPLOAD_PATH=./uploads
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
FRONTEND_URL=http://localhost:3000
```

### Frontend Environment (client/.env)
```bash
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

## 🗄️ Database Schema

The platform uses a comprehensive database schema with 20+ tables:

### Core Entities
- **Users**: Authentication, profiles, professional information
- **Companies**: Business entities with multi-tenant support
- **Connections**: Professional networking relationships
- **Posts**: Social feed content with engagement tracking

### Business Management
- **CRM Contacts**: Customer relationship management
- **Projects**: Project management with tasks and milestones
- **Invoices**: Billing and payment tracking
- **Employees**: Team management and permissions

### Business Directory
- **Business Listings**: Public business profiles
- **Business Reviews**: Rating and review system
- **Categories**: Business categorization

### Platform Features
- **Notifications**: Real-time user notifications
- **Website Templates**: Website builder templates
- **User Websites**: Custom business websites
- **Email Campaigns**: Marketing automation

## 🚀 Deployment

For production deployment instructions, see [DEPLOYMENT.md](DEPLOYMENT.md).

### Quick Production Setup
1. Set up PostgreSQL database
2. Configure environment variables
3. Build and deploy frontend
4. Deploy backend with PM2/Docker
5. Set up Nginx reverse proxy
6. Configure SSL certificate

## 🔐 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Role-based Access Control**: Granular permissions system
- **Input Validation**: Comprehensive data validation with Zod
- **Rate Limiting**: API rate limiting to prevent abuse
- **CORS Protection**: Cross-origin request security
- **Helmet.js**: Security headers and protection
- **File Upload Security**: Secure file handling and validation
- **SQL Injection Prevention**: Parameterized queries
- **XSS Protection**: Cross-site scripting prevention

## 📊 Key Features Status

### ✅ Completed Features
- Project structure and setup
- Database schema and relationships
- JWT authentication system
- User registration and login
- Professional networking foundation
- Business directory structure
- Business management tools (CRM, Projects, Invoices)
- UI component library
- Sample data and seeding

### 🚧 In Development
- Drag-and-drop website builder
- Email marketing campaigns
- Real-time notifications with Socket.io
- Analytics dashboards
- Admin panel functionality

### 📋 Planned Features
- Mobile app (React Native)
- Advanced analytics and reporting
- Third-party integrations (Google, Facebook, etc.)
- Advanced search and filtering
- Multi-language support
- White-label solutions

## 🤝 Contributing

We welcome contributions! Please follow these steps:

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Make your changes**: Follow the existing code style
4. **Add tests**: Ensure your changes are tested
5. **Commit your changes**: `git commit -m 'Add amazing feature'`
6. **Push to the branch**: `git push origin feature/amazing-feature`
7. **Submit a pull request**: Describe your changes clearly

### Development Guidelines
- Follow TypeScript best practices
- Use meaningful commit messages
- Add JSDoc comments for functions
- Ensure responsive design
- Test on multiple browsers
- Follow accessibility guidelines

## 📝 API Documentation

### Authentication Endpoints
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - User logout

### Business Endpoints
- `GET /api/business/listings` - Get business listings
- `POST /api/business/listings` - Create business listing
- `GET /api/business/listings/:id` - Get specific listing
- `POST /api/business/listings/:id/reviews` - Add review

### CRM Endpoints
- `GET /api/crm/:companyId/contacts` - Get CRM contacts
- `POST /api/crm/:companyId/contacts` - Create contact
- `PUT /api/crm/:companyId/contacts/:id` - Update contact

*Full API documentation coming soon with Swagger/OpenAPI*

## 🐛 Troubleshooting

### Common Issues

**Database Connection Error**
```bash
# Reset database
rm server/database.sqlite
cd server && npm run db:setup && npm run db:seed
```

**Port Already in Use**
```bash
# Kill processes on ports 3000 and 5000
lsof -ti:3000 | xargs kill -9
lsof -ti:5000 | xargs kill -9
```

**Module Not Found Errors**
```bash
# Reinstall dependencies
rm -rf node_modules */node_modules
npm run install:all
```

## 📞 Support

- **Documentation**: Check this README and DEPLOYMENT.md
- **Issues**: Create an issue on GitHub
- **Discussions**: Use GitHub Discussions for questions
- **Email**: contact@businessnet.com (if applicable)

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Shadcn/ui** for the beautiful component library
- **Tailwind CSS** for the utility-first CSS framework
- **React** and **Node.js** communities for excellent documentation
- **Lucide** for the comprehensive icon library
- All contributors and testers who help improve this platform

---

**Built with ❤️ for the business community**