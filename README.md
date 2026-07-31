# Kesari Brigade MVP Official Platform

**Service • Culture • Unity**

A comprehensive platform for managing temple festivals, events, donations, volunteers, and community activities. Built with a modern API-first architecture to power web, Android, and iOS applications.

## 🚀 Features

### Core Modules
- **Authentication & User Management** - Role-based access with JWT authentication
- **Membership System** - Digital membership cards with QR codes (KBMVP-000001 format)
- **Volunteer System** - Registration, work allocation, attendance tracking, certificates
- **Festival Management** - Complete festival management with live updates
- **Events Module** - Event creation, registration, attendance tracking
- **Gallery** - Image/video albums with lightbox, category filters
- **Donation Management** - UPI donations with QR codes, verification workflow
- **Chanda Collection** - Collector dashboard, village-wise reports, receipt generation
- **News & Announcements** - Community updates and announcements
- **Feedback System** - User feedback collection and moderation
- **Admin Dashboard** - Role-based dashboard with analytics
- **Notification System** - Browser push notifications with scheduling
- **Settings Module** - User preferences and app configuration

### Security Features
- JWT Authentication with role-based access control
- Input validation and sanitization
- CSRF protection
- Rate limiting
- Helmet security headers
- Password hashing with bcrypt
- Audit logging

### Performance Features
- Response compression (gzip)
- In-memory caching with NodeCache
- Optimized database queries
- Static file serving

## 📋 Prerequisites

- Node.js (v18 or higher)
- MongoDB (v6.0 or higher) or MongoDB Atlas account
- npm or yarn

## 🛠️ Installation

### 1. Clone the Repository
```bash
git clone <repository-url>
cd kesari
```

### 2. Backend Setup

```bash
cd backend
npm install
```

### 3. Environment Configuration

Create a `.env` file in the `backend` directory:

```env
# Server Configuration
NODE_ENV=development
PORT=5000

# MongoDB Configuration
MONGODB_URI=mongodb://127.0.0.1:27017/kesari_brigade
# Or use MongoDB Atlas:
# MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/kesari_brigade

# JWT Secret (Change this in production!)
JWT_SECRET=your_super_secret_jwt_key_here

# System API Key for scheduled notifications (optional)
SYSTEM_API_KEY=your_system_api_key_here
```

### 4. Start MongoDB

**Local MongoDB:**
```bash
# Windows
mongod

# Linux/Mac
sudo systemctl start mongod
```

**Or use MongoDB Atlas:**
1. Create a free cluster at https://www.mongodb.com/cloud/atlas
2. Get your connection string
3. Update `MONGODB_URI` in `.env`

### 5. Start the Backend Server

```bash
cd backend
npm start
# For development with auto-reload
npm run dev
```

The server will start on `http://localhost:5000`

### 6. Frontend Setup

The frontend is already included in the `frontend` directory and will be served automatically by the backend server.

## 🌐 Access the Application

- **Frontend**: http://localhost:5000
- **API Base URL**: http://localhost:5000/api

## 👤 Initial Setup

### 1. Register First User (Super Admin)

The first registered user automatically becomes the Super Admin:

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Admin Name",
    "password": "securepassword123",
    "dob": "1990-01-01",
    "gender": "Male",
    "phone": "9876543210",
    "email": "admin@kesaribrigade.org",
    "address": "Full Address",
    "occupation": "Administrator",
    "bloodGroup": "O+",
    "emergencyContact": "9876543211"
  }'
```

### 2. Initialize App Settings

Login as Super Admin and initialize default settings:

```bash
curl -X POST http://localhost:5000/api/settings/initialize \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your-jwt-token>"
```

## 📚 API Documentation

### Authentication Endpoints

#### Register
```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "string",
  "password": "string",
  "dob": "YYYY-MM-DD",
  "gender": "Male|Female|Other",
  "phone": "string",
  "email": "string",
  "address": "string",
  "occupation": "string",
  "bloodGroup": "A+|A-|B+|B-|AB+|AB-|O+|O-",
  "emergencyContact": "string"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "phone": "string",
  "password": "string"
}
```

### Festival Endpoints

#### Get All Festivals
```http
GET /api/festivals
```

#### Get Festival by Slug
```http
GET /api/festivals/slug/:slug
```

#### Create Festival (Admin)
```http
POST /api/festivals
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "string",
  "bannerUrl": "string",
  "history": "string",
  "importance": "string",
  "startDate": "YYYY-MM-DD",
  "endDate": "YYYY-MM-DD",
  "targetDonation": number
}
```

### Event Endpoints

#### Get Events
```http
GET /api/events?type=Festival&status=Published&page=1&limit=10
```

#### Register for Event
```http
POST /api/events/:id/register
Authorization: Bearer <token>
```

### Gallery Endpoints

#### Get Gallery Items
```http
GET /api/gallery/items?type=Image&category=Festival
```

#### Get Albums
```http
GET /api/gallery/albums
```

### Chanda Collection Endpoints

#### Get Collector Dashboard
```http
GET /api/chanda/dashboard
Authorization: Bearer <token>
```

#### Collect Chanda
```http
POST /api/chanda/collect
Authorization: Bearer <token>
Content-Type: application/json

