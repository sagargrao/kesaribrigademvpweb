const mongoose = require('mongoose');

const fallbackFestivals = [
  {
    _id: 'festival-1',
    title: 'Shivaji Jayanti Celebrations',
    slug: 'shivaji-jayanti-celebrations',
    bannerUrl: '/assets/image.png',
    history: 'A flagship cultural celebration honoring disciplined service and heritage.',
    importance: 'Community procession, youth leadership, cultural showcase, and social welfare outreach.',
    startDate: '2026-02-19T08:00:00.000Z',
    endDate: '2026-02-20T18:00:00.000Z',
    targetDonation: 250000,
    collectedDonation: 180000,
    schedule: [],
    liveUpdates: [],
    sponsors: [],
    videos: []
  },
  {
    _id: 'festival-2',
    title: 'Plantation & Health Drive',
    slug: 'plantation-health-drive',
    bannerUrl: '/assets/image.png',
    history: 'A service-led environmental and medical outreach campaign.',
    importance: 'Tree plantation, medical camps, awareness sessions, and youth participation.',
    startDate: '2026-04-05T09:00:00.000Z',
    endDate: '2026-04-06T17:00:00.000Z',
    targetDonation: 120000,
    collectedDonation: 92000,
    schedule: [],
    liveUpdates: [],
    sponsors: [],
    videos: []
  }
];

const fallbackNews = [
  {
    _id: 'news-1',
    title: 'Volunteer intake now open for the next community festival',
    content: 'The Kesari Brigade team is accepting volunteer registrations for event support, coordination, logistics, and hospitality.',
    category: 'Announcement',
    isPinned: true,
    imageUrl: '/assets/image.png',
    authorId: { name: 'Committee', role: 'Committee' },
    createdAt: '2026-07-01T08:00:00.000Z'
  },
  {
    _id: 'news-2',
    title: 'Health and welfare fund update published',
    content: 'A public donation summary is now available on the home page and donation portal for transparent community updates.',
    category: 'Press Release',
    isPinned: false,
    imageUrl: '',
    authorId: { name: 'Finance Admin', role: 'Finance Admin' },
    createdAt: '2026-07-10T10:00:00.000Z'
  }
];

const fallbackDonations = [
  {
    _id: 'donation-1',
    donorName: 'Community Patron',
    amount: 5000,
    paymentMode: 'UPI',
    transactionId: 'UPI-001',
    receiptNumber: 'REC-20260723-0001',
    status: 'Approved',
    festivalId: null,
    phone: '9999999999',
    remarks: 'Proud to support the brigade mission.',
    consentPublish: true,
    date: '2026-07-23T08:00:00.000Z'
  },
  {
    _id: 'donation-2',
    donorName: 'Service Circle',
    amount: 12000,
    paymentMode: 'Bank Transfer',
    transactionId: 'BANK-002',
    receiptNumber: 'REC-20260723-0002',
    status: 'Approved',
    festivalId: null,
    phone: '8888888888',
    remarks: 'Support for welfare and medical relief.',
    consentPublish: true,
    date: '2026-07-23T09:00:00.000Z'
  }
];

const fallbackFeedback = [
  {
    _id: 'feedback-1',
    name: 'Rajesh Kumar',
    type: 'Suggestion',
    rating: 5,
    content: 'Kesari Brigade has organized Shivaji Jayanti with sheer elegance. Highly disciplined and structured youth team.',
    isAnonymous: false,
    status: 'Approved',
    createdAt: '2026-07-14T06:00:00.000Z'
  }
];

