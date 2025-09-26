@echo off
REM Communicare Backend Setup Script for Windows

echo 🚀 Setting up Communicare Backend...

REM Check if Node.js is installed
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js is not installed. Please install Node.js first.
    pause
    exit /b 1
)

REM Navigate to server directory
cd server

REM Install server dependencies
echo 📦 Installing server dependencies...
npm install

REM Check if .env file exists
if not exist .env (
    echo 📝 Creating .env file...
    (
        echo # Database Configuration
        echo DATABASE_URL="postgresql://username:password@localhost:5432/communicare"
        echo.
        echo # JWT Configuration
        echo JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"
        echo.
        echo # Server Configuration
        echo PORT=3001
        echo NODE_ENV=development
        echo.
        echo # Client Configuration
        echo CLIENT_URL="http://localhost:5173"
    ) > .env
    echo ✅ .env file created. Please update the DATABASE_URL with your PostgreSQL credentials.
) else (
    echo ✅ .env file already exists.
)

REM Generate Prisma client
echo 🔧 Generating Prisma client...
npm run db:generate

echo ✅ Backend setup complete!
echo.
echo Next steps:
echo 1. Update the DATABASE_URL in server/.env with your PostgreSQL credentials
echo 2. Create a PostgreSQL database named 'communicare'
echo 3. Run 'npm run db:push' to create the database schema
echo 4. Run 'npm run dev' to start the development server
echo.
echo To run both frontend and backend together:
echo npm run dev:full
pause




