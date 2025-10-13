#!/bin/bash

echo "🚀 Setting up Social Business Network Platform..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ and try again."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18 or higher is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Install root dependencies
echo "📦 Installing root dependencies..."
npm install

# Install server dependencies
echo "📦 Installing server dependencies..."
cd server && npm install
cd ..

# Install client dependencies  
echo "📦 Installing client dependencies..."
cd client && npm install
cd ..

# Set up database
echo "🗄️ Setting up database..."
cd server && npm run db:setup
echo "🌱 Seeding database with sample data..."
npm run db:seed
cd ..

echo ""
echo "🎉 Setup completed successfully!"
echo ""
echo "📋 Next steps:"
echo "1. Start the development servers:"
echo "   npm run dev"
echo ""
echo "2. Open your browser and navigate to:"
echo "   Frontend: http://localhost:3000"
echo "   Backend API: http://localhost:5000"
echo ""
echo "3. Login with sample credentials:"
echo "   Admin: admin@businessnet.com / admin123"
echo "   Business Owner: john.doe@example.com / password123"
echo "   Freelancer: mike.chen@example.com / password123"
echo ""
echo "🔗 Useful commands:"
echo "   npm run dev          - Start both frontend and backend"
echo "   npm run server:dev   - Start only backend server"
echo "   npm run client:dev   - Start only frontend"
echo "   npm run build        - Build for production"
echo ""