{
  "donorName": "string",
  "amount": number,
  "paymentMode": "UPI|Bank Transfer|Cash",
  "transactionId": "string",
  "village": "string",
  "street": "string",
  "phone": "string",
  "remarks": "string"
}
```

### Notification Endpoints

#### Get My Notifications
```http
GET /api/notifications/my-notifications
Authorization: Bearer <token>
```

#### Create Notification (Admin)
```http
POST /api/notifications
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "string",
  "body": "string",
  "type": "Festival|Event|Donation|Volunteer|Emergency",
  "priority": "Normal|High|Urgent",
  "targetAudience": "All|Members|Volunteers|Admins"
}
```

### Dashboard Endpoints

#### Get Dashboard Overview
```http
GET /api/dashboard/overview
Authorization: Bearer <token>
```

### Settings Endpoints

#### Get Public Settings
```http
GET /api/settings/public
```

#### Update User Settings
```http
PUT /api/settings/user
Authorization: Bearer <token>
Content-Type: application/json

{
  "notifications": {
    "email": true,
    "push": true,
    "festival": true
  },
  "privacy": {
    "showProfile": true,
    "showContact": false
  }
}
```

## 🔐 User Roles

- **Super Admin** - Full system access, can manage all settings
- **Festival Admin** - Manage festivals and related content
- **Finance Admin** - Manage donations, chanda collection, financial reports
- **Media Admin** - Manage gallery, news, announcements
- **Volunteer Coordinator** - Manage volunteers and their assignments
- **Committee** - Limited admin access for committee members
- **Member** - Regular user access
- **Collector** - Chanda collection access (subset of Member)

## 🎨 Design Theme

The platform uses a premium cinematic Hindu theme with:
- **Primary Color**: Kesari Saffron (#FF4F00)
- **Accent Color**: Gold (#FFD700)
- **Design Elements**: Temple-inspired UI, glassmorphism, traditional borders, mandala patterns
- **Animations**: Soft light rays, floating particles, elegant transitions

## 📱 PWA Features

- Service Worker for offline support
- Responsive design for all devices
- Installable as a desktop/mobile app
- Push notification support

## 🚀 Deployment

### Production Deployment

1. **Environment Variables**
   ```env
   NODE_ENV=production
   PORT=5000
   MONGODB_URI=<production-mongodb-uri>
   JWT_SECRET=<strong-random-secret>
   ```

2. **Build Process**
   ```bash
   cd backend
   npm install --production
   ```

3. **Start Server**
   ```bash
   npm start
   ```

4. **Use Process Manager (PM2)**
   ```bash
   npm install -g pm2
   pm2 start server.js --name kesari-brigade
   pm2 save
   pm2 startup
   ```

### MongoDB Atlas Setup

1. Create a free cluster at MongoDB Atlas
2. Whitelist your server IP address
3. Create a database user
4. Get the connection string
5. Update `MONGODB_URI` in `.env`

## 📊 Database Schema

### Key Collections
- **users** - User accounts and profiles
- **festivals** - Festival information and schedules
- **events** - Event details and registrations
- **donations** - Donation records and chanda collections
- **volunteers** - Volunteer registrations and assignments
- **galleryitems** - Gallery images and videos
- **albums** - Gallery albums
- **notifications** - Notification records
- **news** - News and announcements
- **feedback** - User feedback
- **auditlogs** - System audit trail
- **usersettings** - User preferences
- **appsettings** - Application configuration

## 🔧 Troubleshooting

### MongoDB Connection Error
```
Error connecting to MongoDB: connect ECONNREFUSED 127.0.0.1:27017
```
**Solution**: Start MongoDB locally or update `MONGODB_URI` to use MongoDB Atlas

### Port Already in Use
```
Error: listen EADDRINUSE: address already in use :::5000
```
**Solution**: Change the PORT in `.env` or stop the process using port 5000

### JWT Token Expired
**Solution**: Login again to get a new token

## 📝 Development Guidelines

### Code Structure
```
backend/
├── config/          # Database configuration
├── controllers/     # Business logic
├── middleware/      # Auth, validation, cache
├── models/          # Mongoose schemas
├── routes/          # API routes
├── uploads/         # File uploads (auto-created)
└── server.js        # Main server file

frontend/
├── index.html       # Main HTML
├── app.js           # Frontend logic
├── style.css        # Styles
├── manifest.json     # PWA manifest
└── sw.js            # Service Worker
```

### Adding New Features

1. Create model in `models/`
2. Create controller in `controllers/`
3. Create routes in `routes/`
4. Add route to `server.js`
5. Add frontend functions in `frontend/app.js`
6. Add UI elements in `frontend/index.html`

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## 📄 License

ISC

## 👥 Team

**Antigravity** - Development Team

## 🙏 Acknowledgments

- Kesari Brigade Community
- All contributors and volunteers

---

**Built with ❤️ for Service, Culture, and Unity**
