# Solon Billing - Backend API

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Create .env file (see below)
# Copy SQL migrations to Supabase

# Start server
npm run dev

# Server runs at http://localhost:3000
```

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start with nodemon (auto-restart on changes) |
| `npm start` | Start production server |
| `npm test` | Run Jest test suite |

### API Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `GET` | `/` | Health check | No |
| `GET` | `/api/subscriptions` | User's subscriptions | JWT |
| `POST` | `/api/subscriptions` | Create subscription | JWT |
| `GET` | `/api/subscriptions/stats` | Active subscription count | JWT |
| `GET` | `/api/payments` | User's payments | JWT |
| `POST` | `/api/payments` | Create payment | JWT |
| `GET` | `/api/customers` | User's customers | JWT |
| `POST` | `/api/customers` | Create customer | JWT |
| `GET` | `/api/invoices` | User's invoices | JWT |
| `POST` | `/api/invoices` | Create invoice | JWT |
| `GET` | `/api/dashboard/overview` | Dashboard metrics | JWT |
| `GET` | `/api/users` | All users (admin) | JWT |

### 🔐 Authentication

The API uses **Supabase JWT tokens** in the `Authorization` header:

```http
Authorization: Bearer <supabase-jwt-token>
```

**Token verification** is handled by the `verifyToken` middleware in `index.js`.

**Getting a JWT token:**
```javascript
// From Supabase client
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  'https://your-project.supabase.co',
  'your-anon-key'
)

// Sign in
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'user@example.com',
  password: 'password123'
})

// Use the token in API calls
const res = await fetch('/api/subscriptions', {
  headers: { Authorization: `Bearer ${session.access_token}` }
})
```

### 🌿 Environment Variables

Create `.env` in the `solon-billing-backend/` directory:

```env
# Required - Supabase configuration
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key  # For server-side ops

# Optional - Server configuration
PORT=3000
NODE_ENV=development

# Optional - Third-party integrations
# STRIPE_SECRET_KEY=sk_test_...
# RAZORPAY_KEY_ID=rzp_test_...
# RAZORPAY_KEY_SECRET=your_secret
```

### 📊 API Response Formats

#### Subscriptions Response
```json
[
  {
    "id": "uuid",
    "plan_name": "Pro",
    "price_cents": 99900,  // ₹999.00 in paise
    "currency": "INR",
    "billing_cycle": "monthly",
    "status": "active",
    "current_period_start": "2024-01-15T00:00:00.000Z",
    "current_period_end": "2024-02-15T00:00:00.000Z",
    "created_at": "2024-01-15T10:30:00.000Z"
  }
]
```

#### Dashboard Overview
```json
{
  "activeSubscriptions": 842,
  "totalPayments": 1250,
  "totalMonthlyRevenue": 3428745,  // in paise (₹34,28,745)
  "totalCustomers": 678
}
```

### 🔧 Development

```bash
# Install dependencies
npm install

# Start development server with auto-reload
npm run dev

# Lint code
npm run lint  # (if configured)

# Run tests
npm test
```

### 📦 Dependencies

Key packages (see `package.json`):
- `express` - Web framework
- `@supabase/supabase-js` - Supabase SDK
- `jsonwebtoken` - JWT authentication
- `bcryptjs` - Password hashing
- `cors` - Cross-origin resource sharing
- `helmet` - HTTP security headers
- `morgan` - HTTP request logging

### 🐳 Docker (Optional)

```dockerfile
# Dockerfile for production
FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install --only=production

# Copy source code
COPY . .

# Expose port
EXPOSE 3000

# Start server
CMD ["node", "index.js"]
```

```bash
# Build and run
docker build -t solon-billing/api .
docker run -d -p 3000:3000 --env-file .env solon-billing/api
```

### 🌐 Deployment

#### Render.com
```bash
# Connect repo, set environment variables in dashboard
# Set build command: npm install
# Set start command: npm start
```

#### Railway.app
```bash
# Link GitHub repo, add env vars
# Auto-detects Node.js service
```

#### Fly.io
```bash
# fly launch
# fly secrets set SUPABASE_URL=... SUPABASE_ANON_KEY=...
# fly run
```

### 🐛 Error Handling

All errors return JSON with structure:
```json
{
  "error": "Error message description"
}
```

HTTP status codes:
- `400` - Bad request (validation error)
- `401` - Unauthorized (invalid/missing token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not found
- `500` - Internal server error

### 🧪 Testing

```bash
# Run test suite
npm test

# Or individually with supertest
# Tests cover: auth, subscriptions, payments, customers, invoices
```

### 📝 Notes

- **Supabase Setup**: Create a project at supabase.io, run the SQL migrations
- **RLS Policies**: Row Level Security policies are defined in migrations
- **Rate Limiting**: Consider adding rate limiting for production
- **Logging**: morgan logs to console; integrate with Winston/Pino for production
- **CORS**: Configured for development; restrict origins for production