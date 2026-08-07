const { AppSettings } = require('../models/Settings');
const Committee = require('../models/Committee');
const Sponsor = require('../models/Sponsor');
const AuditLog = require('../models/AuditLog');
const { isMongoConnected } = require('../utils/mockStore');

/* ── Audit log helper ── */
const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await AuditLog.create({ userId, action, details, ipAddress });
  } catch (_) { /* silent */ }
};

/* ── In-memory fallbacks (used when MongoDB is offline) ── */
const DEFAULT_SETTINGS = {
  siteTitle: 'Kesari Brigade',
  tagline: 'Service • Culture • Unity',
  logoUrl: '/assets/image.png',
  heroBannerUrl: '/assets/hero-banner.jpg',
  heroTitle: 'Kesari Brigade',
  heroSubtitle: 'Official Community Portal',
  aboutTitle: 'About Kesari Brigade',
  aboutPara1: 'Kesari Brigade is a dedicated socio-cultural youth organization. Grounded in traditional values and inspired by service, we aim to channelize the energy of youth towards nation-building, cultural conservation, and active community welfare.',
  aboutPara2: 'From organising grand traditional festivals to arranging immediate emergency relief like blood donation camps, environmental campaigns, and educational assistance, Kesari Brigade works relentlessly for the upliftment of all segments of society.',
  contactPhone: '8105496075',
  contactEmail: 'kesaribrigademvp@gmail.com',
  whatsappNumber: 'https://chat.whatsapp.com/KdM86ibWPZz9h12lWoX8aE?s=cl&p=a&ilr=1',
  address: 'Mudalavittalapura, Holehonnuru Ward No 06, Karnataka, India',
  mapEmbedUrl: 'https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d15513.186449680354!2d75.7130725!3d13.985974!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bbbad9cc5f84cb9%3A0x4231f651ca15cb0b!2sRanganathaSwamy%20Temple%2C%20Holehonnuru%2C%20Karnataka!5e0!3m2!1sen!2sin!4v0000000000000',
  socialLinks: {
    facebook: 'https://www.facebook.com/kesari_brigade_mvp',
    instagram: 'https://www.instagram.com/kesari_brigade_mvp',
    youtube: 'https://www.youtube.com/@kesari_brigade_mvp',
    twitter: 'https://twitter.com/kesari_brigade_mvp',
    telegram: 'https://t.me/kesari_brigade_mvp'
  },
  upiId: 'sagarjadhav91003@oksbi',
  upiQrImageUrl: '/uploads/image.png',
  bankName: '',
  bankAccountName: '',
  bankAccountNumber: '',
  bankIfsc: '',
  annualDonationTarget: 500000,
  donationCategories: ['General Welfare', 'Festival Fund', 'Medical Relief', 'Education'],
  suggestedAmounts: [100, 251, 500, 1001, 2100, 5000]
};

// In-memory committee and sponsors for mock mode
const mockCommittee = [
  { _id: 'cm-1', name: 'Committee President', role: 'President', photo: '', phone: '', email: '', bio: 'Organizational leadership and community relations.', order: 1, isActive: true, createdAt: new Date().toISOString() },
  { _id: 'cm-2', name: 'Secretary', role: 'General Secretary', photo: '', phone: '', email: '', bio: 'Administrative coordination and documentation.', order: 2, isActive: true, createdAt: new Date().toISOString() },
  { _id: 'cm-3', name: 'Finance Head', role: 'Treasurer', photo: '', phone: '', email: '', bio: 'Donation tracking, budgeting and financial reporting.', order: 3, isActive: true, createdAt: new Date().toISOString() }
];
const mockSponsors = [];

/* ══════════════════════════════════════════════════════
   PUBLIC SETTINGS — GET /api/settings/public  (no auth)
══════════════════════════════════════════════════════ */
exports.getPublicSettings = async (req, res) => {
  // Always return defaults immediately if MongoDB is offline — never hang
  if (!isMongoConnected()) {
    const safe = { ...DEFAULT_SETTINGS };
    delete safe.bankAccountNumber;
    return res.json({ success: true, data: safe });
  }
  try {
    const record   = await AppSettings.findOne({ key: 'site_settings' });
    const settings = record ? record.value : DEFAULT_SETTINGS;
    const safe     = { ...settings };
    delete safe.bankAccountNumber;
    res.json({ success: true, data: safe });
  } catch {
    const safe = { ...DEFAULT_SETTINGS };
    delete safe.bankAccountNumber;
    res.json({ success: true, data: safe });
  }
};

