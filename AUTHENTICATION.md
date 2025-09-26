# Frontend Authentication Setup

## Environment Variables

Create a `.env` file in the project root with:

```env
# API Configuration
VITE_API_URL=http://localhost:3001/api

# Optional: Enable debug mode
VITE_DEBUG=false
```

## Authentication Features

### Real API Integration
- JWT-based authentication with access and refresh tokens
- Automatic token refresh on 401 errors
- Secure token storage (in-memory, not localStorage)
- Axios interceptors for automatic auth header injection

### User Roles
- **CLIENT**: Regular users accessing via access code
- **CASE_MANAGER**: Staff members with full access

### Protected Routes
- All routes except `/login` require authentication
- `/staff-map` requires `case_manager` role
- Automatic redirects based on user role

### Login Methods
1. **Client Access**: Enter 6-digit access code (demo: "123456")
2. **Staff Login**: Email/password authentication

### Demo Credentials
- Case Manager: `jane@example.com` / `password123`
- Client: `john@example.com` / `password123`

## API Endpoints Used

- `POST /api/auth/login` - Staff login
- `POST /api/auth/register` - User registration
- `POST /api/auth/refresh` - Token refresh
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout

## Security Features

- Automatic token refresh prevents session expiration
- Role-based route protection
- Secure token handling with axios interceptors
- Proper error handling and user feedback




