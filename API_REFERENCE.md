# Kesari Brigade Platform - API Reference

Complete API endpoint documentation for the Kesari Brigade MVP Platform.

**Base URL**: `http://localhost:5000/api`

**Authentication**: Bearer Token (JWT) required for protected endpoints

---

## 🔐 Authentication

### Register User
```http
POST /auth/register
```

**Request Body:**
```json
{
  "name": "string (required)",
  "password": "string (min 6 chars, required)",
  "dob": "YYYY-MM-DD (required)",
  "gender": "Male|Female|Other (required)",
  "phone": "string (10 digits, required, unique)",
  "email": "string (optional)",
  "address": "string (required)",
  "occupation": "string (optional)",
  "bloodGroup": "A+|A-|B+|B-|AB+|AB-|O+|O-|Unknown (required)",
  "emergencyContact": "string (10 digits, required)",
  "aadhaar": "string (optional)",
  "interests": "string or array (optional)",
  "skills": "string or array (optional)"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Registration submitted successfully. Your member ID has been generated instantly.",
  "data": {
    "id": "string",
    "name": "string",
    "phone": "string",
    "role": "Member",
    "status": "Approved",
    "memberId": "KBMVP-000001"
  }
}
```

### Login
```http
POST /auth/login
```

**Request Body:**
```json
{
  "phone": "string (required)",
  "password": "string (required)"
}
```

**Response:**
```json
{
  "success": true,
  "token": "jwt_token_string",
  "user": {
    "id": "string",
    "name": "string",
    "phone": "string",
    "role": "string",
    "status": "string",
    "memberId": "string",
    "photo": "string",
    "qrCodeUrl": "string"
  }
}
```

### Get Profile
```http
GET /auth/profile
Authorization: Bearer <token>
```

### Update Profile
```http
PUT /auth/profile
Authorization: Bearer <token>
```

### Get Members (Admin)
```http
GET /auth/members?search=&role=&status=
Authorization: Bearer <token>
```

**Query Parameters:**
- `search`: Search by name, phone, or memberId
- `role`: Filter by role
- `status`: Filter by status

### Update Member Status (Admin)
```http
PUT /auth/members/:id/status
Authorization: Bearer <token>
```

---

## 🎪 Festivals

### Get All Festivals
```http
GET /festivals
```

**Response:**
```json
{
  "success": true,
  "count": 10,
  "data": [
    {
      "_id": "string",
      "title": "string",
      "slug": "string",
      "bannerUrl": "string",
      "history": "string",
      "importance": "string",
      "startDate": "YYYY-MM-DD",
      "endDate": "YYYY-MM-DD",
      "targetDonation": 0,
      "collectedDonation": 0
    }
  ]
}
```

### Get Festival by Slug
```http
GET /festivals/slug/:slug
```

### Create Festival (Admin)
```http
POST /festivals
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "title": "string (required)",
  "bannerUrl": "string",
  "history": "string",
  "importance": "string",
  "startDate": "YYYY-MM-DD (required)",
  "endDate": "YYYY-MM-DD (required)",
  "targetDonation": "number"
}
```

### Update Festival (Admin)
```http
PUT /festivals/:id
Authorization: Bearer <token>
```

### Delete Festival (Admin)
```http
DELETE /festivals/:id
Authorization: Bearer <token>
```

### Add Live Update (Admin)
```http
POST /festivals/:id/updates
Authorization: Bearer <token>
```

### Add Schedule Item (Admin)
```http
POST /festivals/:id/schedule
Authorization: Bearer <token>
```

### Add Sponsor (Admin)
```http
POST /festivals/:id/sponsors
Authorization: Bearer <token>
```

---

## 🙋 Volunteers

### Register for Festival
```http
POST /volunteers
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "festivalId": "string (required)",
  "category": "Decoration|Finance|Food|Security|Media|Photography|Medical|Cleaning|Traffic|Stage (required)"
}
```

### Get Festival Volunteers
```http
GET /volunteers/festival/:festivalId
```

### Get My Volunteer Registrations
```http
GET /volunteers/my-registrations
Authorization: Bearer <token>
```

### Update Volunteer Status (Admin)
```http
PUT /volunteers/:id/status
Authorization: Bearer <token>
```

### Update Volunteer Work (Admin)
```http
PUT /volunteers/:id/work
Authorization: Bearer <token>
```

### Mark Attendance (Admin)
```http
PUT /volunteers/:id/attendance
Authorization: Bearer <token>
```

---

## 💰 Donations

