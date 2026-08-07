const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const connectDB = require('./config/db');
const { sanitizeInput } = require('./middleware/validation');
const { clearCache } = require('./middleware/cache');
require('dotenv').config();

// Initialize DB Connection
connectDB();

const app = express();

// Security Headers: Configured to support local development resource fetching and inline images/styles
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdn.jsdelivr.net"],
        scriptSrcAttr: ["'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdn.jsdelivr.net"],
        styleSrcElem: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdn.jsdelivr.net"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdn.jsdelivr.net"],
        imgSrc: ["'self'", "data:", "*"],
        connectSrc: ["'self'", "*"],
        frameSrc: ["'self'", "https://www.google.com", "https://maps.google.com", "https://*.google.com"],
      },
    },
  })
);

// CORS setup (Allows both the web frontend and mobile clients to call APIs)
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Enable gzip compression
app.use(compression());

// Sanitize input to prevent XSS attacks
app.use(sanitizeInput);

// Rate Limiter to guard against brute-force attacks
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 1000 requests per window
  message: { success: false, message: 'Too many requests from this IP, please try again later.' }
});
app.use('/api/', limiter);

// Create upload directory if it does not exist
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// Static folders for uploaded assets
app.use('/uploads', express.static(uploadDir));

// Upload API endpoint
app.post('/api/upload', upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }
    const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
    res.json({ success: true, url: fileUrl });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Bind API Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/festivals', require('./routes/festivalRoutes'));
app.use('/api/volunteers', require('./routes/volunteerRoutes'));
app.use('/api/donations', require('./routes/donationRoutes'));
app.use('/api/news', require('./routes/newsRoutes'));
app.use('/api/feedback', require('./routes/feedbackRoutes'));
app.use('/api/analytics', require('./routes/analyticsRoutes'));
app.use('/api/events', require('./routes/eventRoutes'));
app.use('/api/gallery', require('./routes/galleryRoutes'));
app.use('/api/chanda', require('./routes/chandaRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));
app.use('/api/house-collection', require('./routes/houseCollectionRoutes'));
app.use('/api/house-collections', require('./routes/houseCollectionRoutes'));
app.use('/api/festival-expenses', require('./routes/festivalExpenseRoutes'));

// Serve static frontend files (SPA Mode)
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));

// =====================================================
// HIDDEN ADMIN PANEL — Secret route only
// Never linked from public UI, source, or navbar
// Only accessible if you know the URL: /admin
// =====================================================
const adminDir = path.join(__dirname, '..', 'frontend', 'admin');

// Serve admin static assets (js, css) ONLY from /admin path
app.use('/admin', express.static(adminDir));

// All /admin/* routes serve the standalone admin shell
app.get('/admin', (req, res) => {
  res.sendFile(path.join(adminDir, 'index.html'));
});
app.get('/admin/*', (req, res) => {
  res.sendFile(path.join(adminDir, 'index.html'));
});

// Public SPA — catch-all (must come after /admin)
app.get('*', (req, res, next) => {
  // If it's an API route, forward it to 404 handler
  if (req.url.startsWith('/api')) return next();
  res.sendFile(path.join(frontendDir, 'index.html'));
});

// 404 Route handler for APIs
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API Endpoint not found' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});
