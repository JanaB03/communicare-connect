# Communicare Server

Backend server for the Communicare application with Express.js, Socket.io, and PostgreSQL.

## Environment Setup

Create a `.env` file in the server directory with the following variables:

```env
# Database Configuration
DATABASE_URL="postgresql://username:password@localhost:5432/communicare"

# JWT Configuration
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"

# Server Configuration
PORT=3001
NODE_ENV=development

# Client Configuration
CLIENT_URL="http://localhost:5173"

# Gemini AI Configuration
GEMINI_API_KEY="your-gemini-api-key-here"
```

## Installation

1. Install dependencies:
```bash
npm install
```

2. Set up PostgreSQL database and update DATABASE_URL in .env

3. Generate Prisma client:
```bash
npm run db:generate
```

4. Push database schema:
```bash
npm run db:push
```

## Development

Start the development server:
```bash
npm run dev
```

## Production

Build and start:
```bash
npm run build
npm start
```

## Database Management

- Generate Prisma client: `npm run db:generate`
- Push schema changes: `npm run db:push`
- Create migration: `npm run db:migrate`
- Open Prisma Studio: `npm run db:studio`

## API Endpoints

### Authentication
- POST `/api/auth/register` - Register new user
- POST `/api/auth/login` - Login user
- GET `/api/auth/me` - Get current user

### Chat
- GET `/api/chat/conversations` - Get user conversations
- POST `/api/chat/conversations` - Create conversation
- GET `/api/chat/conversations/:id/messages` - Get messages
- POST `/api/chat/messages` - Send message
- DELETE `/api/chat/messages/:id` - Delete message
- POST `/api/chat/ai-chat` - Send message to AI assistant

### Locations
- GET `/api/locations/locations` - Get user locations
- GET `/api/locations/locations/all` - Get all locations (case managers)
- POST `/api/locations/locations` - Create location
- PUT `/api/locations/locations/:id` - Update location
- DELETE `/api/locations/locations/:id` - Delete location
- GET `/api/locations/locations/:id/check-ins` - Get check-ins
- POST `/api/locations/check-ins` - Create check-in

## Socket.IO Namespaces

### /chat
- `join_conversation` - Join conversation room
- `leave_conversation` - Leave conversation room
- `send_message` - Send message
- `typing_start` - Start typing indicator
- `typing_stop` - Stop typing indicator

### /locations
- `location_update` - Update user location
- `emergency_alert` - Send emergency alert
- `check_in` - Create check-in
- `request_location_share` - Request location sharing
- `location_share_response` - Respond to location share request


