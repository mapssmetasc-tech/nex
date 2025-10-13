# Social Business Network Platform

A comprehensive multi-tenant SaaS platform that combines LinkedIn-style professional networking, Justdial-style local business discovery, and complete business management tools.

## Features

### Professional Networking
- User profiles with professional information, skills, and experience
- Connection system (send/accept/decline requests)
- Professional feed with posts, likes, comments, and shares
- Follow companies and industry leaders
- Job posting and application system

### Business Directory
- Business listing creation with categories
- Location-based search with maps integration
- Business profile pages with photos, services, contact info
- Review and rating system (5-star with written reviews)
- Advanced search filters (location, category, rating, price range)
- Verified business badges

### Business Management Dashboard
- Multi-company management
- Team management with role-based permissions
- CRM system with contact management, lead tracking, sales pipeline
- Project management with tasks, deadlines, team assignment
- Invoice generation and payment tracking
- Employee management with profiles and basic HR functions
- Financial dashboard with revenue, expenses, profit tracking

### Analytics & Reporting
- Business performance dashboards
- Social network analytics (post reach, engagement)
- CRM analytics (conversion rates, pipeline health)
- Financial reports (revenue, expenses, profit/loss)

## Tech Stack

### Backend
- Node.js with Express.js
- SQLite database (structured for easy PostgreSQL migration)
- JWT authentication with role-based permissions
- Socket.io for real-time features
- Multer for file uploads
- bcryptjs for password hashing
- Express-validator for input validation

### Frontend
- React 18 with TypeScript
- Vite for build tooling
- Tailwind CSS for styling
- Shadcn/ui components
- React Router for navigation
- React Hook Form with Zod validation
- Zustand for state management
- Recharts for analytics dashboards
- Axios for API calls
- Socket.io-client for real-time updates

## Installation

### Prerequisites
- Node.js 18+ and npm

### Setup Instructions

1. Clone the repository:
```bash
git clone <repository-url>
cd <repository-name>
```

2. Install root dependencies:
```bash
npm install
```

3. Install backend dependencies:
```bash
cd backend
npm install
```

4. Install frontend dependencies:
```bash
cd ../frontend
npm install
```

5. Set up environment variables:
```bash
cd ../backend
cp .env.example .env
# Edit .env with your configuration
```

6. Initialize the database:
```bash
cd backend
npm run init-db
```

7. Seed sample data:
```bash
npm run seed
```

## Running the Application

### Development Mode

From the root directory, run both frontend and backend:
```bash
npm run dev
```

Or run them separately:

Backend (from backend directory):
```bash
npm run dev
```

Frontend (from frontend directory):
```bash
npm run dev
```

The application will be available at:
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000

### Production Mode

Build the frontend:
```bash
cd frontend
npm run build
```

Start the backend:
```bash
cd backend
npm start
```

## Demo Credentials

After seeding the database, you can use these credentials to log in:

```
Email: john.doe@example.com
Password: password123
```

Other demo accounts:
- jane.smith@example.com - password123
- mike.johnson@example.com - password123
- sarah.williams@example.com - password123
- david.brown@example.com - password123

## Project Structure

```
├── backend/
│   ├── config/          # Database configuration
│   ├── middleware/      # Express middleware (auth, validation, upload)
│   ├── routes/          # API routes
│   ├── scripts/         # Database scripts
│   ├── utils/           # Helper functions
│   └── server.js        # Express server entry point
├── frontend/
│   ├── src/
│   │   ├── components/  # React components
│   │   │   ├── ui/      # UI components (buttons, cards, etc.)
│   │   │   └── layout/  # Layout components
│   │   ├── pages/       # Page components
│   │   ├── store/       # Zustand stores
│   │   ├── lib/         # Utilities and API client
│   │   ├── hooks/       # Custom React hooks
│   │   ├── App.tsx      # Main App component
│   │   └── main.tsx     # React entry point
│   └── index.html       # HTML template
└── package.json         # Root package.json for concurrent scripts
```

## API Endpoints