const fallbackGalleryItems = [
  {
    _id: 'gallery-1',
    title: 'Ganesh Procession',
    description: 'A vibrant ceremonial procession through the town center.',
    type: 'Image',
    url: 'https://images.unsplash.com/photo-1567591974573-ef20a3989578?w=500',
    thumbnailUrl: 'https://images.unsplash.com/photo-1567591974573-ef20a3989578?w=500',
    category: 'Festival',
    status: 'Published',
    views: 24,
    likes: [],
    festivalId: null,
    eventId: null,
    albumId: null,
    uploadedBy: { name: 'Committee' },
    createdAt: '2026-07-01T08:00:00.000Z'
  },
  {
    _id: 'gallery-2',
    title: 'Blood Camp 2026',
    description: 'Medical outreach by volunteers and local healthcare teams.',
    type: 'Image',
    url: 'https://images.unsplash.com/photo-1615461066841-6116e61058f4?w=500',
    thumbnailUrl: 'https://images.unsplash.com/photo-1615461066841-6116e61058f4?w=500',
    category: 'Social',
    status: 'Published',
    views: 19,
    likes: [],
    festivalId: null,
    eventId: null,
    albumId: null,
    uploadedBy: { name: 'Committee' },
    createdAt: '2026-07-03T08:00:00.000Z'
  }
];

const fallbackAlbums = [
  {
    _id: 'album-1',
    title: 'Festival Photo Album',
    description: 'Highlights from community celebrations and events.',
    coverImage: 'https://images.unsplash.com/photo-1567591974573-ef20a3989578?w=500',
    category: 'Festival',
    itemCount: 2,
    festivalId: null,
    eventId: null,
    tags: ['festival', 'celebration'],
    isFeatured: true,
    createdBy: { name: 'Committee' },
    createdAt: '2026-07-01T08:00:00.000Z'
  }
];

const fallbackUsers = [
  {
    _id: 'seed-admin-1',
    id: 'seed-admin-1',
    name: 'Admin Demo',
    password: '123456',
    photo: '',
    dob: '1990-01-01',
    gender: 'Male',
    phone: '9999999999',
    email: '',
    address: 'Demo Office',
    occupation: 'Administrator',
    bloodGroup: 'O+',
    emergencyContact: '',
    aadhaar: '',
    interests: [],
    skills: [],
    role: 'Super Admin',
    status: 'Approved',
    memberId: 'KBMVP-000001',
    qrCodeUrl: '',
    createdAt: new Date().toISOString(),
  }
];
const fallbackVolunteers = [];

const isMockMode = () => mongoose.connection.readyState !== 1;

// isMongoConnected returns TRUE when connected to MongoDB (readyState === 1)
// This is what all controllers use to decide: if (!isMongoConnected()) → use mock
const isMongoConnected = () => mongoose.connection.readyState === 1;

const getNextMemberId = () => {
  const memberCount = fallbackUsers.length + 1;
  return `KBMVP-${String(memberCount).padStart(6, '0')}`;
};

const registerMockUser = (payload) => {
  const nextId = `${Date.now()}-${fallbackUsers.length + 1}`;
  const newUser = {
    _id: nextId,
    id: nextId,
    name: payload.name,
    password: payload.password,
    photo: payload.photo || '',
    dob: payload.dob,
    gender: payload.gender,
    phone: payload.phone,
    email: payload.email || '',
    address: payload.address || '',
    occupation: payload.occupation || '',
    bloodGroup: payload.bloodGroup || 'Unknown',
    emergencyContact: payload.emergencyContact || '',
    aadhaar: payload.aadhaar || '',
    interests: Array.isArray(payload.interests) ? payload.interests : [],
    skills: Array.isArray(payload.skills) ? payload.skills : [],
    role: fallbackUsers.length === 0 ? 'Super Admin' : 'Member',
    status: fallbackUsers.length === 0 ? 'Approved' : 'Pending',
    memberId: fallbackUsers.length === 0 ? getNextMemberId() : undefined,
    qrCodeUrl: '',
    createdAt: new Date().toISOString()
  };

  fallbackUsers.push(newUser);
  return newUser;
};

const authenticateMockUser = (phone, password) => {
  const user = fallbackUsers.find((entry) => entry.phone === phone);
  if (!user || user.password !== password) return null;
  if (user.status !== 'Approved') return { blocked: true, user };
  return user;
};

const getMockProfile = (userId) => fallbackUsers.find((entry) => entry._id === userId || entry.id === userId);

const updateMockProfile = (userId, payload) => {
  const user = getMockProfile(userId);
  if (!user) return null;
  Object.assign(user, payload);
  return user;
};