### Create Donation
```http
POST /donations
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "donorName": "string (required)",
  "amount": "number (required)",
  "paymentMode": "UPI|Bank Transfer|Cash (required)",
  "transactionId": "string",
  "purpose": "General|Ganeshotsava|Other Festival",
  "consentPublish": true
}
```

### Get Donations
```http
GET /donations?page=1&limit=20&status=&festivalId=
```

### Get My Donations
```http
GET /donations/my-donations
Authorization: Bearer <token>
```

### Update Donation Status (Admin)
```http
PUT /donations/:id/status
Authorization: Bearer <token>
```

### Generate UPI QR Code
```http
POST /donations/qrcode
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "amount": "number (required)",
  "purpose": "string"
}
```

---

## 📰 News & Announcements

### Get All News
```http
GET /news?page=1&limit=10&category=
```

### Get Featured News
```http
GET /news/featured
```

### Create News (Admin)
```http
POST /news
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "title": "string (required)",
  "content": "string (required)",
  "category": "Announcement|News|Update|Press Release (required)",
  "imageUrl": "string",
  "isPinned": false
}
```

### Update News (Admin)
```http
PUT /news/:id
Authorization: Bearer <token>
```

### Delete News (Admin)
```http
DELETE /news/:id
Authorization: Bearer <token>
```

---

## 📝 Feedback

### Submit Feedback
```http
POST /feedback
```

**Request Body:**
```json
{
  "name": "string (required)",
  "email": "string",
  "type": "Suggestion|Complaint|Compliment|Bug Report|Other (required)",
  "rating": "number (1-5)",
  "content": "string (required)"
}
```

### Get Feedback (Admin)
```http
GET /feedback/admin
Authorization: Bearer <token>
```

### Update Feedback Status (Admin)
```http
PUT /feedback/:id/status
Authorization: Bearer <token>
```

---

## 📊 Analytics

### Get Dashboard Stats (Admin)
```http
GET /analytics/dashboard
Authorization: Bearer <token>
```

### Get Donation Analytics (Admin)
```http
GET /analytics/donations?period=week|month|year
Authorization: Bearer <token>
```

### Get Member Analytics (Admin)
```http
GET /analytics/members?period=week|month|year
Authorization: Bearer <token>
```

### Get Volunteer Analytics (Admin)
```http
GET /analytics/volunteers?period=week|month|year
Authorization: Bearer <token>
```

### Get Audit Logs (Super Admin)
```http
GET /analytics/audit-logs?page=1&limit=50
Authorization: Bearer <token>
```

---

## 🎯 Events

### Get Events
```http
GET /events?type=&status=&festivalId=&page=1&limit=20
```

**Query Parameters:**
- `type`: Festival|Meeting|Cultural|Social|Religious|Charity|Training|Other
- `status`: Draft|Published|Ongoing|Completed|Cancelled
- `festivalId`: Filter by festival
- `search`: Search by title, description, location

### Get Event by ID
```http
GET /events/:id
```

### Create Event (Admin)
```http
POST /events
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "title": "string (required)",
  "description": "string (required)",
  "type": "string (required)",
  "festivalId": "string",
  "bannerUrl": "string",
  "startDate": "YYYY-MM-DD (required)",
  "endDate": "YYYY-MM-DD (required)",
  "startTime": "string (required)",
  "endTime": "string (required)",
  "location": "string (required)",
  "venue": "string",
  "maxAttendees": "number",
  "registrationRequired": false
}
```

### Update Event (Admin)
```http
PUT /events/:id
Authorization: Bearer <token>
```

### Delete Event (Admin)
```http
DELETE /events/:id
Authorization: Bearer <token>
```

### Register for Event
```http
POST /events/:id/register
Authorization: Bearer <token>
```

### Cancel Registration
```http
DELETE /events/:id/register
Authorization: Bearer <token>
```

### Mark Attendance (Admin)
```http
PUT /events/:id/attendees/:userId
Authorization: Bearer <token>
```

### Get Upcoming Events
```http
GET /events/upcoming?limit=5
```

### Get My Registrations
```http
GET /events/my-registrations
Authorization: Bearer <token>
```

---

## 🖼️ Gallery

### Get Gallery Items
```http
GET /gallery/items?type=&category=&festivalId=&albumId=&isFeatured=&page=1&limit=20
```

**Query Parameters:**
- `type`: Image|Video
- `category`: Festival|Event|Temple|Cultural|Social|Charity|General
- `festivalId`: Filter by festival
- `albumId`: Filter by album
- `isFeatured`: true|false

### Get Gallery Item by ID
```http
GET /gallery/items/:id
```