### Authentication
- POST `/api/auth/register` - Register new user
- POST `/api/auth/login` - Login user
- GET `/api/auth/me` - Get current user
- PUT `/api/auth/profile` - Update user profile

### Companies
- POST `/api/companies` - Create company
- GET `/api/companies` - Get all companies
- GET `/api/companies/my` - Get user's companies
- GET `/api/companies/:id` - Get company by ID
- PUT `/api/companies/:id` - Update company
- DELETE `/api/companies/:id` - Delete company

### Posts
- POST `/api/posts` - Create post
- GET `/api/posts` - Get posts feed
- GET `/api/posts/:id` - Get post by ID
- POST `/api/posts/:id/like` - Like/unlike post
- POST `/api/posts/:id/comment` - Add comment
- DELETE `/api/posts/:id` - Delete post

### Connections
- POST `/api/connections/request` - Send connection request
- PUT `/api/connections/:id/accept` - Accept request
- PUT `/api/connections/:id/decline` - Decline request
- GET `/api/connections` - Get connections
- GET `/api/connections/requests` - Get pending requests
- GET `/api/connections/suggestions` - Get suggestions

### Business Listings
- POST `/api/listings` - Create listing
- GET `/api/listings` - Search listings
- GET `/api/listings/:id` - Get listing by ID
- PUT `/api/listings/:id` - Update listing
- POST `/api/listings/:id/review` - Add review

### CRM
- POST `/api/crm/contacts` - Create contact
- GET `/api/crm/contacts` - Get contacts
- GET `/api/crm/contacts/:id` - Get contact by ID
- PUT `/api/crm/contacts/:id` - Update contact
- POST `/api/crm/activities` - Add activity
- GET `/api/crm/pipeline` - Get sales pipeline

### Projects
- POST `/api/projects` - Create project
- GET `/api/projects` - Get projects
- GET `/api/projects/:id` - Get project by ID
- PUT `/api/projects/:id` - Update project
- POST `/api/projects/:id/tasks` - Add task
- PUT `/api/projects/:projectId/tasks/:taskId` - Update task

### Invoices
- POST `/api/invoices` - Create invoice
- GET `/api/invoices` - Get invoices
- GET `/api/invoices/:id` - Get invoice by ID
- PUT `/api/invoices/:id` - Update invoice

### Employees
- POST `/api/employees` - Add employee
- GET `/api/employees` - Get employees
- GET `/api/employees/:id` - Get employee by ID
- PUT `/api/employees/:id` - Update employee
- DELETE `/api/employees/:id` - Remove employee

### Notifications
- GET `/api/notifications` - Get notifications
- PUT `/api/notifications/:id/read` - Mark as read
- PUT `/api/notifications/read-all` - Mark all as read
- GET `/api/notifications/unread-count` - Get unread count

## Database Schema

The platform uses SQLite with the following main tables:

- `users` - User accounts
- `companies` - Company profiles
- `connections` - Professional connections
- `posts` - Social media posts
- `post_likes` - Post likes
- `comments` - Post comments
- `business_listings` - Business directory listings
- `reviews` - Business reviews
- `crm_contacts` - CRM contacts
- `crm_activities` - CRM activities
- `employees` - Employee records
- `projects` - Project management
- `tasks` - Project tasks
- `invoices` - Invoice records
- `inventory` - Inventory items
- `notifications` - User notifications
- `messages` - Direct messages
- `job_postings` - Job listings
- `websites` - Website builder data
- `marketing_campaigns` - Marketing campaigns

## Security Features

- JWT-based authentication
- Password hashing with bcrypt
- Role-based access control
- Input validation and sanitization
- XSS protection
- CSRF protection
- Rate limiting
- File upload security

## Future Enhancements

- Website builder with drag-and-drop interface
- Marketing automation tools
- Advanced analytics and reporting
- Email campaign management
- Social media integration
- Payment gateway integration
- Mobile app (React Native)
- Advanced search with Elasticsearch
- Video conferencing integration
- AI-powered recommendations

## Contributing

Contributions are welcome! Please read the contributing guidelines before submitting pull requests.

## License

This project is licensed under the MIT License.

## Support

For support, email support@example.com or create an issue in the repository.
