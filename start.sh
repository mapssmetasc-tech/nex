#!/bin/bash

echo "🚀 Starting Social Business Network Platform..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js v16 or higher."
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm."
    exit 1
fi

echo "📦 Installing dependencies..."
npm run install-all

echo "🗄️ Initializing database..."
cd server
node database/init.js
cd ..

echo "🌐 Starting development servers..."
echo "Backend will run on http://localhost:5000"
echo "Frontend will run on http://localhost:3000"
echo ""
echo "Default accounts:"
echo "Admin: admin@socialbiz.com / admin123"
echo "Business Owner: john.doe@example.com / password123"
echo "Individual: jane.smith@example.com / password123"
echo "Restaurant Owner: mike.johnson@example.com / password123"
echo ""

npm run dev