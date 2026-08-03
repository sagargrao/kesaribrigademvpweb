# Home Page and Admin Page Button & Function Guide

## Overview
This document lists the main buttons and functions available on the public home page and the secure admin page of the Kesari Brigade website.

---

# 1. Home Page Buttons and Functions

## 1.1 Header and Navigation Buttons

### Navigation links
These buttons let users move between the public sections of the site:
- Home
- About
- Festivals
- Gallery
- News
- Donation
- Feedback
- Contact
- Login

### Related functions
- `navigateTo(page)`
  - Switches the visible page/view.
- `scrollToSection(id)`
  - Scrolls smoothly to a specific section on the page.
- `initNavigation()`
  - Attaches click behavior to navigation links.
- `initMobileMenu()`
  - Opens and closes the mobile navigation menu.

---

## 1.2 Hero Section Buttons

### Buttons
- Explore Festivals
- Become Member
- Bell / notification icon
- Scroll Down indicator

### Related functions
- `navigateTo('festivals')`
  - Opens the festivals page.
- `scrollToSection('home-login-section')`
  - Moves to the member login/register area.
- `ringBell()`
  - Triggers the bell animation / interaction effect.

---

## 1.3 Home Page Content Buttons

### Buttons present in the home view
- Learn More About Us
- View Entire Gallery
- Contribute Now
- Apply as Volunteer

### Related functions
- `navigateTo('about')`
  - Opens the About page.
- `navigateTo('gallery')`
  - Opens the Gallery page.
- `navigateTo('donation')`
  - Opens the Donation page.
- `openVolunteerModal()`
  - Opens the volunteer application modal.

---

## 1.4 Member Login / Registration Section

### Buttons
- Access Member Area
- Get Member ID
- My Dashboard
- Donate
- Volunteer
- Logout

### Related functions
- `handleHomeLogin(event)`
  - Authenticates a member using phone and password.
- `handleHomeRegister(event)`
  - Registers a new public member account.
- `showHomeMemberCard(user)`
  - Displays the logged-in member card after successful login.
- `updateAuthNav()`
  - Updates the top navigation based on login state.
- `restoreSession()`
  - Restores an existing user session from local storage.
- `logoutUser()`
  - Logs out the current member and clears stored login data.

---

## 1.5 Home Page Functional Areas

### Public content loading
- Loads upcoming festivals
- Loads latest news announcements
- Loads donation progress
- Loads community testimonials
- Loads committee members
- Loads sponsors

### Related functions
- `loadPublicHomeData()`
  - Fetches and renders all major home-page widgets.
- `renderUpcomingFestival(festivals)`
  - Shows the next festival card.
- `renderLatestAnnouncement(news)`
  - Displays the latest approved news item.
- `renderDonationProgress(data)`
  - Shows donation target progress.
- `renderTestimonials(feedback, containerId)`
  - Shows community feedback/testimonials.
- `renderCommittee(members, containerId)`
  - Displays committee members on the home page.
- `renderSponsors(sponsors)`
  - Shows sponsor/patron cards.
- `loadHomeStats()`
  - Loads and animates the home statistics counters.

---

## 1.6 Other Home Page Sections and Functions

### About page section
- `loadAboutPage()`
  - Loads about-page content and committee members.

### Festivals page section
- `loadFestivalsPage()`
  - Loads festival cards.
- `renderFestivalCards(festivals)`
  - Displays festival cards.
- `filterFestivals(type)`
  - Filters festivals by category.
- `openFestival(slug, id)`
  - Opens the selected festival detail view.

### Gallery page section
- `loadGalleryPage()`
  - Loads gallery media.
- `filterGallery(type)`
  - Filters gallery items by category.
- `openLightbox(imgSrc, caption)`
  - Opens a photo lightbox.
- `openVideoLightbox(url, title)`
  - Opens a video lightbox.

### News page section
- `loadNewsPage(page = 1)`
  - Loads news posts with pagination.
- `searchNews()`
  - Searches the news list.
- `filterNewsCategory()`
  - Filters news by selected category.