/* ══════════════════════════════════════════════════════
   APP SETTINGS (Admin)
   GET /api/settings/app  |  PUT /api/settings/app
══════════════════════════════════════════════════════ */
exports.getAppSettings = async (req, res) => {
  if (!isMongoConnected()) {
    return res.json({ success: true, data: DEFAULT_SETTINGS });
  }
  try {
    const record = await AppSettings.findOne({ key: 'site_settings' });
    res.json({ success: true, data: record ? record.value : DEFAULT_SETTINGS });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateAppSettings = async (req, res) => {
  if (!isMongoConnected()) {
    // In mock mode merge into DEFAULT_SETTINGS in-memory
    Object.assign(DEFAULT_SETTINGS, req.body);
    if (req.body.socialLinks) {
      DEFAULT_SETTINGS.socialLinks = { ...DEFAULT_SETTINGS.socialLinks, ...req.body.socialLinks };
    }
    return res.json({ success: true, message: 'Settings saved (mock mode)', data: DEFAULT_SETTINGS });
  }
  try {
    const existing    = await AppSettings.findOne({ key: 'site_settings' });
    const currentValue = existing ? existing.value : DEFAULT_SETTINGS;
    const merged = {
      ...DEFAULT_SETTINGS,
      ...currentValue,
      ...req.body,
      socialLinks: {
        ...(currentValue.socialLinks || {}),
        ...(req.body.socialLinks || {})
      }
    };
    await AppSettings.findOneAndUpdate(
      { key: 'site_settings' },
      { key: 'site_settings', value: merged, category: 'general', description: 'Main CMS settings', isPublic: true, updatedBy: req.user._id, updatedAt: new Date() },
      { upsert: true, new: true }
    );
    await logAction(req.user._id, 'Update App Settings', 'Admin updated CMS settings', req);
    res.json({ success: true, message: 'Settings saved successfully', data: merged });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ══════════════════════════════════════════════════════
   COMMITTEE
   GET /api/settings/committee           (public)
   GET /api/settings/committee/all       (admin)
   POST/PUT/DELETE /api/settings/committee/:id
══════════════════════════════════════════════════════ */
exports.getCommittee = async (req, res) => {
  if (!isMongoConnected()) {
    return res.json({ success: true, count: mockCommittee.length, data: mockCommittee.filter(m => m.isActive) });
  }
  try {
    const members = await Committee.find({ isActive: true }).sort({ order: 1, createdAt: 1 });
    res.json({ success: true, count: members.length, data: members });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAllCommittee = async (req, res) => {
  if (!isMongoConnected()) {
    return res.json({ success: true, count: mockCommittee.length, data: mockCommittee });
  }
  try {
    const members = await Committee.find().sort({ order: 1, createdAt: 1 });
    res.json({ success: true, count: members.length, data: members });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createCommitteeMember = async (req, res) => {
  const { name, role, photo, phone, email, bio, order } = req.body;
  if (!name || !role) return res.status(400).json({ success: false, message: 'Name and role are required' });

  if (!isMongoConnected()) {
    const member = { _id: `cm-${Date.now()}`, name, role, photo: photo || '', phone: phone || '', email: email || '', bio: bio || '', order: order || 0, isActive: true, createdAt: new Date().toISOString() };
    mockCommittee.push(member);
    return res.status(201).json({ success: true, data: member });
  }
  try {
    const member = await Committee.create({ name, role, photo, phone, email, bio, order: order || 0 });
    await logAction(req.user._id, 'Add Committee Member', `Added ${name} as ${role}`, req);
    res.status(201).json({ success: true, data: member });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateCommitteeMember = async (req, res) => {
  if (!isMongoConnected()) {
    const m = mockCommittee.find(x => x._id === req.params.id);
    if (!m) return res.status(404).json({ success: false, message: 'Member not found' });
    Object.assign(m, req.body);
    return res.json({ success: true, data: m });
  }
  try {
    const member = await Committee.findById(req.params.id);
    if (!member) return res.status(404).json({ success: false, message: 'Committee member not found' });
    ['name','role','photo','phone','email','bio','order','isActive'].forEach(f => { if (req.body[f] !== undefined) member[f] = req.body[f]; });
    await member.save();
    await logAction(req.user._id, 'Update Committee Member', `Updated ${member.name}`, req);
    res.json({ success: true, data: member });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteCommitteeMember = async (req, res) => {
  if (!isMongoConnected()) {
    const idx = mockCommittee.findIndex(x => x._id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, message: 'Member not found' });
    mockCommittee.splice(idx, 1);
    return res.json({ success: true, message: 'Member removed' });
  }
  try {
    const member = await Committee.findById(req.params.id);
    if (!member) return res.status(404).json({ success: false, message: 'Committee member not found' });
    const name = member.name;
    await member.deleteOne();
    await logAction(req.user._id, 'Delete Committee Member', `Deleted ${name}`, req);
    res.json({ success: true, message: 'Committee member removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ══════════════════════════════════════════════════════
   SPONSORS
══════════════════════════════════════════════════════ */
exports.getSponsors = async (req, res) => {
  if (!isMongoConnected()) {
    return res.json({ success: true, count: mockSponsors.length, data: mockSponsors.filter(s => s.isActive) });
  }
  try {
    const sponsors = await Sponsor.find({ isActive: true }).sort({ order: 1, tier: 1 });
    res.json({ success: true, count: sponsors.length, data: sponsors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAllSponsors = async (req, res) => {
  if (!isMongoConnected()) {
    return res.json({ success: true, count: mockSponsors.length, data: mockSponsors });
  }
  try {
    const sponsors = await Sponsor.find().sort({ order: 1, createdAt: -1 });
    res.json({ success: true, count: sponsors.length, data: sponsors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createSponsor = async (req, res) => {
  const { name, logo, website, description, tier, order } = req.body;
  if (!name) return res.status(400).json({ success: false, message: 'Sponsor name is required' });

  if (!isMongoConnected()) {
    const sponsor = { _id: `sp-${Date.now()}`, name, logo: logo || '', website: website || '', description: description || '', tier: tier || 'Community', order: order || 0, isActive: true, createdAt: new Date().toISOString() };
    mockSponsors.push(sponsor);
    return res.status(201).json({ success: true, data: sponsor });
  }
  try {
    const sponsor = await Sponsor.create({ name, logo, website, description, tier, order: order || 0 });
    await logAction(req.user._id, 'Add Sponsor', `Added sponsor: ${name}`, req);
    res.status(201).json({ success: true, data: sponsor });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateSponsor = async (req, res) => {
  if (!isMongoConnected()) {
    const s = mockSponsors.find(x => x._id === req.params.id);
    if (!s) return res.status(404).json({ success: false, message: 'Sponsor not found' });
    Object.assign(s, req.body);
    return res.json({ success: true, data: s });
  }
  try {
    const sponsor = await Sponsor.findById(req.params.id);
    if (!sponsor) return res.status(404).json({ success: false, message: 'Sponsor not found' });
    ['name','logo','website','description','tier','order','isActive'].forEach(f => { if (req.body[f] !== undefined) sponsor[f] = req.body[f]; });
    await sponsor.save();
    await logAction(req.user._id, 'Update Sponsor', `Updated sponsor: ${sponsor.name}`, req);
    res.json({ success: true, data: sponsor });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteSponsor = async (req, res) => {
  if (!isMongoConnected()) {
    const idx = mockSponsors.findIndex(x => x._id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, message: 'Sponsor not found' });
    mockSponsors.splice(idx, 1);
    return res.json({ success: true, message: 'Sponsor removed' });
  }
  try {
    const sponsor = await Sponsor.findById(req.params.id);
    if (!sponsor) return res.status(404).json({ success: false, message: 'Sponsor not found' });
    const name = sponsor.name;
    await sponsor.deleteOne();
    await logAction(req.user._id, 'Delete Sponsor', `Deleted sponsor: ${name}`, req);
    res.json({ success: true, message: 'Sponsor removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