### Create Gallery Item (Admin)
```http
POST /gallery/items
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "title": "string (required)",
  "description": "string",
  "type": "Image|Video (required)",
  "url": "string (required)",
  "thumbnailUrl": "string",
  "category": "string (required)",
  "festivalId": "string",
  "eventId": "string",
  "albumId": "string",
  "tags": ["string"],
  "isFeatured": false
}
```

### Update Gallery Item (Admin)
```http
PUT /gallery/items/:id
Authorization: Bearer <token>
```

### Delete Gallery Item (Admin)
```http
DELETE /gallery/items/:id
Authorization: Bearer <token>
```

### Like/Unlike Item
```http
POST /gallery/items/:id/like
Authorization: Bearer <token>
```

### Get Albums
```http
GET /gallery/albums?category=&festivalId=&isFeatured=&page=1&limit=10
```

### Get Album by ID
```http
GET /gallery/albums/:id
```

### Create Album (Admin)
```http
POST /gallery/albums
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "title": "string (required)",
  "description": "string",
  "coverImage": "string",
  "category": "string (required)",
  "festivalId": "string",
  "eventId": "string",
  "tags": ["string"],
  "isFeatured": false
}
```

### Update Album (Admin)
```http
PUT /gallery/albums/:id
Authorization: Bearer <token>
```

### Delete Album (Admin)
```http
DELETE /gallery/albums/:id
Authorization: Bearer <token>
```

### Get Featured Items
```http
GET /gallery/featured?limit=10
```

---

## 💵 Chanda Collection

### Collect Chanda
```http
POST /chanda/collect
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "donorName": "string (required)",
  "amount": "number (required)",
  "paymentMode": "UPI|Bank Transfer|Cash (required)",
  "transactionId": "string",
  "village": "string",
  "street": "string",
  "phone": "string",
  "remarks": "string",
  "consentPublish": true,
  "festivalId": "string"
}
```

### Get Daily Collection
```http
GET /chanda/daily?date=YYYY-MM-DD
Authorization: Bearer <token>
```

### Get Village Report (Admin)
```http
GET /chanda/reports/village?startDate=&endDate=&festivalId=
Authorization: Bearer <token>
```

### Get Collector Report (Admin)
```http
GET /chanda/reports/collector?startDate=&endDate=&festivalId=
Authorization: Bearer <token>
```

### Search Chanda
```http
GET /chanda/search?search=&village=&collectorId=&festivalId=&startDate=&endDate=&paymentMode=&page=1&limit=20
Authorization: Bearer <token>
```

### Generate Receipt
```http
GET /chanda/receipt/:id
Authorization: Bearer <token>
```

### Get Dashboard
```http
GET /chanda/dashboard
Authorization: Bearer <token>
```

### Export Chanda (Admin)
```http
GET /chanda/export?startDate=&endDate=&festivalId=&village=&collectorId=
Authorization: Bearer <token>
```

### Update Chanda (Admin)
```http
PUT /chanda/:id
Authorization: Bearer <token>
```

### Delete Chanda (Admin)
```http
DELETE /chanda/:id
Authorization: Bearer <token>
```

---

## 🔔 Notifications

### Get Notifications (Admin)
```http
GET /notifications?type=&status=&priority=&targetAudience=&page=1&limit=20
Authorization: Bearer <token>
```

### Get My Notifications
```http
GET /notifications/my-notifications?unreadOnly=false&limit=20
Authorization: Bearer <token>
```

### Get Notification by ID
```http
GET /notifications/:id
Authorization: Bearer <token>
```

### Create Notification (Admin)
```http
POST /notifications
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "title": "string (required)",
  "body": "string (required)",
  "type": "Festival|Event|Donation|Volunteer|Emergency|General|Live Update (required)",
  "priority": "Low|Normal|High|Urgent (required)",
  "targetAudience": "All|Members|Volunteers|Admins|Specific (required)",
  "targetUsers": ["string"],
  "festivalId": "string",
  "eventId": "string",
  "donationId": "string",
  "volunteerId": "string",
  "imageUrl": "string",
  "actionUrl": "string",
  "actionLabel": "string",
  "scheduledFor": "YYYY-MM-DDTHH:mm:ss"
}
```

### Update Notification (Admin)
```http
PUT /notifications/:id
Authorization: Bearer <token>
```

### Delete Notification (Super Admin)
```http
DELETE /notifications/:id
Authorization: Bearer <token>
```

### Mark as Read
```http
PUT /notifications/:id/read
Authorization: Bearer <token>
```