- `expandNewsItem(btn, id)`
  - Expands or collapses a news detail section.

### Donation page section
- `loadDonationPage()`
  - Loads donations UI and available festival options.
- `switchDonationTab(tab)`
  - Switches between general donation and collector chanda entry.
- `toggleTxnId(mode)`
  - Shows or hides transaction ID input depending on payment mode.
- `generateUPIQRCode()`
  - Generates UPI QR information.
- `handlePublicDonation(event)`
  - Submits a public online donation.
- `handleCollectorChanda(event)`
  - Records cash/chanda collection by collector.

### Feedback page section
- `loadFeedbackPage()`
  - Loads feedback page content.
- `handleFeedbackSubmission(event)`
  - Submits user feedback.
- `toggleFeedbackName(isAnon)`
  - Enables or disables name entry for anonymous feedback.

### Contact page section
- `loadContactPage()`
  - Loads contact details, social links, and map embed.

### Member dashboard
- `loadMemberDashboard()`
  - Loads the logged-in member’s dashboard.
- `renderVolunteerHistory(list)`
  - Displays volunteer history.
- `renderDonationHistory(list)`
  - Displays donation history.
- `handleProfileUpdate(event)`
  - Updates member profile details.
- `downloadMembershipCard()`
  - Opens the print/download view for the membership card.

---

# 2. Admin Page Buttons and Functions

## 2.1 Admin Login Screen

### Buttons
- Access Console
- Password visibility toggle

### Related functions
- `togglePass()`
  - Shows or hides the password field.
- Admin login form submission handler
  - Sends phone/password to the authentication endpoint.
  - Checks whether the user has an allowed admin role.

---

## 2.2 Admin Sidebar Buttons

### Sidebar navigation buttons
- Overview
- Members
- Volunteers
- Festivals
- Gallery
- News
- Donations
- Chanda
- Feedback
- Committee
- Sponsors
- Settings
- Audit Logs
- Logout

### Related functions
- `activateTab(tab)`
  - Switches the active admin section.
- `toggleSidebar()`
  - Opens/closes the mobile sidebar.
- `adminLogout()`
  - Logs out the admin and returns to the login screen.

---

## 2.3 Overview Page Buttons and Functions

### Buttons
- None directly visible, but metrics are displayed.

### Related functions
- `loadOverview()`
  - Loads dashboard metrics, recent donations, and area-wise collections.

---

## 2.4 Members Section Buttons and Functions

### Buttons
- Approve
- Reject
- Suspend
- Role dropdown

### Related functions
- `loadMembers()`
  - Fetches and displays member records.
- `setMemberStatus(id, status)`
  - Approves, rejects, or suspends a member.
- `changeMemberRole(id, role)`
  - Updates a member’s role.

---

## 2.5 Volunteers Section Buttons and Functions

### Buttons
- Approve volunteer
- Reject volunteer
- Issue certificate
- Festival filter dropdown

### Related functions
- `loadVolunteers()`
  - Fetches volunteer applications for the selected festival.
- `updateVol(id, status)`
  - Approves or rejects a volunteer application.
- `issueCert(id)`
  - Marks a volunteer certificate as issued.

---

## 2.6 Festivals Section Buttons and Functions

### Buttons
- New Festival
- Manage
- Edit
- Delete
- Add schedule item
- Add sponsor
- Add live update

### Related functions
- `loadFestivals()`
  - Loads all festival records.
- `openFestModal()`
  - Opens the create festival modal.
- `openFestEditModal(id)`
  - Opens the edit festival modal.
- `submitFestival(e)`
  - Creates or updates a festival.
- `deleteFestival(id, title)`
  - Deletes a festival.
- `openFestSubModal(id)`
  - Opens the sub-management modal for schedule/sponsors/live updates.
- `switchSubTab(tab)`
  - Switches between schedule, sponsor, and live update tabs.
- `addSchedule(e)`
  - Adds a timetable item to a festival.
- `addSponsor(e)`
  - Adds a sponsor entry for a festival.
- `addLiveUpdate(e)`
  - Posts a live update for a festival.
