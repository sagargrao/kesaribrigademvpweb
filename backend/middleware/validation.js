const { body, param, query, validationResult } = require('express-validator');

// Validation middleware handler
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  next();
};

// Auth validation rules
// Per spec: register with ONLY Full Name + Mobile Number. Everything else is optional profile completion.
const registerValidation = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
  body('phone').trim().notEmpty().withMessage('Phone number is required').matches(/^[6-9]\d{9}$/).withMessage('Invalid Indian phone number (10 digits starting with 6-9)'),
  // Password is optional on initial registration — system generates one or user sets it
  body('password').optional().isLength({ min: 4 }).withMessage('Password must be at least 4 characters'),
  handleValidationErrors
];

const loginValidation = [
  body('phone').trim().notEmpty().withMessage('Phone number is required').matches(/^[6-9]\d{9}$/).withMessage('Invalid phone number'),
  body('password').notEmpty().withMessage('Password is required'),
  handleValidationErrors
];

// Donation validation rules
const donationValidation = [
  body('donorName').trim().notEmpty().withMessage('Donor name is required').isLength({ min: 2, max: 100 }),
  body('amount').isFloat({ min: 1 }).withMessage('Amount must be greater than 0'),
  body('paymentMode').isIn(['UPI', 'Bank Transfer', 'Cash']).withMessage('Invalid payment mode'),
  handleValidationErrors
];

// Event validation rules
const eventValidation = [
  body('title').trim().notEmpty().withMessage('Event title is required').isLength({ min: 3, max: 200 }),
  body('description').trim().notEmpty().withMessage('Description is required').isLength({ min: 10, max: 5000 }),
  body('type').isIn(['Festival', 'Meeting', 'Cultural', 'Social', 'Religious', 'Charity', 'Training', 'Other']).withMessage('Invalid event type'),
  body('startDate').isISO8601().withMessage('Invalid start date'),
  body('endDate').isISO8601().withMessage('Invalid end date'),
  body('startTime').notEmpty().withMessage('Start time is required'),
  body('endTime').notEmpty().withMessage('End time is required'),
  body('location').trim().notEmpty().withMessage('Location is required'),
  handleValidationErrors
];

// Festival validation rules
const festivalValidation = [
  body('title').trim().notEmpty().withMessage('Festival title is required').isLength({ min: 3, max: 200 }),
  body('slug').trim().notEmpty().withMessage('Slug is required').matches(/^[a-z0-9-]+$/).withMessage('Slug must contain only lowercase letters, numbers, and hyphens'),
  body('startDate').isISO8601().withMessage('Invalid start date'),
  body('endDate').isISO8601().withMessage('Invalid end date'),
  handleValidationErrors
];

// Volunteer validation rules
const volunteerValidation = [
  body('festivalId').isMongoId().withMessage('Invalid festival ID'),
  body('category').isIn(['Decoration', 'Finance', 'Food', 'Security', 'Media', 'Photography', 'Medical', 'Cleaning', 'Traffic', 'Stage']).withMessage('Invalid volunteer category'),
  handleValidationErrors
];

// News validation rules
const newsValidation = [
  body('title').trim().notEmpty().withMessage('News title is required').isLength({ min: 3, max: 200 }),
  body('content').trim().notEmpty().withMessage('Content is required').isLength({ min: 10, max: 10000 }),
  body('category').isIn(['Announcement', 'News', 'Update', 'Event', 'Press Release', 'Emergency Alert']).withMessage('Invalid category'),
  handleValidationErrors
];

// Feedback validation rules
const feedbackValidation = [
  body('type').isIn(['Suggestion', 'Complaint', 'Idea', 'Compliment', 'Bug Report', 'Other']).withMessage('Invalid feedback type'),
  body('content').trim().notEmpty().withMessage('Message is required').isLength({ min: 5, max: 2000 }),
  handleValidationErrors
];

// Gallery validation rules
const galleryItemValidation = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ min: 2, max: 200 }),
  body('type').isIn(['Image', 'Video']).withMessage('Invalid media type'),
  body('url').isURL().withMessage('Invalid URL'),
  body('category').isIn(['Festival', 'Event', 'Temple', 'Cultural', 'Social', 'Charity', 'General']).withMessage('Invalid category'),
  handleValidationErrors
];

const albumValidation = [
  body('title').trim().notEmpty().withMessage('Album title is required').isLength({ min: 2, max: 200 }),
  body('category').isIn(['Festival', 'Event', 'Temple', 'Cultural', 'Social', 'Charity', 'General']).withMessage('Invalid category'),
  handleValidationErrors
];

// Chanda validation rules
const chandaValidation = [
  body('donorName').trim().notEmpty().withMessage('Donor name is required').isLength({ min: 2, max: 100 }),
  body('amount').isFloat({ min: 1 }).withMessage('Amount must be greater than 0'),
  body('paymentMode').isIn(['UPI', 'Bank Transfer', 'Cash']).withMessage('Invalid payment mode'),
  handleValidationErrors
];

// Notification validation rules
const notificationValidation = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ min: 2, max: 200 }),
  body('body').trim().notEmpty().withMessage('Body is required').isLength({ min: 5, max: 1000 }),
  body('type').isIn(['Festival', 'Event', 'Donation', 'Volunteer', 'Emergency', 'General', 'Live Update']).withMessage('Invalid notification type'),
  body('priority').isIn(['Low', 'Normal', 'High', 'Urgent']).withMessage('Invalid priority'),
  body('targetAudience').isIn(['All', 'Members', 'Volunteers', 'Admins', 'Specific']).withMessage('Invalid target audience'),
  handleValidationErrors
];

// MongoDB ID validation
const mongoIdValidation = [
  param('id').isMongoId().withMessage('Invalid ID format'),
  handleValidationErrors
];

// Pagination validation
const paginationValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  handleValidationErrors
];

// Sanitize input (remove potentially dangerous content)
const sanitizeInput = (req, res, next) => {
  if (req.body) {
    // Remove any script tags or potentially dangerous HTML
    const sanitizeString = (str) => {
      if (typeof str !== 'string') return str;
      return str.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
                .replace(/<[^>]*>/g, '');
    };

    const sanitizeObject = (obj) => {
      if (typeof obj !== 'object' || obj === null) return obj;
      if (Array.isArray(obj)) {
        return obj.map(sanitizeObject);
      }
      const sanitized = {};
      for (const key in obj) {
        if (typeof obj[key] === 'string') {
          sanitized[key] = sanitizeString(obj[key]);
        } else if (typeof obj[key] === 'object') {
          sanitized[key] = sanitizeObject(obj[key]);
        } else {
          sanitized[key] = obj[key];
        }
      }
      return sanitized;
    };

    req.body = sanitizeObject(req.body);
  }
  next();
};

module.exports = {
  handleValidationErrors,
  registerValidation,
  loginValidation,
  donationValidation,
  eventValidation,
  festivalValidation,
  volunteerValidation,
  newsValidation,
  feedbackValidation,
  galleryItemValidation,
  albumValidation,
  chandaValidation,
  notificationValidation,
  mongoIdValidation,
  paginationValidation,
  sanitizeInput
};