const getMockPublicDonations = () => ({
  total: fallbackDonations.reduce((sum, donation) => sum + donation.amount, 0),
  data: fallbackDonations.filter((donation) => donation.status === 'Approved' && donation.consentPublish)
});

const createMockDonation = (payload) => {
  if (payload.paymentMode === 'Cash') {
    throw new Error('Cash donations must be logged by an authorized collector');
  }

  const entry = {
    _id: `donation-${Date.now()}`,
    donorName: payload.donorName,
    amount: Number(payload.amount),
    paymentMode: payload.paymentMode,
    transactionId: payload.transactionId || '',
    status: 'Pending',
    festivalId: payload.festivalId || null,
    phone: payload.phone || '',
    consentPublish: payload.consentPublish !== undefined ? payload.consentPublish : true,
    remarks: payload.remarks || '',
    date: new Date().toISOString()
  };

  fallbackDonations.unshift(entry);
  return entry;
};

const createMockChanda = (payload) => {
  const receiptNumber = `REC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(fallbackDonations.length + 1).padStart(4, '0')}`;
  const entry = {
    _id: `chanda-${Date.now()}`,
    donorName: payload.donorName,
    amount: Number(payload.amount),
    paymentMode: 'Cash',
    status: 'Approved',
    receiptNumber,
    festivalId: payload.festivalId || null,
    village: payload.village || '',
    street: payload.street || '',
    phone: payload.phone || '',
    remarks: payload.remarks || '',
    consentPublish: true,
    date: new Date().toISOString()
  };

  fallbackDonations.unshift(entry);
  return entry;
};

const getMockFeedback = () => fallbackFeedback.filter((entry) => entry.status === 'Approved');

const submitMockFeedback = (payload) => {
  const entry = {
    _id: `feedback-${Date.now()}`,
    name: payload.isAnonymous ? 'Anonymous' : (payload.name || 'Anonymous'),
    type: payload.type,
    rating: Number(payload.rating || 5),
    content: payload.content,
    isAnonymous: !!payload.isAnonymous,
    status: 'Pending',
    createdAt: new Date().toISOString()
  };

  fallbackFeedback.unshift(entry);
  return entry;
};

const getMockGalleryItems = () => fallbackGalleryItems;
const getMockAlbums = () => fallbackAlbums;
const getMockFestivalBySlug = (slug) => fallbackFestivals.find((festival) => festival.slug === slug);
const getMockVolunteerRegistrations = (userId) => {
  return fallbackVolunteers
    .filter((entry) => entry.userId === userId)
    .map(entry => {
      const festival = fallbackFestivals.find(f => f._id === entry.festivalId || f.slug === entry.festivalId);
      return {
        ...entry,
        festivalId: festival || { title: 'General Event', startDate: new Date().toISOString() }
      };
    });
};
const createMockVolunteer = (payload) => {
  const entry = {
    _id: `volunteer-${Date.now()}`,
    userId: payload.userId,
    festivalId: payload.festivalId,
    category: payload.category,
    status: 'Pending',
    assignedWork: '',
    reportingTime: '',
    certificateIssued: false,
    attendance: []
  };
  fallbackVolunteers.push(entry);
  return entry;
};

module.exports = {
  fallbackFestivals,
  fallbackNews,
  fallbackDonations,
  fallbackFeedback,
  fallbackGalleryItems,
  fallbackAlbums,
  fallbackUsers,
  fallbackVolunteers,
  isMongoConnected,   // true when MongoDB IS connected
  isMockMode,         // true when MongoDB is NOT connected (alias for convenience)
  getNextMemberId,
  registerMockUser,
  authenticateMockUser,
  getMockProfile,
  updateMockProfile,
  getMockPublicDonations,
  createMockDonation,
  createMockChanda,
  getMockFeedback,
  submitMockFeedback,
  getMockGalleryItems,
  getMockAlbums,
  getMockFestivalBySlug,
  getMockVolunteerRegistrations,
  createMockVolunteer
};