- `refreshFestivalLocal()`
  - Refreshes the local festival list after changes.

---

## 2.7 Gallery Section Buttons and Functions

### Buttons
- Upload Media
- Delete media item

### Related functions
- `loadGallery()`
  - Loads gallery items for admin management.
- `openGalleryUploadModal()`
  - Opens the gallery upload modal.
- `previewGallery(e)`
  - Shows a preview of the selected image/video before upload.
- `submitGalleryItem(e)`
  - Uploads and saves gallery media.
- `deleteGalleryItem(id, title)`
  - Deletes gallery media.

---

## 2.8 News Section Buttons and Functions

### Buttons
- Write Article
- Delete article

### Related functions
- `loadNews()`
  - Loads news/announcement records.
- `openNewsModal()`
  - Opens the news creation modal.
- `submitNews(e)`
  - Creates or publishes a news item.
- `deleteNews(id, title)`
  - Deletes a news item.

---

## 2.9 Donations Section Buttons and Functions

### Buttons
- Export CSV
- Approve donation
- Reject donation

### Related functions
- `loadDonations()`
  - Loads the donation log.
- `approveDon(id)`
  - Approves a donation request.
- `rejectDon(id)`
  - Rejects a donation request.
- `exportDonations()`
  - Exports donation data to CSV.

---

## 2.10 Chanda Section Buttons and Functions

### Buttons
- None directly visible in the UI.

### Related functions
- `loadChanda()`
  - Loads chanda collector reports.

---

## 2.11 Feedback Section Buttons and Functions

### Buttons
- Moderate / change status

### Related functions
- `loadFeedback()`
  - Loads feedback records.
- `moderateFeed(id, status)`
  - Updates feedback status.

---

## 2.12 Committee Section Buttons and Functions

### Buttons
- Add Member
- Edit Member
- Delete Member

### Related functions
- `loadCommittee()`
  - Loads committee member records.
- `openCommitteeModal()`
  - Opens the add committee modal.
- `openCommitteeEditModal(id)`
  - Opens the edit committee modal.
- `submitCommitteeMember(e)`
  - Creates or updates a committee member.
- `deleteCommitteeMember(id, name)`
  - Deletes a committee member.

---

## 2.13 Sponsors Section Buttons and Functions

### Buttons
- Add Sponsor
- Edit Sponsor
- Delete Sponsor

### Related functions
- `loadSponsors()`
  - Loads sponsor/patron records.
- `openSponsorModal()`
  - Opens the add sponsor modal.
- `openSponsorEditModal(id)`
  - Opens the edit sponsor modal.
- `submitSponsor(e)`
  - Creates or updates a sponsor entry.
- `deleteSponsor(id, name)`
  - Deletes a sponsor entry.

---

## 2.14 Settings Section Buttons and Functions

### Buttons
- Save Settings

### Related functions
- `loadSettings()`
  - Loads current site settings into the form.
- `saveSettings(e)`
  - Saves site identity, contact, social media, and donation settings.

---

## 2.15 Audit Logs Section Buttons and Functions

### Buttons
- None directly visible beyond the tab itself.

### Related functions
- `loadAudit()`
  - Loads audit-log records.

---

# 3. Common Utility Functions Used by Both Pages

- `api()` / `apiFetch()`
  - Sends requests to the backend API.
- `showToast()` / `toast()`
  - Shows notification messages.
- `showLoading()` / `hideLoading()`
  - Controls the loading overlay.
- `openModal(id)` / `closeModal(id)`
  - Opens and closes modal popups.
- `loadingRow(cols)` / `emptyRow(cols, msg)`
  - Creates table placeholder rows.
- `setText(id, val)`
  - Updates text content of an HTML element.
- `escHtml(s)`
  - Escapes text for safe insertion into HTML.

---

# 4. Summary
- The home page is built for public visitors and includes navigation, member access, festivals, gallery, news, donation, feedback, and contact features.
- The admin page is built for authorized staff and includes management tools for members, volunteers, festivals, media, donations, feedback, committee members, sponsors, settings, and audit logs.
