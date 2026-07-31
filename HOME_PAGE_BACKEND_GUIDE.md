# Home Page Backend Guide

## Overview

The home page is a public-facing landing page and depends on a few backend APIs to render its main sections.

## Required public endpoints

### 1. Upcoming celebration / festival spotlight
- Method: `GET`
- Route: `/api/festivals`
- Used by: home page upcoming card

Expected response:

```json
{
  "success": true,
  "count": 3,
  "data": [
    {
      "title": "Shivaji Jayanti Festival",
      "slug": "shivaji-jayanti-festival",
      "startDate": "2026-02-19T00:00:00.000Z",
      "importance": "Grand cultural celebration..."
    }
  ]
}
```

Required fields:
- `title`
- `slug`
- `startDate`
- `importance`

---

### 2. Latest announcement
- Method: `GET`
- Route: `/api/news?limit=1`
- Used by: home page announcement spotlight

Expected response:

```json
{
  "success": true,
  "data": [
    {
      "title": "New Sanitation Drive",
      "content": "Join the upcoming cleanliness campaign...",
      "category": "Announcement",
      "createdAt": "2026-07-20T10:00:00.000Z",
      "authorId": {
        "name": "Committee"
      }
    }
  ]
}
```

Required fields:
- `title`
- `content`
- `category`
- `createdAt`
- `authorId.name`

---

### 3. Public donation dashboard
- Method: `GET`
- Route: `/api/donations/public`
- Used by: donation stat box and welfare progress bar

Expected response:

```json
{
  "success": true,
  "total": 250000,
  "data": [
    {
      "donorName": "Ramesh",
      "amount": 5000,
      "paymentMode": "UPI",
      "date": "2026-07-21T09:00:00.000Z",
      "festivalId": {
        "title": "Shivaji Jayanti Festival"
      }
    }
  ]
}
```

Required fields:
- `total`
- `data[]`

---

### 4. Community feedback / testimonials
- Method: `GET`
- Route: `/api/feedback`
- Used by: “Voice of the Community” section

Expected response:

```json
{
  "success": true,
  "data": [
    {
      "name": "Rajesh Kumar",
      "type": "Volunteer",
      "rating": 5,
      "content": "Excellent organization and service."
    }
  ]
}
```

Required fields:
- `name`
- `type`
- `rating`
- `content`

---

## Home page frontend usage

The home page logic is managed in:
- `frontend/app.js`

The main home-loading flow is triggered by:
- `loadPublicHomeData()`

That function pulls data from:
1. `/api/festivals`
2. `/api/news?limit=1`
3. `/api/donations/public`
4. `/api/feedback`

## Backend development priorities

1. Keep all home-page APIs public.
2. Return the exact field names used by the frontend.
3. Sort festivals by date in ascending order for the next celebration card.
4. For news, support a `limit` query so the home section can request only one item.
5. For public donations, aggregate approved donation totals and return a clean `total` value.

## Notes

This home page is designed to stay simple and public. Backend work should focus on stable, predictable JSON shape rather than extra custom formatting.