### Mark All as Read
```http
PUT /notifications/read-all
Authorization: Bearer <token>
```

### Get Notification Stats (Admin)
```http
GET /notifications/stats
Authorization: Bearer <token>
```

---

## ⚙️ Settings

### Get Public Settings
```http
GET /settings/public
```

### Get User Settings
```http
GET /settings/user
Authorization: Bearer <token>
```

### Update User Settings
```http
PUT /settings/user
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "notifications": {
    "email": true,
    "push": true,
    "sms": false,
    "festival": true,
    "event": true,
    "donation": true,
    "volunteer": true,
    "emergency": true
  },
  "privacy": {
    "showProfile": true,
    "showContact": false,
    "showDonations": false,
    "showVolunteerWork": true
  },
  "preferences": {
    "language": "en",
    "theme": "auto",
    "timezone": "Asia/Kolkata",
    "dateFormat": "DD/MM/YYYY"
  }
}
```

### Update Notification Preferences
```http
PUT /settings/notifications
Authorization: Bearer <token>
```

### Update Privacy Settings
```http
PUT /settings/privacy
Authorization: Bearer <token>
```

### Register Device Token
```http
POST /settings/device-token
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "token": "string (required)",
  "platform": "web|android|ios (required)"
}
```

### Remove Device Token
```http
DELETE /settings/device-token
Authorization: Bearer <token>
```

### Get App Settings (Admin)
```http
GET /settings/app?category=
Authorization: Bearer <token>
```

### Get App Setting by Key
```http
GET /settings/app/:key
Authorization: Bearer <token>
```

### Upsert App Setting (Super Admin)
```http
PUT /settings/app
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "key": "string (required)",
  "value": "mixed (required)",
  "category": "general|festival|donation|volunteer|notification|payment (required)",
  "description": "string",
  "isPublic": false
}
```

### Delete App Setting (Super Admin)
```http
DELETE /settings/app/:key
Authorization: Bearer <token>
```

### Initialize Default Settings (Super Admin)
```http
POST /settings/initialize
Authorization: Bearer <token>
```

---

## 📊 Dashboard

### Get Dashboard Overview
```http
GET /dashboard/overview
Authorization: Bearer <token>
```

### Get Festival Stats
```http
GET /dashboard/festival-stats
Authorization: Bearer <token>
```

### Get Member Stats
```http
GET /dashboard/member-stats?period=week|month|year
Authorization: Bearer <token>
```

### Get Donation Stats
```http
GET /dashboard/donation-stats?period=week|month|year
Authorization: Bearer <token>
```

### Get Volunteer Stats
```http
GET /dashboard/volunteer-stats
Authorization: Bearer <token>
```

### Get Analytics
```http
GET /dashboard/analytics?type=donations|members|volunteers|events&period=month
Authorization: Bearer <token>
```

### Get Recent Activities
```http
GET /dashboard/activities?limit=20&type=
Authorization: Bearer <token>
```

### Get Quick Stats
```http
GET /dashboard/quick-stats
Authorization: Bearer <token>
```

---

## 📤 File Upload

### Upload Image/File
```http
POST /upload
Content-Type: multipart/form-data
```

**Request Body:**
- `image`: File (required)

**Response:**
```json
{
  "success": true,
  "url": "http://localhost:5000/uploads/filename.jpg"
}
```

---

## 🔒 Error Responses

### 400 Bad Request
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "msg": "Error message",
      "param": "field_name",
      "location": "body"
    }
  ]
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "message": "Not authorized, token failed"
}
```

### 403 Forbidden
```json
{
  "success": false,
  "message": "Role Member is not authorized to access this route"
}
```

### 404 Not Found
```json
{
  "success": false,
  "message": "Resource not found"
}
```

### 500 Internal Server Error
```json
{
  "success": false,
  "message": "Internal Server Error"
}
```

---

## 🎭 User Roles

- **Super Admin** - Full access to all endpoints
- **Festival Admin** - Festival and event management
- **Finance Admin** - Donations and chanda collection
- **Media Admin** - Gallery, news, announcements
- **Volunteer Coordinator** - Volunteer management
- **Committee** - Limited admin access
- **Member** - Regular user access
- **Collector** - Chanda collection access

---

## 📝 Response Format

All successful responses follow this format:

```json
{
  "success": true,
  "message": "Optional success message",
  "data": { ... }
}
```

Paginated responses include:

```json
{
  "success": true,
  "count": 10,
  "total": 100,
  "page": 1,
  "pages": 10,
  "data": [ ... ]
}
```

---

**Last Updated**: July 2026
**Version**: 1.0.0
