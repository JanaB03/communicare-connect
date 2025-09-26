#!/bin/bash

# Communicare Backend Setup Script

echo "🚀 Setting up Communicare Backend..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

# Check if PostgreSQL is installed
if ! command -v psql &> /dev/null; then
    echo "⚠️  PostgreSQL is not installed. Please install PostgreSQL first."
    echo "   You can download it from: https://www.postgresql.org/download/"
fi

# Navigate to server directory
cd server

# Install server dependencies
echo "📦 Installing server dependencies..."
npm install

# Check if .env file exists
if [ ! -f .env ]; then
    echo "📝 Creating .env file..."
    cat > .env << EOL
# Database Configuration
DATABASE_URL="postgresql://username:password@localhost:5432/communicare"

# JWT Configuration
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"

# Server Configuration
PORT=3001
NODE_ENV=development

# Client Configuration
CLIENT_URL="http://localhost:5173"
EOL
    echo "✅ .env file created. Please update the DATABASE_URL with your PostgreSQL credentials."
else
    echo "✅ .env file already exists."
fi

# Generate Prisma client
echo "🔧 Generating Prisma client..."
npm run db:generate

echo "✅ Backend setup complete!"
echo ""
echo "Next steps:"
echo "1. Update the DATABASE_URL in server/.env with your PostgreSQL credentials"
echo "2. Create a PostgreSQL database named 'communicare'"
echo "3. Run 'npm run db:push' to create the database schema"
echo "4. Run 'npm run dev' to start the development server"
echo ""
echo "To run both frontend and backend together:"
echo "npm run dev:full"


