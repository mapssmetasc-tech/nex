# Setup Guide - Social Business Network Platform

This guide will help you set up and run the Social Business Network Platform on your local machine.

## Prerequisites

Before you begin, ensure you have the following installed:
- **Node.js** (version 18 or higher)
- **npm** (comes with Node.js)
- A code editor (VS Code recommended)
- A terminal/command prompt

## Quick Start (Recommended)

Follow these steps to get the application running quickly:

### 1. Install Dependencies

From the root directory, run:

```bash
# Install all dependencies at once
npm run install-all
```

This will install dependencies for the root, backend, and frontend.

### 2. Initialize the Database

```bash
cd backend
npm run init-db
npm run seed
cd ..
```

This creates the SQLite database and populates it with sample data.

### 3. Start the Application

From the root directory:

```bash
npm run dev
```

This starts both the backend (port 5000) and frontend (port 5173) concurrently.

### 4. Access the Application

Open your browser and navigate to:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000

### 5. Login with Demo Account

Use these credentials to log in:
```
Email: john.doe@example.com
Password: password123
```

## Manual Setup (Step-by-Step)

If you prefer to set up each component manually:

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Copy environment file:
```bash
cp .env.example .env
```

4. (Optional) Edit `.env` file with your preferences

5. Initialize the database:
```bash
node config/database.js
```

Or use the npm script:
```bash
npm run init-db
```

6. Seed sample data:
```bash
npm run seed
```

7. Start the backend server:
```bash
npm run dev
```

The backend will be running at http://localhost:5000

### Frontend Setup

1. Open a new terminal and navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend will be running at http://localhost:5173

## Verifying the Installation

### Check Backend

1. Open http://localhost:5000/health in your browser
2. You should see: `{"status":"ok","message":"Server is running"}`

### Check Frontend

1. Open http://localhost:5173 in your browser
2. You should see the landing page with the BizNetwork logo

### Check Database

The database file `database.sqlite` should be created in the `backend` directory after initialization.

## Sample Data

After seeding, you'll have:
- 5 sample users
- 4 sample companies
- Business listings
- Posts and connections
- CRM contacts
- Projects and tasks
- Invoices
- Employees
- Reviews

### Demo User Accounts

You can log in with any of these accounts (all use password: `password123`):

1. **john.doe@example.com** - Business Owner
   - Owns: TechStart Inc, CloudScale Solutions

2. **jane.smith@example.com** - Business Owner
   - Owns: Creative Marketing Agency

3. **mike.johnson@example.com** - Individual
   - Software Engineer profile

4. **sarah.williams@example.com** - Individual
   - UX Designer profile

5. **david.brown@example.com** - Business Owner
   - Owns: Bella Vista Restaurant

## Common Issues and Solutions

### Issue: Port Already in Use

**Problem**: Error says port 5000 or 5173 is already in use.

**Solution**: 
- Change the port in backend `.env` file (PORT=5001)
- Or kill the process using that port

### Issue: Database Not Found

**Problem**: Backend crashes with "database not found" error.

**Solution**:
```bash
cd backend
npm run init-db
```

### Issue: Module Not Found

**Problem**: Error about missing modules.

**Solution**:
```bash
# In backend directory
npm install

# In frontend directory
npm install
```

### Issue: CORS Errors

**Problem**: Frontend can't connect to backend (CORS errors in console).

**Solution**: 
- Make sure backend is running
- Check that proxy is configured in `frontend/vite.config.ts`
- Clear browser cache and reload

### Issue: TypeScript Errors in Frontend

**Problem**: TypeScript compilation errors.

**Solution**:
```bash
cd frontend
rm -rf node_modules package-lock.json
npm install
```

## Development Workflow

### Making Changes

1. **Backend Changes**: The server will auto-reload using nodemon
2. **Frontend Changes**: Vite will hot-reload changes automatically

### Running Tests

Currently, no tests are implemented. You can add tests using:
- Backend: Jest or Mocha
- Frontend: Vitest or Jest with React Testing Library

### Building for Production

