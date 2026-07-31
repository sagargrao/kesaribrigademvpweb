# Kesari Brigade Platform - Quick Setup Guide

This guide will help you set up the Kesari Brigade MVP platform quickly and efficiently.

## 🚀 Quick Start (5 Minutes)

### Step 1: Install Dependencies

```bash
# Navigate to backend directory
cd backend

# Install Node.js dependencies
npm install
```

### Step 2: Configure Environment

Create a `.env` file in the `backend` directory with the following content:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/kesari_brigade
JWT_SECRET=kesari_brigade_secret_key_2026_change_in_production
```

### Step 3: Start MongoDB

**Option A: Local MongoDB**
```bash
# Windows
mongod

# Linux/Mac
sudo systemctl start mongod
```

**Option B: MongoDB Atlas (Recommended for production)**
1. Go to https://www.mongodb.com/cloud/atlas
2. Create a free account
3. Create a new cluster (free tier)
4. Click "Connect" → "Connect your application"
5. Copy the connection string
6. Replace `<password>` with your database password
7. Update `MONGODB_URI` in `.env` file

### Step 4: Start the Server

```bash
cd backend
npm start
```

The server will start on `http://localhost:5000`

### Step 5: Access the Application

Open your browser and go to: `http://localhost:5000`

## 👤 First Time Setup

### Register Super Admin

1. Open the application in your browser
2. Click on "Register"
3. Fill in the registration form
4. The first registered user automatically becomes Super Admin

### Initialize App Settings

After logging in as Super Admin, initialize default settings:

```bash
# Using curl
curl -X POST http://localhost:5000/api/settings/initialize \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

Or use the admin dashboard once implemented.

## 🔧 Common Issues & Solutions

### Issue: MongoDB Connection Failed

**Error:** `Error connecting to MongoDB: connect ECONNREFUSED 127.0.0.1:27017`

**Solutions:**
1. Make sure MongoDB is running: `mongod` (local) or check Atlas cluster
2. Check if MongoDB is on correct port (default: 27017)
3. Verify `MONGODB_URI` in `.env` file
4. Check firewall settings

### Issue: Port Already in Use

**Error:** `Error: listen EADDRINUSE: address already in use :::5000`

**Solutions:**
1. Change PORT in `.env` file to another port (e.g., 3000, 8080)
2. Stop the process using port 5000:
   ```bash
   # Windows
   netstat -ano | findstr :5000
   taskkill /PID <PID> /F
   
   # Linux/Mac
   lsof -ti:5000 | xargs kill -9
   ```

### Issue: Module Not Found

**Error:** `Cannot find module 'express'`

**Solution:**
```bash
cd backend
npm install
```

### Issue: JWT Token Invalid

**Error:** `Not authorized, token failed`

**Solution:**
1. Login again to get a new token
2. Check that JWT_SECRET in `.env` matches what was used when token was generated
3. Clear browser cookies and localStorage

## 📱 Testing the Application

### Test Authentication

```bash
# Register a new user
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test User",
    "password": "password123",
    "dob": "1990-01-01",
    "gender": "Male",
    "phone": "9876543210",
    "address": "Test Address",
    "bloodGroup": "O+",
    "emergencyContact": "9876543211"
  }'

# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "9876543210",
    "password": "password123"
  }'
```

### Test Public Endpoints

```bash
# Get festivals
curl http://localhost:5000/api/festivals

# Get public settings
curl http://localhost:5000/api/settings/public

# Get events
curl http://localhost:5000/api/events
```

## 🚀 Production Deployment

### Using PM2 (Recommended)

```bash
# Install PM2 globally
npm install -g pm2

# Start the application
pm2 start server.js --name kesari-brigade

# Save PM2 configuration
pm2 save

# Setup PM2 to start on system boot
pm2 startup
```

### Using Docker (Optional)

Create a `Dockerfile` in the backend directory:

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY . .

EXPOSE 5000

CMD ["node", "server.js"]
```

Build and run:
```bash
docker build -t kesari-brigade .
docker run -p 5000:5000 --env-file .env kesari-brigade
```

### Environment Variables for Production

```env
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/kesari_brigade
JWT_SECRET=<strong-random-secret-key>
SYSTEM_API_KEY=<random-api-key>
```

## 📊 Monitoring & Logs

### View PM2 Logs

```bash
pm2 logs kesari-brigade
```

### Monitor Application

```bash
pm2 monit
```

### Restart Application

```bash
pm2 restart kesari-brigade
```

## 🔒 Security Best Practices

1. **Change JWT Secret** - Use a strong, random secret in production
2. **Use HTTPS** - Configure SSL/TLS for production
3. **Enable CORS** - Restrict CORS to your domain only
4. **Rate Limiting** - Already configured, adjust as needed
5. **Input Validation** - Already implemented with express-validator
6. **Regular Updates** - Keep dependencies updated

## 📞 Support

For issues or questions:
1. Check the main README.md
2. Review API documentation
3. Check MongoDB logs
4. Check application logs

## 🎯 Next Steps

After successful setup:

1. **Create Festivals** - Add festival information
2. **Create Events** - Schedule events for festivals
3. **Upload Gallery** - Add images and videos
4. **Setup Donations** - Configure UPI payment details
5. **Recruit Volunteers** - Enable volunteer registration
6. **Send Notifications** - Start using notification system

---

**Happy Setup! 🎉**
