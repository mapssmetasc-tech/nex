# Social Business Network Platform

A comprehensive Social Business Network Platform that combines LinkedIn-style professional networking, Justdial-style local business discovery, and complete business management tools. This is a multi-tenant SaaS platform where users can scale from freelancers to managing 10,000+ employee companies.

## 🚀 Features

### Core Features
- **Professional Networking**: LinkedIn-style connections, profiles, and social feed
- **Business Directory**: Justdial-style local business discovery with reviews and ratings
- **Business Management**: Complete CRM, project management, employee management, and invoicing
- **Website Builder**: Drag-and-drop website builder with professional templates
- **Analytics & Reporting**: Comprehensive business and networking analytics
- **Real-time Updates**: Live notifications and messaging system

### Technical Features
- **Multi-tenant Architecture**: Support for multiple companies and users
- **Role-based Access Control**: Individual, Business Owner, Employee, and Super Admin roles
- **Real-time Communication**: Socket.io for live updates and messaging
- **Responsive Design**: Mobile-first design with dark mode support
- **Modern Tech Stack**: React, TypeScript, Node.js, Express, SQLite

## 🛠️ Tech Stack

### Frontend
- **React 18** with TypeScript
- **Tailwind CSS** for styling
- **Shadcn/ui** components
- **React Hook Form** with Zod validation
- **Zustand** for state management
- **React Router** for navigation
- **Recharts** for analytics
- **Lucide React** for icons
- **Socket.io Client** for real-time features

### Backend
- **Node.js** with Express.js
- **SQLite** database (easily migratable to PostgreSQL)
- **JWT** authentication
- **Socket.io** for real-time features
- **Multer** for file uploads
- **Bcryptjs** for password hashing
- **Express Validator** for input validation

## 📦 Installation

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn

### Setup Instructions

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd social-business-network
   ```

2. **Install dependencies**
   ```bash
   npm run install-all
   ```

3. **Set up environment variables**
   ```bash
   # Copy environment files
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   
   # Edit the environment files with your configuration
   ```

4. **Initialize the database**
   ```bash
   cd server
   node database/init.js
   ```

5. **Start the development servers**
   ```bash
   npm run dev
   ```

This will start both the backend server (port 5000) and frontend development server (port 3000).

## 🗄️ Database Schema

The platform uses a comprehensive SQLite database with the following main tables:

- **users**: User accounts and profiles
- **companies**: Business entities
- **connections**: Professional networking relationships
- **posts**: Social feed content
- **business_listings**: Directory listings
- **reviews**: Business reviews and ratings
- **crm_contacts**: Customer relationship management
- **employees**: Company workforce
- **projects**: Project management
- **invoices**: Billing and invoicing
- **notifications**: User notifications
- **messages**: Internal messaging
- **user_websites**: Website builder content

## 🚀 Getting Started

### Default Accounts

The system comes with pre-populated sample data including:

- **Admin Account**: admin@socialbiz.com / admin123
- **Business Owner**: john.doe@example.com / password123
- **Individual User**: jane.smith@example.com / password123
- **Restaurant Owner**: mike.johnson@example.com / password123

### Sample Data

The platform includes comprehensive sample data:
- 4 user accounts with different roles
- 3 companies with business listings
- Professional connections and posts
- CRM contacts and projects
- Sample invoices and employees
- Business reviews and ratings

## 📱 Usage

### For Individual Users
1. Create a professional profile
2. Connect with other professionals
3. Discover local businesses
4. Share content and engage with the community

### For Business Owners
1. Create and manage multiple companies
2. Build and manage your team
3. Use CRM tools to track customers
4. Manage projects and create invoices
5. Build professional websites
6. List your business in the directory

### For Employees
1. Join company teams
2. Access project management tools
3. Collaborate with colleagues
4. Manage assigned tasks

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update profile
- `PUT /api/auth/change-password` - Change password

### Users
- `GET /api/users` - List users
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user

### Companies
- `GET /api/companies` - List companies
- `POST /api/companies` - Create company
- `GET /api/companies/:id` - Get company by ID
- `PUT /api/companies/:id` - Update company
- `DELETE /api/companies/:id` - Delete company

### Networking
- `GET /api/connections` - Get connections
- `POST /api/connections/request` - Send connection request
- `PUT /api/connections/:id/accept` - Accept connection
- `PUT /api/connections/:id/decline` - Decline connection

### Business Directory
- `GET /api/business-listings` - Search businesses
- `POST /api/business-listings` - Create listing
- `GET /api/business-listings/:id` - Get listing details
- `POST /api/business-listings/:id/reviews` - Add review

### CRM
- `GET /api/crm/contacts` - List contacts
- `POST /api/crm/contacts` - Create contact
- `PUT /api/crm/contacts/:id` - Update contact
- `DELETE /api/crm/contacts/:id` - Delete contact

### Projects
- `GET /api/projects` - List projects
- `POST /api/projects` - Create project
- `GET /api/projects/:id` - Get project details
- `PUT /api/projects/:id` - Update project

### Invoices
- `GET /api/invoices` - List invoices
- `POST /api/invoices` - Create invoice
- `GET /api/invoices/:id` - Get invoice details
- `PUT /api/invoices/:id` - Update invoice

## 🎨 Customization

### Themes
The platform supports both light and dark themes. Users can toggle between themes in their settings.

### Components
All UI components are built with Shadcn/ui and can be easily customized by modifying the component files in `client/src/components/ui/`.

### Styling
The platform uses Tailwind CSS for styling. You can customize the design by modifying the Tailwind configuration in `client/tailwind.config.js`.

## 🔒 Security

- JWT-based authentication
- Password hashing with bcrypt
- Input validation and sanitization
- Rate limiting on API endpoints
- CORS protection
- XSS and CSRF protection

## 🚀 Deployment

### Production Setup

1. **Environment Configuration**
   ```bash
   # Set production environment variables
   NODE_ENV=production
   JWT_SECRET=your-production-secret
   CLIENT_URL=https://yourdomain.com
   ```

2. **Database Migration**
   - The SQLite database can be easily migrated to PostgreSQL for production
   - Update the database connection in `server/database/init.js`

3. **Build and Deploy**
   ```bash
   # Build the frontend
   cd client
   npm run build
   
   # Start the production server
   cd ../server
   npm start
   ```

### Docker Deployment

```dockerfile
# Dockerfile for the backend
FROM node:18-alpine
WORKDIR /app
COPY server/package*.json ./
RUN npm install
COPY server/ .
EXPOSE 5000
CMD ["npm", "start"]
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Contact the development team
- Check the documentation

## 🔮 Roadmap

### Upcoming Features
- [ ] Mobile app (React Native)
- [ ] Advanced analytics dashboard
- [ ] Video conferencing integration
- [ ] Payment gateway integration
- [ ] Multi-language support
- [ ] Advanced search filters
- [ ] AI-powered recommendations
- [ ] Advanced reporting tools
- [ ] Third-party integrations
- [ ] White-label solutions

---

Built with ❤️ by the SocialBiz team