1. Build the frontend:
```bash
cd frontend
npm run build
```

2. The built files will be in `frontend/dist`

3. Start the backend in production mode:
```bash
cd backend
npm start
```

## Database Management

### Reset Database

To reset the database and start fresh:

```bash
cd backend
rm database.sqlite
npm run init-db
npm run seed
```

### Backup Database

Simply copy the `database.sqlite` file:

```bash
cp backend/database.sqlite backend/database.backup.sqlite
```

### View Database

Use a SQLite browser like:
- [DB Browser for SQLite](https://sqlitebrowser.org/)
- [SQLite Viewer](https://inloop.github.io/sqlite-viewer/)
- VS Code SQLite extension

## API Testing

You can test the API using:

### Using cURL

```bash
# Health check
curl http://localhost:5000/health

# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john.doe@example.com","password":"password123"}'
```

### Using Postman

1. Import the API endpoints
2. Set base URL to `http://localhost:5000`
3. For authenticated endpoints, add header: `Authorization: Bearer YOUR_TOKEN`

### Using Thunder Client (VS Code Extension)

1. Install Thunder Client extension
2. Create a new request
3. Set URL and method
4. Add authorization token if needed

## Environment Variables

### Backend `.env` File

```env
PORT=5000
NODE_ENV=development
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRE=7d
DATABASE_PATH=./database.sqlite
UPLOAD_PATH=./uploads
MAX_FILE_SIZE=5242880
```

### Important Variables

- `PORT`: Backend server port
- `JWT_SECRET`: Secret key for JWT tokens (change in production!)
- `JWT_EXPIRE`: Token expiration time
- `DATABASE_PATH`: SQLite database file location
- `UPLOAD_PATH`: Directory for uploaded files
- `MAX_FILE_SIZE`: Maximum file upload size in bytes (5MB default)

## Project Structure Overview

```
project-root/
├── backend/                # Backend Node.js application
│   ├── config/            # Database configuration
│   ├── middleware/        # Express middleware
│   ├── routes/           # API route handlers
│   ├── scripts/          # Utility scripts
│   ├── utils/            # Helper functions
│   ├── uploads/          # Uploaded files (created automatically)
│   ├── database.sqlite   # SQLite database (created on init)
│   ├── .env              # Environment variables
│   └── server.js         # Server entry point
│
├── frontend/              # React frontend application
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── pages/        # Page components
│   │   ├── store/        # State management
│   │   ├── lib/          # Utilities and API client
│   │   ├── hooks/        # Custom React hooks
│   │   └── App.tsx       # Main app component
│   ├── public/           # Static assets
│   └── index.html        # HTML template
│
├── package.json          # Root package.json
├── README.md            # Main documentation
└── SETUP_GUIDE.md       # This file
```

## Next Steps

After getting the application running:

1. **Explore the Dashboard**: Log in and explore the dashboard features
2. **Create a Company**: Set up your company profile
3. **Add CRM Contacts**: Start managing your contacts
4. **Create Projects**: Set up your first project
5. **Explore the Directory**: Search for businesses in the directory
6. **Network**: Connect with other users

## Getting Help

If you encounter issues:

1. Check this guide for common solutions
2. Review the main README.md for feature documentation
3. Check the console for error messages
4. Ensure all dependencies are installed
5. Make sure both backend and frontend are running
6. Try resetting the database

## Development Tips

1. Keep both terminal windows open (backend and frontend)
2. Check the browser console for frontend errors
3. Check the terminal for backend errors
4. Use React Developer Tools for debugging
5. Use the Network tab to inspect API calls
6. Clear browser cache if changes don't appear

## Production Deployment

For production deployment:

1. Set `NODE_ENV=production` in backend `.env`
2. Change `JWT_SECRET` to a strong random string
3. Use PostgreSQL instead of SQLite for better performance
4. Set up proper CORS configuration
5. Enable HTTPS
6. Set up proper backup for database
7. Configure proper logging
8. Set up monitoring and error tracking

---

**Congratulations!** You should now have the Social Business Network Platform running on your local machine. Enjoy exploring all the features!
