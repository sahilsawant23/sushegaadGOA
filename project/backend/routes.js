const fs = require('fs');
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const mysql = require('mysql2/promise');
const path = require('path');
const Razorpay = require('razorpay');
const axios = require('axios');
const rateLimit = require('express-rate-limit');
const router = express.Router();

const pool = require('./db');
const emailService = require('./emailService');
const {
  ensureCommunitySchema,
  logAdminAudit,
  createCommunityRouter,
  SEEDED_MARKETPLACE_PRODUCTS
} = require('./communityRoutes');

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

const jwtSecret = process.env.JWT_SECRET || 's3cr3tK3y!@';
if (!process.env.JWT_SECRET) {
  console.warn('[Security Warning] JWT_SECRET not set in environment; set a strong secret before production deployment.');
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please try again in 15 minutes.' }
});

const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests submitted. Please wait a few minutes before trying again.' }
});

// Fallback Store Implementation
const fallbackFile = path.join(__dirname, 'fallback_data.json');

let bookingsMemoryStore = [];
let rentalsMemoryStore = [];
let usersMemoryStore = [];

// Load Fallback Data
try {
  if (fs.existsSync(fallbackFile)) {
    const data = JSON.parse(fs.readFileSync(fallbackFile, 'utf8'));
    if (data.usersMemoryStore) usersMemoryStore = data.usersMemoryStore;
    if (data.bookingsMemoryStore) bookingsMemoryStore = data.bookingsMemoryStore;
    if (data.rentalsMemoryStore) rentalsMemoryStore = data.rentalsMemoryStore;
    console.log('[Fallback] Loaded fallback data from fallback_data.json');
  }
} catch (e) {
  console.error('[Fallback] Failed to load fallback data:', e.message);
}

// Function to save fallback data
function saveFallbackData() {
  try {
    const data = {
      usersMemoryStore,
      bookingsMemoryStore,
      rentalsMemoryStore
    };
    fs.writeFileSync(fallbackFile, JSON.stringify(data, null, 2), 'utf8');
  } catch (e) {
    console.error('[Fallback] Failed to save fallback data:', e.message);
  }
}

// Expose globally or at least in module scope so it's accessible
global.saveFallbackData = saveFallbackData;

// Seed initial demo accounts by email if missing (never overwrite existing/registered users)
const defaultSeedUsers = [
  {
    id: 1001,
    full_name: 'System Administrator',
    email: 'admin@sushegaadgoa.com',
    password_hash: 'HASH_PLACEHOLDER',
    role: 'admin',
    phone: '+91 9876543210',
    location: 'Panaji, Goa',
    bio: 'Sushegaad GOA Platform Administrator',
    has_premium_access: 1,
    created_at: new Date().toISOString()
  },
  {
    id: 1002,
    full_name: 'Goa Traveler',
    email: 'demo@goa.com',
    password_hash: 'HASH_PLACEHOLDER',
    role: 'user',
    phone: '+91 9822001122',
    location: 'Baga, North Goa',
    bio: 'Lover of beaches, shacks, and Goan heritage',
    has_premium_access: 0,
    created_at: new Date().toISOString()
  },
  {
    id: 1003,
    full_name: 'Verified Local Guide',
    email: 'guide@goa.com',
    password_hash: 'HASH_PLACEHOLDER',
    role: 'guide',
    phone: '+91 9890112233',
    location: 'Fontainhas, Panaji',
    bio: 'Certified heritage walk and eco-tour guide',
    has_premium_access: 1,
    created_at: new Date().toISOString()
  },
  {
    id: 1004,
    full_name: 'Goa Beach Shack Partner',
    email: 'vendor@shackgoa.com',
    password_hash: 'HASH_PLACEHOLDER',
    role: 'vendor',
    phone: '+91 9823445566',
    location: 'Anjuna Beach, North Goa',
    bio: 'Beach Shack & Dining Partner on Sushegaad GOA',
    has_premium_access: 1,
    created_at: new Date().toISOString()
  },
  {
    id: 1005,
    full_name: 'Goa Fleet Rental Partner',
    email: 'rental@goa.com',
    password_hash: 'HASH_PLACEHOLDER',
    role: 'rental',
    phone: '+91 9823778899',
    location: 'Calangute & Panaji Hub, Goa',
    bio: 'Self-Drive Car & Scooter Rental Fleet Partner',
    has_premium_access: 1,
    created_at: new Date().toISOString()
  }
];

for (const seedUser of defaultSeedUsers) {
  if (!usersMemoryStore.some(u => (u.email || '').toLowerCase() === seedUser.email)) {
    usersMemoryStore.push(seedUser);
  }
}

(async () => {
  try {
    const adminHash = await bcrypt.hash('admin123', 10);
    const demoHash = await bcrypt.hash('password123', 10);
    for (const u of usersMemoryStore) {
      if (u.password_hash === 'HASH_PLACEHOLDER') {
        u.password_hash = u.email === 'admin@sushegaadgoa.com' ? adminHash : demoHash;
      }
    }

    // Ensure seeded role accounts exist in MySQL/TiDB so tokens & dashboards stay consistent
    const conn = await pool.getConnection();
    try {
      await conn.execute(
        "ALTER TABLE vendor_listings MODIFY COLUMN status ENUM('Pending Review','Active','Rejected','Seasonal Pause') DEFAULT 'Pending Review'"
      ).catch(() => { });
      await conn.execute(
        `CREATE TABLE IF NOT EXISTS rental_vehicles (
          id VARCHAR(100) PRIMARY KEY,
          vendor_user_id INT NULL,
          name VARCHAR(255) NOT NULL,
          category VARCHAR(50) NOT NULL,
          category_label VARCHAR(100) NOT NULL,
          badge VARCHAR(100) NULL,
          image VARCHAR(500) NULL,
          daily_price DECIMAL(10,2) NOT NULL,
          hourly_price DECIMAL(10,2) NULL,
          engine_cc VARCHAR(100) NULL,
          transmission VARCHAR(50) DEFAULT 'Manual',
          mileage VARCHAR(100) NULL,
          deposit DECIMAL(10,2) DEFAULT 1000.00,
          seating_capacity INT DEFAULT 2,
          fuel_type VARCHAR(50) DEFAULT 'Petrol',
          hub VARCHAR(150) DEFAULT 'Calangute Beach Central',
          status ENUM('Available','Rented Out','Maintenance') DEFAULT 'Available',
          rating DECIMAL(3,2) DEFAULT 4.80,
          review_count INT DEFAULT 0,
          features_json TEXT NULL,
          popular_for VARCHAR(255) NULL,
          description TEXT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`
      ).catch(() => { });
      await ensurePaymentTransactionsTable(conn).catch(() => { });
      await ensureCommunitySchema(conn).catch((e) => console.warn('[Community Schema Notice]:', e.message));

      for (const seed of defaultSeedUsers) {
        const hashToUse = seed.email === 'admin@sushegaadgoa.com' ? adminHash : demoHash;
        await conn.execute(
          'INSERT IGNORE INTO users (full_name, email, password_hash, role, phone, location, bio, has_premium_access, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())',
          [seed.full_name, seed.email, hashToUse, seed.role, seed.phone, seed.location, seed.bio, seed.has_premium_access]
        );
        const [rows] = await conn.execute('SELECT id, role FROM users WHERE LOWER(TRIM(email)) = ?', [seed.email]);
        if (rows.length > 0) {
          const memMatch = usersMemoryStore.find(m => (m.email || '').toLowerCase() === seed.email);
          if (memMatch) memMatch.id = rows[0].id;
          if (seed.role === 'guide') {
            const [gRows] = await conn.execute('SELECT id FROM guides WHERE user_id = ? OR LOWER(TRIM(email)) = ?', [rows[0].id, seed.email]);
            if (gRows.length === 0) {
              await conn.execute(
                'INSERT INTO guides (name, email, phone, contact, specialty, languages, status, user_id, experience_years, whatsapp_number, is_verified, created_at) VALUES (?, ?, ?, ?, ?, ?, "available", ?, 5, ?, 1, NOW())',
                [seed.full_name, seed.email, seed.phone, seed.phone, 'Heritage Walks, Beaches & Eco-Tours', 'English, Hindi, Konkani', rows[0].id, seed.phone]
              );
            }
          }
        }
      }
      saveFallbackData();
    } finally {
      conn.release();
    }
  } catch (err) {
    console.warn('[Seed Sync Notice]:', err.message);
  }
})();


// Helper to get connection from pool (backward compatibility if needed, 
// but better to use pool.execute directly)
async function getConnection() {
  return await pool.getConnection();
}

// System Health & Telemetry Status Endpoint
router.get('/health', async (req, res) => {
  try {
    res.json({
      status: 'healthy',
      service: 'Sushegaad GOA Backend API',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      n8n_automation: (process.env.N8N_WEBHOOK_URL || process.env.N8N_BOOKING_WEBHOOK_URL || process.env.N8N_CONTACT_WEBHOOK_URL) ? 'configured' : 'disabled'
    });
  } catch (err) {
    res.status(500).json({ status: 'unhealthy', error: err.message });
  }
});

// Contact Us Form Submission Endpoint (persisted to TiDB + optional n8n webhook)
router.post('/contact', enquiryLimiter, async (req, res) => {
  const { name, email, phone, subject, message } = req.body;
  if (!name || !email || !message) {
    return res.status(400).json({ message: 'Name, email, and message are required.' });
  }

  let conn = null;
  try {
    conn = await pool.getConnection();
    await conn.execute(
      `INSERT INTO contact_messages (name, email, phone, subject, message, created_at)
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [String(name).trim(), String(email).trim(), phone || '', subject || 'General Inquiry', String(message).trim()]
    );

    const contactWebhookUrl = process.env.N8N_CONTACT_WEBHOOK_URL || process.env.N8N_WEBHOOK_URL;
    if (contactWebhookUrl) {
      axios.post(contactWebhookUrl, {
        event: 'contact_form_submitted',
        data: { name, email, phone, subject, message, timestamp: new Date().toISOString() }
      }).catch(err => console.error('[n8n Webhook Error]:', err.message));
    }

    res.status(201).json({
      success: true,
      message: 'Thank you for reaching out to Sushegaad Goa! We have received your inquiry and will respond within 24 hours.'
    });
  } catch (err) {
    console.error('Contact form submission error:', err);
    res.status(500).json({ message: 'Internal server error processing contact submission.' });
  } finally {
    if (conn) conn.release();
  }
});

// Register user
router.post('/register', authLimiter, async (req, res) => {
  const { email, password, fullName } = req.body;
  if (!email || !password || !fullName) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  const cleanEmail = email.toLowerCase().trim();
  const cleanName = String(fullName).trim();

  try {
    const conn = await pool.getConnection();
    try {
      const [existing] = await conn.execute('SELECT id FROM users WHERE LOWER(TRIM(email)) = ?', [cleanEmail]);
      if (existing.length > 0) {
        return res.status(409).json({ message: 'Email already registered' });
      }
      const passwordHash = await bcrypt.hash(password, 10);
      const [insertRes] = await conn.execute(
        "INSERT INTO users (full_name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'user', NOW())",
        [cleanName, cleanEmail, passwordHash]
      );

      // Keep local fallback store synchronized and persisted to disk
      const existingMemIdx = usersMemoryStore.findIndex(u => (u.email || '').toLowerCase().trim() === cleanEmail);
      const memRecord = {
        id: insertRes?.insertId || Date.now(),
        full_name: cleanName,
        email: cleanEmail,
        password_hash: passwordHash,
        role: 'user',
        phone: '',
        location: 'Goa, India',
        bio: '',
        has_premium_access: 0,
        created_at: new Date().toISOString()
      };
      if (existingMemIdx >= 0) usersMemoryStore[existingMemIdx] = memRecord;
      else usersMemoryStore.push(memRecord);
      saveFallbackData();

      return res.status(201).json({ message: 'User registered successfully' });
    } finally {
      conn.release();
    }
  } catch (error) {
    console.warn('[DB Fallback] Register using persistent fallback store:', error.message);
  }

  // Persistent File/Memory Store Fallback
  const existingMem = usersMemoryStore.find(u => (u.email || '').toLowerCase().trim() === cleanEmail);
  if (existingMem) {
    return res.status(409).json({ message: 'Email already registered' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const newMemUser = {
    id: Date.now(),
    full_name: cleanName,
    email: cleanEmail,
    password_hash: passwordHash,
    role: 'user',
    phone: '',
    location: 'Goa, India',
    bio: '',
    has_premium_access: 0,
    created_at: new Date().toISOString()
  };
  usersMemoryStore.push(newMemUser);
  saveFallbackData();
  return res.status(201).json({ message: 'User registered successfully' });
});

// Login user
router.post('/login', authLimiter, async (req, res) => {
  const { email, password, expectedRole } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Missing email or password' });
  }

  const cleanEmail = email.toLowerCase().trim();
  let user = null;
  let foundInDb = false;

  try {
    const conn = await pool.getConnection();
    try {
      const [rows] = await conn.execute('SELECT * FROM users WHERE LOWER(TRIM(email)) = ?', [cleanEmail]);
      if (rows.length > 0) {
        user = rows[0];
        foundInDb = true;
      }
    } finally {
      conn.release();
    }
  } catch (error) {
    console.warn('[DB Fallback] Login using memory store:', error.message);
  }

  if (!user) {
    user = usersMemoryStore.find(u => (u.email || '').toLowerCase().trim() === cleanEmail);
  }

  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  let match = false;
  if (user.password_hash && typeof user.password_hash === 'string') {
    match = await bcrypt.compare(password, user.password_hash);
  }

  if (!match) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const actualRole = user.role || 'user';
  if (expectedRole && actualRole !== expectedRole) {
    if (actualRole === 'admin') {
      return res.status(403).json({
        message: 'Administrator accounts must sign in using the dedicated Administrator Sign-In portal.'
      });
    }
    const roleLabelMap = {
      user: 'Tourist',
      vendor: 'Local Business Partner',
      guide: 'Local Guide',
      rental: 'Rental Partner'
    };
    return res.status(403).json({
      message: `This account is registered as "${roleLabelMap[actualRole] || actualRole}". Please select the matching account type tab to sign in.`
    });
  }

  // If user registered offline/fallback earlier and DB is now online, sync them into DB permanently
  if (!foundInDb) {
    try {
      const conn = await pool.getConnection();
      try {
        const [ins] = await conn.execute(
          'INSERT IGNORE INTO users (full_name, email, password_hash, role, phone, location, bio, has_premium_access, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())',
          [user.full_name || 'Traveler', cleanEmail, user.password_hash, user.role || 'user', user.phone || null, user.location || 'Goa, India', user.bio || null, user.has_premium_access ? 1 : 0]
        );
        if (ins?.insertId) user.id = ins.insertId;
      } finally {
        conn.release();
      }
    } catch { }
  }

  const token = jwt.sign(
    { userId: user.id, email: user.email, role: user.role || 'user' },
    jwtSecret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
  );
  return res.json({ token, role: user.role || 'user' });
});

// Middleware to verify JWT token
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ message: 'Missing authorization header' });
  const token = authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Missing token' });
  jwt.verify(token, jwtSecret, (err, user) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });
    req.user = user;
    next();
  });
}

// Admin Login
router.post('/admin/login', authLimiter, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Missing email or password' });
  }

  const cleanEmail = email.toLowerCase().trim();
  let user = null;

  try {
    const conn = await pool.getConnection();
    let rows;
    try {
      [rows] = await conn.execute('SELECT * FROM users WHERE LOWER(TRIM(email)) = ?', [cleanEmail]);
    } finally {
      conn.release();
    }
    if (rows.length > 0) {
      user = rows[0];
    }
  } catch (error) {
    console.warn('[DB Fallback] Admin Login using memory store:', error.message);
  }

  if (!user) {
    user = usersMemoryStore.find(u => u.email.toLowerCase() === cleanEmail);
  }

  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  let match = false;
  if (user.password_hash && typeof user.password_hash === 'string') {
    match = await bcrypt.compare(password, user.password_hash);
  }

  if (!match) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  if (user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied: Admin privileges required.' });
  }

  const token = jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    jwtSecret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
  );
  return res.json({ token, role: user.role });
});

function verifyAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ message: 'Admin access required' });
  }
}

const multer = require('multer');

// --- PASSWORD RESET ROUTES ---

// Forgot Password
router.post('/forgot-password', authLimiter, async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: 'Email is required' });
  }

  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute('SELECT * FROM users WHERE email = ?', [email]);

    if (rows.length === 0) {
      conn.release();
      // Use 200 OK even if email not found to prevent enumeration
      // But for debugging/dev, we might want to know. 
      // User requested functionality: "user will enter the email where he will get the password change link".
      // I'll return OK but not send email.
      return res.json({ message: 'If that email exists, a reset link has been sent.' });
    }

    const user = rows[0];
    // Generate token
    const token = crypto.randomBytes(32).toString('hex');
    const expiry = new Date(Date.now() + 3600000); // 1 hour from now

    await conn.execute(
      'UPDATE users SET reset_token = ?, reset_token_expiry = ? WHERE id = ?',
      [token, expiry, user.id]
    );
    conn.release();

    // Send Email
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetLink = `${frontendUrl}/reset-password/${token}`;
    await emailService.sendPasswordResetEmail(email, resetLink);

    res.json({ message: 'If that email exists, a reset link has been sent.' });

  } catch (error) {
    console.error('Forgot Password error:', error);
    return res.status(500).json({ message: 'Unable to process password reset request right now.' });
  }
});

// Reset Password
router.post('/reset-password', authLimiter, async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword) {
    return res.status(400).json({ message: 'Token and new password are required' });
  }

  try {
    const conn = await pool.getConnection();

    // Find user by token and check expiry
    const [rows] = await conn.execute(
      'SELECT * FROM users WHERE reset_token = ? AND reset_token_expiry > NOW()',
      [token]
    );

    if (rows.length === 0) {
      conn.release();
      return res.status(400).json({ message: 'Invalid or expired token' });
    }

    const user = rows[0];
    const passwordHash = await bcrypt.hash(newPassword, 10);

    // Update password and clear token
    await conn.execute(
      'UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expiry = NULL WHERE id = ?',
      [passwordHash, user.id]
    );
    conn.release();

    res.json({ message: 'Password reset successfully' });

  } catch (error) {
    console.error('Reset Password error:', error);
    return res.status(500).json({ message: 'Failed to reset password' });
  }
});

const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf'
]);

// Configure Multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/'); // Make sure this folder exists
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const safeExt = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
    cb(null, 'upload-' + uniqueSuffix + safeExt);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    if (ALLOWED_UPLOAD_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, WebP, GIF images and PDF documents are allowed'));
    }
  }
});

// Upload Profile Picture
router.post('/profile/avatar', authenticateToken, (req, res, next) => {
  upload.single('avatar')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        return res.status(400).json({ message: `Upload error: ${err.message}` });
      }
      return res.status(400).json({ message: err.message });
    }
    next();
  });
}, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded' });
  }

  const imageUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;

  try {
    const conn = await pool.getConnection();
    await conn.execute(
      'UPDATE users SET profile_picture = ? WHERE id = ?',
      [imageUrl, req.user.userId]
    );
    conn.release();

    res.json({ message: 'Profile picture updated', imageUrl });
  } catch (error) {
    console.error('Upload avatar error:', error);
    return res.status(500).json({ message: 'Failed to save profile picture' });
  }
});

// Get user profile
router.get('/profile', authenticateToken, async (req, res) => {
  const userId = req.user.userId;
  const userEmail = req.user.email;

  try {
    const conn = await pool.getConnection();

    const cleanEmail = (userEmail || '').toLowerCase().trim();
    const [rows] = cleanEmail
      ? await conn.execute('SELECT id, full_name, email, phone, location, bio, role, has_premium_access, created_at, profile_picture FROM users WHERE LOWER(TRIM(email)) = ? LIMIT 1', [cleanEmail])
      : await conn.execute('SELECT id, full_name, email, phone, location, bio, role, has_premium_access, created_at, profile_picture FROM users WHERE id = ? LIMIT 1', [userId]);
    conn.release();
    if (rows.length > 0) {
      return res.json(rows[0]);
    }
  } catch (error) {
    console.warn('[DB Fallback] Profile GET using memory store:', error.message);
  }

  const memUser = usersMemoryStore.find(
    u => String(u.id) === String(userId) || u.email.toLowerCase() === (userEmail || '').toLowerCase()
  );
  if (memUser) {
    return res.json({
      id: memUser.id,
      full_name: memUser.full_name,
      email: memUser.email,
      phone: memUser.phone || '',
      location: memUser.location || 'Goa, India',
      bio: memUser.bio || '',
      role: memUser.role || 'user',
      has_premium_access: memUser.has_premium_access || false,
      created_at: memUser.created_at,
      profile_picture: memUser.profile_picture || null
    });
  }

  return res.status(404).json({ message: 'User profile not found' });
});

// Update user profile
router.put('/profile', authenticateToken, async (req, res) => {
  const { name, email, phone, location, bio } = req.body;
  if (!name || !email) {
    return res.status(400).json({ message: 'Name and Email are required' });
  }

  try {
    const conn = await pool.getConnection();
    try {
      // Check email uniqueness if changed
      const [existing] = await conn.execute(
        'SELECT id FROM users WHERE email = ? AND id != ?',
        [email, req.user.userId]
      );
      if (existing.length > 0) {
        return res.status(409).json({ message: 'Email already in use' });
      }

      // Update
      await conn.execute(
        'UPDATE users SET full_name = ?, email = ?, phone = ?, location = ?, bio = ? WHERE id = ?',
        [name, email, phone || null, location || null, bio || null, req.user.userId]
      );

      // Return updated info
      res.json({
        message: 'Profile updated successfully',
        user: { name, email, phone, location, bio }
      });

    } finally {
      conn.release();
    }
  } catch (error) {
    console.error('Update Profile error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

const fallbackDestinationsList = [
  {
    id: 'baga-beach',
    name: 'Baga Beach',
    region: 'North Goa',
    category: 'Beach',
    description: 'Baga Beach is one of the most famous and active beaches in North Goa, renowned for its vibrant shacks, nightlife, water sports, and energetic beach vibe.',
    image_url: 'https://images.pexels.com/photos/1450353/pexels-photo-1450353.jpeg',
    gallery_images: JSON.stringify(['https://images.pexels.com/photos/1450353/pexels-photo-1450353.jpeg']),
    details: { highlights: ['Water Sports', 'Tito\'s Lane Nightlife', 'Beach Shacks', 'Dolphin Trips'] }
  },
  {
    id: 'calangute-beach',
    name: 'Calangute Beach',
    region: 'North Goa',
    category: 'Beach',
    description: 'Known as the "Queen of Beaches", Calangute is a sprawling golden sand stretch packed with souvenir markets, parasailing, and traditional food shacks.',
    image_url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800',
    gallery_images: JSON.stringify(['https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800']),
    details: { highlights: ['Parasailing', 'Beach Shopping', 'Seafood Shacks'] }
  },
  {
    id: 'anjuna-beach',
    name: 'Anjuna Beach',
    region: 'North Goa',
    category: 'Beach',
    description: 'Famous for its rocky shoreline, Wednesday flea market, trance parties, and iconic cliffside shacks like Curlies and Shiva Valley.',
    image_url: 'https://images.pexels.com/photos/1007657/pexels-photo-1007657.jpeg',
    gallery_images: JSON.stringify(['https://images.pexels.com/photos/1007657/pexels-photo-1007657.jpeg']),
    details: { highlights: ['Wednesday Flea Market', 'Rocky Shoreline', 'Trance Parties'] }
  },
  {
    id: 'vagator-beach',
    name: 'Vagator Beach',
    region: 'North Goa',
    category: 'Beach',
    description: 'Dramatic red cliffs overlooking soft sand, with Chapora Fort towering above and famous sunset vantage points.',
    image_url: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=800',
    gallery_images: JSON.stringify(['https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=800']),
    details: { highlights: ['Chapora Fort View', 'Red Cliffs', 'Sunset Spots'] }
  },
  {
    id: 'palolem-beach',
    name: 'Palolem Beach',
    region: 'South Goa',
    category: 'Beach',
    description: 'A serene crescent-shaped beach lined with coconut palms, colorful beach huts, kayak rentals, and peaceful swimming waters.',
    image_url: 'https://images.pexels.com/photos/1320684/pexels-photo-1320684.jpeg',
    gallery_images: JSON.stringify(['https://images.pexels.com/photos/1320684/pexels-photo-1320684.jpeg']),
    details: { highlights: ['Crescent Bay', 'Kayaking', 'Silent Noise Disco', 'Dolphin Spotting'] }
  },
  {
    id: 'agonda-beach',
    name: 'Agonda Beach',
    region: 'South Goa',
    category: 'Beach',
    description: 'A wide, peaceful stretch of white sand in South Goa famous as an Olive Ridley turtle nesting site and quiet relaxation spot.',
    image_url: 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=800',
    gallery_images: JSON.stringify(['https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=800']),
    details: { highlights: ['Turtle Sanctuary', 'Quiet Sands', 'Yoga Retreats'] }
  },
  {
    id: 'butterfly-beach',
    name: 'Butterfly Beach',
    region: 'South Goa',
    category: 'Hidden Gem',
    description: 'A secluded semicircular cove accessible only by boat or a forest trek. Home to thousands of butterflies, dolphins, and untouched natural beauty.',
    image_url: 'https://images.unsplash.com/photo-1544249159-8fa9a103c81e?w=800',
    gallery_images: JSON.stringify(['https://images.unsplash.com/photo-1544249159-8fa9a103c81e?w=800']),
    details: { location: 'Near Palolem, South Goa', difficulty: 'Moderate', bestTime: 'Early Morning' }
  },
  {
    id: 'harvalem-waterfalls',
    name: 'Harvalem Waterfalls',
    region: 'North Goa',
    category: 'Hidden Gem',
    description: 'A spectacular 50-meter waterfall cascading down forested hills in Sanquelim, located adjacent to the historic Arvalem Rock Cut Caves.',
    image_url: 'https://images.unsplash.com/photo-1622306236966-28564db4430e?w=800',
    gallery_images: JSON.stringify(['https://images.unsplash.com/photo-1622306236966-28564db4430e?w=800']),
    details: { location: 'Sanquelim, North Goa', difficulty: 'Easy', bestTime: 'Monsoon (June-Sept)' }
  },
  {
    id: 'chorla-ghats',
    name: 'Chorla Ghats',
    region: 'North Goa',
    category: 'Hidden Gem',
    description: 'A breathtaking subtropical forest sanctuary along the Goa-Karnataka border, packed with rare species, misty mountain drives, and waterfalls.',
    image_url: 'https://images.unsplash.com/photo-1626354674063-8a3fc42d765d?w=800',
    gallery_images: JSON.stringify(['https://images.unsplash.com/photo-1626354674063-8a3fc42d765d?w=800']),
    details: { location: 'Goa Border', difficulty: 'Easy', bestTime: 'Winter (Nov-Feb)' }
  },
  {
    id: 'netravali-bubble-lake',
    name: 'Netravali Bubble Lake',
    region: 'South Goa',
    category: 'Hidden Gem',
    description: 'A sacred step-well tank in Netravali known for mysterious continuous bubbles that rise to the surface when sound or clapping occurs nearby.',
    image_url: 'https://images.unsplash.com/photo-1582294154848-8df090c2e42c?w=800',
    gallery_images: JSON.stringify(['https://images.unsplash.com/photo-1582294154848-8df090c2e42c?w=800']),
    details: { location: 'Sanguem, South Goa', difficulty: 'Easy', bestTime: 'Anytime' }
  },
  {
    id: 'cabo-de-rama-fort',
    name: 'Cabo de Rama Fort',
    region: 'South Goa',
    category: 'Hidden Gem',
    description: 'One of the oldest forts in Goa, perched high on a cliff offering 360-degree views of the turquoise Arabian sea and Cabo de Rama beach.',
    image_url: 'https://images.unsplash.com/photo-1598424268600-4743285c5314?w=800',
    gallery_images: JSON.stringify(['https://images.unsplash.com/photo-1598424268600-4743285c5314?w=800']),
    details: { location: 'Canacona, South Goa', difficulty: 'Easy', bestTime: 'Sunset' }
  },
  {
    id: 'galgibaga-beach',
    name: 'Galgibaga Beach',
    region: 'South Goa',
    category: 'Hidden Gem',
    description: 'An untouched, pristine beach in South Goa known as the primary Olive Ridley turtle nesting site, bordered by tall casuarina pine trees.',
    image_url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800',
    gallery_images: JSON.stringify(['https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800']),
    details: { location: 'Canacona, South Goa', difficulty: 'Easy', bestTime: 'December to February' }
  },
  {
    id: 'fontainhas-latin-quarter',
    name: 'Fontainhas Latin Quarter',
    region: 'North Goa',
    category: 'Historical',
    description: 'The UNESCO-recognized heritage Latin Quarter in Panaji, filled with pastel-colored Portuguese houses, wrought-iron balconies, and narrow cobblestone streets.',
    image_url: 'https://images.unsplash.com/photo-1609504373567-acda19c93dc4?w=800',
    gallery_images: JSON.stringify(['https://images.unsplash.com/photo-1609504373567-acda19c93dc4?w=800']),
    details: { highlights: ['Portuguese Architecture', 'Art Galleries', 'Heritage Walk'] }
  },
  {
    id: 'basilica-of-bom-jesus',
    name: 'Basilica of Bom Jesus',
    region: 'North Goa',
    category: 'Historical',
    description: 'A 16th-century UNESCO World Heritage site housing the mortal remains of St. Francis Xavier, considered a masterpiece of Baroque architecture.',
    image_url: 'https://images.pexels.com/photos/139829/pexels-photo-139829.jpeg',
    gallery_images: JSON.stringify(['https://images.pexels.com/photos/139829/pexels-photo-139829.jpeg']),
    details: { location: 'Old Goa', highlights: ['UNESCO Heritage', 'Baroque Architecture', 'Relics of St. Francis Xavier'] }
  },
  {
    id: 'dudhsagar-waterfalls',
    name: 'Dudhsagar Waterfalls',
    region: 'South Goa',
    category: 'Nature',
    description: 'Four-tiered waterfall located on the Mandovi River, cascading 310 meters down steep mountain walls, resembling a sea of milk.',
    image_url: 'https://images.pexels.com/photos/1450360/pexels-photo-1450360.jpeg',
    gallery_images: JSON.stringify(['https://images.pexels.com/photos/1450360/pexels-photo-1450360.jpeg']),
    details: { location: 'Mollem National Park', highlights: ['Jeep Safari', 'Trekking', 'Rail Bridge View'] }
  }
];

// Get all destinations
router.get('/destinations', async (req, res) => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute('SELECT * FROM destinations ORDER BY created_at DESC');
    conn.release();
    if (Array.isArray(rows) && rows.length > 0) {
      return res.json(rows);
    }
    res.json(fallbackDestinationsList);
  } catch (error) {
    console.warn('Destinations DB query failed, serving fallback destinations list:', error.message);
    res.json(fallbackDestinationsList);
  }
});

// Get destination by ID
router.get('/destinations/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute('SELECT * FROM destinations WHERE id = ?', [id]);
    conn.release();
    if (rows && rows.length > 0) {
      return res.json(rows[0]);
    }
    const found = fallbackDestinationsList.find(d => d.id === id || d.name.toLowerCase().replace(/\s+/g, '-') === id.toLowerCase());
    if (found) return res.json(found);
    return res.json(fallbackDestinationsList[0]);
  } catch (error) {
    console.warn('Destination by ID error, serving fallback:', error.message);
    const found = fallbackDestinationsList.find(d => d.id === id || d.name.toLowerCase().replace(/\s+/g, '-') === id.toLowerCase());
    res.json(found || fallbackDestinationsList[0]);
  }
});

// Get destinations by category
router.get('/destinations/category/:category', async (req, res) => {
  const { category } = req.params;
  let conn;
  try {
    conn = await pool.getConnection();
    const [rows] = await conn.execute('SELECT * FROM destinations WHERE category = ? ORDER BY created_at DESC', [category]);

    if (category === 'Hidden Gem') {
      const axios = require('axios');
      let realtimeGems = [];

      const waterfallImages = [
        'https://images.unsplash.com/photo-1622306236966-28564db4430e?w=800&q=80',
        'https://images.unsplash.com/photo-1546182990-dffeafbe841d?w=800&q=80',
        'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800&q=80'
      ];
      const caveImages = [
        'https://images.unsplash.com/photo-1564507592333-c60657eea523?w=800&q=80',
        'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80'
      ];
      const springImages = [
        'https://images.unsplash.com/photo-1548574505-5e239809ee19?w=800&q=80',
        'https://images.unsplash.com/photo-1582294154848-8df090c2e42c?w=800&q=80'
      ];
      const fortImages = [
        'https://images.unsplash.com/photo-1598424268600-4743285c5314?w=800&q=80',
        'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=800&q=80'
      ];
      const natureImages = [
        'https://images.unsplash.com/photo-1626354674063-8a3fc42d765d?w=800&q=80',
        'https://images.unsplash.com/photo-1590050752117-238cb0fb12b1?w=800&q=80',
        'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=800&q=80'
      ];

      try {
        const typeClauses = [
          'node["waterway"="waterfall"](area.searchArea);',
          'node["natural"="cave_entrance"](area.searchArea);',
          'node["natural"="spring"](area.searchArea);',
          'node["historic"="fort"](area.searchArea);',
          'node["historic"="ruins"](area.searchArea);',
          'node["tourism"="viewpoint"](area.searchArea);',
          'node["tourism"="attraction"]["nature"="yes"](area.searchArea);'
        ];

        const query = `[out:json][timeout:15];
area["name"="Goa"]->.searchArea;
(
  ${typeClauses.join('\n  ')}
);
out body 100;`;

        const response = await axios.get('https://overpass-api.de/api/interpreter', {
          params: { data: query },
          headers: { 'User-Agent': 'GoaTourismPlatform/1.0 (sahilsawant094@gmail.com)' }
        });

        const elements = response.data.elements || [];

        for (const el of elements) {
          const tags = el.tags || {};
          if (!tags.name) continue;

          const osmId = `osm-${el.id}`;
          const name = tags.name;
          const lat = el.lat;
          const lon = el.lon;
          const region = lat >= 15.45 ? 'North Goa' : 'South Goa';

          let type = 'Viewpoint';
          let image_url = natureImages[el.id % natureImages.length];

          if (tags.waterway === 'waterfall') {
            type = 'Waterfall';
            image_url = waterfallImages[el.id % waterfallImages.length];
          } else if (tags.natural === 'cave_entrance') {
            type = 'Cave';
            image_url = caveImages[el.id % caveImages.length];
          } else if (tags.natural === 'spring') {
            type = 'Spring';
            image_url = springImages[el.id % springImages.length];
          } else if (tags.historic === 'fort' || tags.historic === 'ruins') {
            type = 'Historical Site';
            image_url = fortImages[el.id % fortImages.length];
          }

          const description = tags.description || `A scenic ${type.toLowerCase()} located in ${region}, Goa. Discovered via live OpenStreetMap location data, it offers an authentic, off-the-beaten-path experience for adventure seekers.`;
          const locationStr = tags['addr:place'] || tags['addr:suburb'] || tags['addr:city'] || `${region}, Goa`;

          const detailsObj = {
            location: locationStr,
            bestTime: type === 'Waterfall' ? 'Monsoon (June to Sept)' : 'Winter & Post-Monsoon (Nov to Feb)',
            difficulty: type === 'Waterfall' || type === 'Cave' ? 'Moderate' : 'Easy',
            highlights: ['Scenic scenic views', 'Untouched natural beauty', 'Photographer paradise']
          };

          // Cache in database
          await conn.execute(`
            INSERT INTO realtime_places_cache (id, name, type, location, region, description, price_range, opening_hours, image, rating, review_count, latitude, longitude)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
            name = VALUES(name), type = VALUES(type), location = VALUES(location), region = VALUES(region),
            description = VALUES(description), price_range = VALUES(price_range), opening_hours = VALUES(opening_hours),
            image = VALUES(image), rating = VALUES(rating), review_count = VALUES(review_count),
            latitude = VALUES(latitude), longitude = VALUES(longitude)
          `, [
            osmId, name, `Hidden Gem (${type})`, locationStr, region, description,
            'Budget', 'Daylight Hours', image_url, 4.6, 28 + (el.id % 45), lat, lon
          ]);

          realtimeGems.push({
            id: osmId,
            name: name,
            region: region,
            description: description,
            category: 'Hidden Gem',
            latitude: lat,
            longitude: lon,
            image_url: image_url,
            gallery_images: JSON.stringify([image_url]),
            details: detailsObj,
            created_at: new Date()
          });
        }
      } catch (err) {
        console.error('Failed to fetch real-time OSM hidden gems, reading cache...', err);
        try {
          const [cachedRows] = await conn.execute(`
            SELECT * FROM realtime_places_cache 
            WHERE type LIKE 'Hidden Gem%'
          `);
          realtimeGems = cachedRows.map(r => ({
            id: r.id,
            name: r.name,
            region: r.region,
            description: r.description,
            category: 'Hidden Gem',
            latitude: r.latitude,
            longitude: r.longitude,
            image_url: r.image,
            gallery_images: JSON.stringify([r.image]),
            details: {
              location: r.location,
              bestTime: r.type.includes('Waterfall') ? 'Monsoon (June to Sept)' : 'Winter & Post-Monsoon (Nov to Feb)',
              difficulty: r.type.includes('Waterfall') || r.type.includes('Cave') ? 'Moderate' : 'Easy',
              highlights: ['Scenic views', 'Untouched natural beauty', 'Photographer paradise']
            },
            created_at: new Date()
          }));
        } catch (cacheErr) {
          console.error('Failed to read from cache:', cacheErr);
        }
      }

      res.json([...rows, ...realtimeGems]);
      return;
    }

    if (rows && rows.length > 0) {
      return res.json(rows);
    }
    const filtered = fallbackDestinationsList.filter(d => d.category.toLowerCase() === category.toLowerCase());
    res.json(filtered.length > 0 ? filtered : fallbackDestinationsList);
  } catch (error) {
    console.warn('Destinations by category error, serving fallback:', error.message);
    const filtered = fallbackDestinationsList.filter(d => d.category.toLowerCase() === category.toLowerCase());
    res.json(filtered.length > 0 ? filtered : fallbackDestinationsList);
  } finally {
    if (conn) conn.release();
  }
});

const fallbackToursList = [
  {
    id: '1',
    title: 'North Goa Beach Hopping',
    category: 'Beach',
    description: 'Explore the vibrant beaches of North Goa including Baga, Calangute, and Anjuna',
    price: 2500,
    duration: '8 hours',
    duration_hours: 8,
    rating: 4.5,
    review_count: 234,
    image_url: 'https://images.pexels.com/photos/1450353/pexels-photo-1450353.jpeg',
    destination_name: 'North Goa',
    region: 'North Goa',
    max_participants: 12
  },
  {
    id: '2',
    title: 'Old Goa Heritage Tour',
    category: 'Heritage',
    description: 'Visit historic churches, cathedrals, and Portuguese architecture in Old Goa',
    price: 1800,
    duration: '6 hours',
    duration_hours: 6,
    rating: 4.7,
    review_count: 189,
    image_url: 'https://images.pexels.com/photos/139829/pexels-photo-139829.jpeg',
    destination_name: 'Old Goa',
    region: 'North Goa',
    max_participants: 15
  },
  {
    id: '3',
    title: 'Dudhsagar Waterfall Adventure',
    category: 'Adventure',
    description: 'Trek to the majestic Dudhsagar Falls and enjoy the natural beauty',
    price: 3200,
    duration: '10 hours',
    duration_hours: 10,
    rating: 4.8,
    review_count: 312,
    image_url: 'https://images.pexels.com/photos/1450360/pexels-photo-1450360.jpeg',
    destination_name: 'Mollem',
    region: 'South Goa',
    max_participants: 10
  },
  {
    id: '4',
    title: 'Spice Plantation & Cultural Tour',
    category: 'Culture',
    description: 'Experience authentic Goan spice plantations with traditional lunch',
    price: 2000,
    duration: '5 hours',
    duration_hours: 5,
    rating: 4.4,
    review_count: 156,
    image_url: 'https://images.unsplash.com/photo-1596040033229-a0b3b7d8c9f8',
    destination_name: 'Ponda',
    region: 'South Goa',
    max_participants: 20
  },
  {
    id: '5',
    title: 'Goan Food Trail',
    category: 'Food',
    description: 'Taste authentic Goan cuisine and learn about local food culture',
    price: 2200,
    duration: '4 hours',
    duration_hours: 4,
    rating: 4.6,
    review_count: 198,
    image_url: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1',
    destination_name: 'Panaji',
    region: 'North Goa',
    max_participants: 10
  },
  {
    id: '6',
    title: 'South Goa Serenity',
    category: 'Beach',
    description: 'Discover peaceful beaches of South Goa - Palolem, Agonda, and Butterfly Beach',
    price: 2800,
    duration: '8 hours',
    duration_hours: 8,
    rating: 4.9,
    review_count: 267,
    image_url: 'https://images.pexels.com/photos/1320684/pexels-photo-1320684.jpeg',
    destination_name: 'South Goa',
    region: 'South Goa',
    max_participants: 12
  },
  {
    id: '7',
    title: 'Scuba Diving Experience',
    category: 'Adventure',
    description: 'Explore underwater marine life with professional diving instructors',
    price: 4500,
    duration: '3 hours',
    duration_hours: 3,
    rating: 4.7,
    review_count: 145,
    image_url: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5',
    destination_name: 'Grande Island',
    region: 'North Goa',
    max_participants: 8
  },
  {
    id: '8',
    title: 'Fontainhas Walking Tour',
    category: 'Heritage',
    description: 'Walk through the colorful Latin Quarter and learn about Portuguese influence',
    price: 1500,
    duration: '3 hours',
    duration_hours: 3,
    rating: 4.5,
    review_count: 123,
    image_url: 'https://images.unsplash.com/photo-1609504373567-acda19c93dc4',
    destination_name: 'Panaji',
    region: 'North Goa',
    max_participants: 15
  },
  {
    id: '9',
    title: 'Mandovi Sunset Cruise',
    category: 'Culture',
    description: 'Enjoy a romantic sunset cruise on the Mandovi River with live music and Goan folk dances',
    price: 1800,
    duration: '2 hours',
    duration_hours: 2,
    rating: 4.6,
    review_count: 201,
    image_url: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5',
    destination_name: 'Panaji',
    region: 'North Goa',
    max_participants: 50
  },
  {
    id: '10',
    title: 'Divar Island E-Bike Tour',
    category: 'Adventure',
    description: 'Explore the scenic Divar Island on electric bikes, visiting ancient ruins and scenic spots.',
    price: 1500,
    duration: '4 hours',
    duration_hours: 4,
    rating: 4.8,
    review_count: 95,
    image_url: 'https://images.unsplash.com/photo-1519114056088-b877cb07127e',
    destination_name: 'Divar Island',
    region: 'North Goa',
    max_participants: 10
  },
  {
    id: '11',
    title: 'Chorao Island Bird Watching',
    category: 'Nature',
    description: 'Early morning boat ride through mangroves to spot diverse bird species at Dr. Salim Ali Bird Sanctuary.',
    price: 1200,
    duration: '3 hours',
    duration_hours: 3,
    rating: 4.6,
    review_count: 82,
    image_url: 'https://images.unsplash.com/photo-1444464666168-49d633b867c7',
    destination_name: 'Chorao Island',
    region: 'North Goa',
    max_participants: 8
  },
  {
    id: '12',
    title: 'Temple Trail of Ponda',
    category: 'Culture',
    description: 'A spiritual journey visiting the majestic temples of Ponda including Mangueshi and Shantadurga.',
    price: 1800,
    duration: '6 hours',
    duration_hours: 6,
    rating: 4.7,
    review_count: 150,
    image_url: 'https://images.unsplash.com/photo-1562981035-7c152a5cbe7e',
    destination_name: 'Ponda',
    region: 'South Goa',
    max_participants: 15
  },
  {
    id: '13',
    title: 'Panjim Street Food Crawl',
    category: 'Food',
    description: 'Taste the best local snacks like Cutlet Pao, Rissois, and Ros Omelette in the capital city.',
    price: 1000,
    duration: '3 hours',
    duration_hours: 3,
    rating: 4.5,
    review_count: 200,
    image_url: 'https://images.unsplash.com/photo-1606491956689-2ea287bc3a55',
    destination_name: 'Panaji',
    region: 'North Goa',
    max_participants: 12
  },
  {
    id: '14',
    title: 'Bicholim Pottery Village Visit',
    category: 'Art',
    description: 'Visit a traditional pottery village, watch artisans at work, and try your hand at the wheel.',
    price: 1400,
    duration: '4 hours',
    duration_hours: 4,
    rating: 4.9,
    review_count: 65,
    image_url: 'https://images.unsplash.com/photo-1493106641515-6b5631de4bb9',
    destination_name: 'Bicholim',
    region: 'North Goa',
    max_participants: 10
  },
  {
    id: '15',
    title: 'Feni Distillery Tour & Tasting',
    category: 'Food',
    description: 'Learn the traditional process of making Cashew Feni and enjoy a tasting session.',
    price: 1600,
    duration: '3 hours',
    duration_hours: 3,
    rating: 4.6,
    review_count: 110,
    image_url: 'https://images.unsplash.com/photo-1542614471-001ccf2b44c0',
    destination_name: 'Sattari',
    region: 'North Goa',
    max_participants: 12
  },
  {
    id: '16',
    title: 'Grand Island Boat Trip & Snorkeling',
    category: 'Adventure',
    description: 'Full day boat trip including snorkeling, dolphin watching, and a beach BBQ lunch.',
    price: 2500,
    duration: '7 hours',
    duration_hours: 7,
    rating: 4.5,
    review_count: 310,
    image_url: 'https://images.unsplash.com/photo-1516815231560-8f41ec531527',
    destination_name: 'Grand Island',
    region: 'North Goa',
    max_participants: 20
  },
  {
    id: '17',
    title: 'Netravali Bubbling Lake Trek',
    category: 'Nature',
    description: 'Discover the mysterious bubbling lake of Netravali and trek through dense forests.',
    price: 2000,
    duration: '6 hours',
    duration_hours: 6,
    rating: 4.8,
    review_count: 50,
    image_url: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05',
    destination_name: 'Sanguem',
    region: 'South Goa',
    max_participants: 12
  },
  {
    id: '18',
    title: 'Tambdi Surla Ancient Temple Trek',
    category: 'Culture',
    description: 'Hike to the oldest surviving temple in Goa, built in the 12th century, hidden in the forest.',
    price: 2200,
    duration: '5 hours',
    duration_hours: 5,
    rating: 4.9,
    review_count: 180,
    image_url: 'https://images.unsplash.com/photo-1518182170546-0766ce6f1156',
    destination_name: 'Mollem',
    region: 'South Goa',
    max_participants: 12
  },
  {
    id: '19',
    title: 'South Goa Heritage Drive',
    category: 'Heritage',
    description: 'Drive past magnificent Indo-Portuguese mansions in Loutolim and Chandor.',
    price: 2500,
    duration: '6 hours',
    duration_hours: 6,
    rating: 4.7,
    review_count: 140,
    image_url: 'https://images.unsplash.com/photo-1566073771259-6a8506099945',
    destination_name: 'Loutolim',
    region: 'South Goa',
    max_participants: 10
  },
  {
    id: '20',
    title: 'Keri Beach Quiet Escape',
    category: 'Beach',
    description: 'Escape to the northernmost quiet beach in Goa, famous for sweet water lake and serenity.',
    price: 1500,
    duration: '5 hours',
    duration_hours: 5,
    rating: 4.8,
    review_count: 115,
    image_url: 'https://images.pexels.com/photos/1450353/pexels-photo-1450353.jpeg',
    destination_name: 'Keri Beach',
    region: 'North Goa',
    max_participants: 10
  }
];

function resolveTourFallback(tourId) {
  return fallbackToursList.find(t => String(t.id) === String(tourId)) || null;
}

function resolveTourTitle(rawTitle, tourId) {
  if (rawTitle && rawTitle !== 'Unknown Tour' && rawTitle !== 'Unknown Booking' && rawTitle !== 'Booking Details Unavailable') {
    return rawTitle;
  }
  const fb = resolveTourFallback(tourId);
  return fb?.title || 'Goa Tour Experience';
}

// Get all tours
router.get('/tours', async (req, res) => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute(`
      SELECT t.*, d.name as destination_name, d.region,
             g.name as guide_name, g.is_verified as guide_verified, g.image_url as guide_image
      FROM tours t
      LEFT JOIN destinations d ON t.destination_id = d.id
      LEFT JOIN guides g ON t.guide_id = g.id
      ORDER BY t.created_at DESC
    `);
    conn.release();
    if (Array.isArray(rows) && rows.length > 0) {
      return res.json(rows);
    }
    res.json(fallbackToursList);
  } catch (error) {
    console.warn('Tours query error, serving fallback tours:', error.message);
    res.json(fallbackToursList);
  }
});

// Get tours by category
router.get('/tours/category/:category', async (req, res) => {
  const { category } = req.params;
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute(`
      SELECT t.*, d.name as destination_name, d.region
      FROM tours t
      LEFT JOIN destinations d ON t.destination_id = d.id
      WHERE t.category = ?
      ORDER BY t.created_at DESC
    `, [category]);
    conn.release();
    if (Array.isArray(rows) && rows.length > 0) {
      return res.json(rows);
    }
    const filtered = fallbackToursList.filter(t => t.category.toLowerCase() === category.toLowerCase());
    res.json(filtered);
  } catch (error) {
    console.warn('Tours by category query error, serving fallback tours:', error.message);
    const filtered = fallbackToursList.filter(t => t.category.toLowerCase() === category.toLowerCase());
    res.json(filtered);
  }
});

// Get tour by ID
router.get('/tours/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute(`
      SELECT t.*, d.name as destination_name, d.region,
             g.name as guide_name, g.is_verified as guide_verified, g.image_url as guide_image, g.whatsapp_number
      FROM tours t
      LEFT JOIN destinations d ON t.destination_id = d.id
      LEFT JOIN guides g ON t.guide_id = g.id
      WHERE t.id = ?
    `, [id]);
    conn.release();
    if (rows && rows.length > 0) {
      return res.json(rows[0]);
    }
    const foundFallback = fallbackToursList.find(t => String(t.id) === String(id)) || fallbackToursList[0];
    if (foundFallback) {
      return res.json(foundFallback);
    }
    return res.status(404).json({ message: 'Tour not found' });
  } catch (error) {
    console.warn('Tour by ID query error, serving fallback tour:', error.message);
    const foundFallback = fallbackToursList.find(t => String(t.id) === String(id)) || fallbackToursList[0];
    res.json(foundFallback);
  }
});

// Create booking (protected, initialized with Razorpay payment details)
router.post('/bookings', authenticateToken, async (req, res) => {
  const { tourId, bookingDate, totalPrice, guests, tourTitle: clientTourTitle } = req.body;
  const guestCount = Math.max(1, parseInt(guests, 10) || 1);
  if (!tourId || !bookingDate) {
    return res.status(400).json({ message: 'Missing required fields' });
  }
  try {
    const conn = await pool.getConnection();

    // Fetch authoritative tour/place title & server price
    const fbTour = resolveTourFallback(tourId);
    let tourTitle = clientTourTitle || fbTour?.title || 'Goa Tour Experience';
    let verifiedTotal = Number(totalPrice) || 0;
    if (String(tourId).startsWith('osm-')) {
      const [places] = await conn.execute('SELECT name FROM realtime_places_cache WHERE id = ?', [tourId]);
      if (places.length > 0 && places[0].name) tourTitle = places[0].name;
    } else {
      const [tours] = await conn.execute('SELECT title, price FROM tours WHERE id = ?', [tourId]);
      if (tours.length > 0) {
        if (tours[0].title) tourTitle = tours[0].title;
        if (Number(tours[0].price) > 0) verifiedTotal = Number(tours[0].price) * guestCount;
      } else if (fbTour && Number(fbTour.price) > 0) {
        verifiedTotal = Number(fbTour.price) * guestCount;
      }
    }

    if (!verifiedTotal || verifiedTotal <= 0) {
      conn.release();
      return res.status(400).json({ message: 'Invalid booking amount' });
    }

    // Fetch user details for email prefills
    const [users] = await conn.execute('SELECT full_name, email FROM users WHERE id = ?', [req.user.userId]);
    const user = users[0];

    // Create booking in "pending" status until payment completes
    const [result] = await conn.execute(
      'INSERT INTO bookings (user_id, tour_id, booking_date, total_price, guests, booked_tour_title, status) VALUES (?, ?, ?, ?, ?, ?, "pending")',
      [req.user.userId, String(tourId), bookingDate, verifiedTotal, guestCount, tourTitle]
    );

    const bookingId = result.insertId;

    // Create a Razorpay Order
    const options = {
      amount: Math.round(verifiedTotal * 100), // in paise (e.g. ₹1000 = 100000 paise)
      currency: 'INR',
      receipt: `booking_${bookingId}`
    };

    const order = await razorpay.orders.create(options);

    conn.release();
    res.status(201).json({
      message: 'Booking initialized. Complete payment to confirm.',
      bookingId,
      razorpayOrderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_TDstsI3dZOt2yf',
      user: {
        name: user ? user.full_name : '',
        email: user ? user.email : ''
      }
    });
  } catch (error) {
    console.warn('[DB Fallback] Bookings using memory store:', error.message);
    const bookingId = Date.now();
    let orderId = 'fake_order_id_' + bookingId;
    let amt = 10000;
    try {
      if (typeof totalPrice !== 'undefined') amt = Math.round(totalPrice * 100);
      const options = { amount: amt, currency: 'INR', receipt: 'booking_' + bookingId };
      // const order = await razorpay.orders.create(options);
    } catch (e) { }

    bookingsMemoryStore.push({
      id: bookingId,
      user_id: req.user ? req.user.userId : 1,
      tour_id: typeof tourId !== 'undefined' ? String(tourId) : '1',
      booking_date: typeof bookingDate !== 'undefined' ? bookingDate : new Date().toISOString(),
      total_price: typeof totalPrice !== 'undefined' ? totalPrice : 100,
      guests: typeof guests !== 'undefined' ? guests : 1,
      booked_tour_title: (typeof clientTourTitle !== 'undefined' && clientTourTitle) || resolveTourFallback(typeof tourId !== 'undefined' ? tourId : '1')?.title || 'Goa Tour Experience',
      status: 'pending',
      created_at: new Date().toISOString()
    });

    return res.status(201).json({
      message: 'Booking initialized (Memory Fallback).',
      bookingId,
      razorpayOrderId: orderId,
      amount: amt,
      currency: 'INR',
      keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_TDstsI3dZOt2yf',
      user: { name: req.user ? req.user.email : 'User', email: req.user ? req.user.email : 'user@example.com' }
    });
  }
});

// Verify payment signature and confirm booking (protected)
router.post('/payments/verify', authenticateToken, async (req, res) => {
  const { bookingId, razorpayPaymentId, razorpayOrderId, razorpaySignature } = req.body;
  if (!bookingId || !razorpayPaymentId || !razorpayOrderId || !razorpaySignature) {
    return res.status(400).json({ message: 'Missing payment details' });
  }

  try {
    // Generate signature locally to verify integrity
    const generatedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(razorpayOrderId + '|' + razorpayPaymentId)
      .digest('hex');

    if (generatedSignature !== razorpaySignature) {
      return res.status(400).json({ message: 'Payment verification failed (Signature mismatch)' });
    }

    const conn = await pool.getConnection();

    // Fetch booking details
    const [bookings] = await conn.execute('SELECT * FROM bookings WHERE id = ?', [bookingId]);
    if (bookings.length === 0) {
      conn.release();
      return res.status(404).json({ message: 'Booking not found' });
    }
    const booking = bookings[0];

    // Update booking status to "confirmed"
    await conn.execute('UPDATE bookings SET status = "confirmed" WHERE id = ?', [bookingId]);

    // Send confirmation email
    const [users] = await conn.execute('SELECT full_name, email FROM users WHERE id = ?', [req.user.userId]);
    const user = users[0];

    const bookingDetails = {
      booking_date: booking.booking_date,
      guests: booking.guests || 1,
      total_price: booking.total_price
    };
    const tourDetails = {
      title: booking.booked_tour_title
    };

    if (user) {
      emailService.sendBookingConfirmation(bookingDetails, tourDetails, user)
        .catch(err => console.error('Payment confirmation email failed:', err));
    }

    // Trigger n8n booking workflow
    if (process.env.N8N_BOOKING_WEBHOOK_URL) {
      axios.post(process.env.N8N_BOOKING_WEBHOOK_URL, {
        event: 'booking_confirmed',
        bookingId: bookingId,
        tourTitle: booking.booked_tour_title,
        bookingDate: booking.booking_date,
        totalPrice: booking.total_price,
        guests: booking.guests || 1,
        customerName: user ? user.full_name : 'Customer',
        customerEmail: user ? user.email : ''
      }).catch(err => console.error('Failed to trigger n8n booking webhook:', err.message));
    }

    // Record unified payment transaction
    try {
      await ensurePaymentTransactionsTable(conn);
      await conn.execute(
        `INSERT INTO payment_transactions (payment_ref, user_id, category, title, customer_name, customer_email, details_json, amount, razorpay_order_id, razorpay_payment_id, status)
         VALUES (?, ?, 'tour', ?, ?, ?, ?, ?, ?, ?, 'Paid')
         ON DUPLICATE KEY UPDATE status = 'Paid', razorpay_payment_id = VALUES(razorpay_payment_id)`,
        [
          `TOUR-${bookingId}`,
          req.user.userId,
          booking.booked_tour_title || 'Goa Tour Booking',
          user ? user.full_name : 'Customer',
          user ? user.email : (req.user.email || ''),
          JSON.stringify({ bookingId, bookingDate: booking.booking_date, guests: booking.guests || 1 }),
          booking.total_price || 0,
          razorpayOrderId,
          razorpayPaymentId
        ]
      );
    } catch (ptErr) {
      console.warn('[Tour Payment Transaction Notice]:', ptErr.message);
    }

    conn.release();
    res.json({ success: true, message: 'Payment verified and booking confirmed successfully!' });
  } catch (error) {
    console.warn('[DB Fallback] Payment verify using memory store:', error.message);
    const bookingIndex = bookingsMemoryStore.findIndex(b => b.id == bookingId || b.id === bookingId);
    if (bookingIndex === -1) return res.status(404).json({ message: 'Booking not found' });

    bookingsMemoryStore[bookingIndex].status = 'confirmed';
    if (typeof saveFallbackData === 'function') saveFallbackData();

    const memUser = usersMemoryStore.find(u => u.id == req.user.userId) || { full_name: 'Customer', email: req.user.email || '' };

    const bookingDetails = {
      booking_date: bookingsMemoryStore[bookingIndex].booking_date,
      guests: bookingsMemoryStore[bookingIndex].guests || 1,
      total_price: bookingsMemoryStore[bookingIndex].total_price
    };
    const tourDetails = { title: bookingsMemoryStore[bookingIndex].booked_tour_title };

    emailService.sendBookingConfirmation(bookingDetails, tourDetails, memUser).catch(() => { });
    return res.json({ success: true, message: 'Payment verified and booking confirmed (Memory Fallback)' });
  }
});


// Get user bookings (protected)
router.get('/bookings', authenticateToken, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute(`
      SELECT b.*, 
             COALESCE(b.booked_tour_title, t.title, p.name, 'Booking Details Unavailable') as tour_title, 
             COALESCE(t.image_url, p.image, '') as image_url, 
             COALESCE(t.description, p.description, '') as tour_description, 
             t.duration_hours,
             COALESCE(d.name, p.location) as location,
             g.name as guide_name, g.contact as guide_contact
      FROM bookings b
      LEFT JOIN tours t ON b.tour_id = t.id
      LEFT JOIN destinations d ON t.destination_id = d.id
      LEFT JOIN guides g ON b.guide_id = g.id
      LEFT JOIN realtime_places_cache p ON b.tour_id = p.id
      WHERE b.user_id = ?
      ORDER BY b.created_at DESC
    `, [req.user.userId]);
    conn.release();
    const enrichedRows = rows.map(r => {
      const fb = resolveTourFallback(r.tour_id);
      return {
        ...r,
        tour_title: resolveTourTitle(r.tour_title, r.tour_id),
        image_url: r.image_url || fb?.image_url || '',
        tour_description: r.tour_description || fb?.description || '',
        duration_hours: r.duration_hours || fb?.duration_hours || 4,
        location: r.location || fb?.destination_name || fb?.region || 'Goa'
      };
    });
    res.json(enrichedRows);
  } catch (error) {
    console.warn('[DB Fallback] Get bookings using memory store:', error.message);
    const userBookings = bookingsMemoryStore.filter(b => b.user_id === (req.user ? req.user.userId : 1)).map(b => ({
      ...b,
      tour_title: b.booked_tour_title,
      image_url: 'https://images.unsplash.com/photo-1512343879784-a960bf40e4f2?w=800',
      location: 'Goa',
      duration_hours: 4
    }));
    return res.json(userBookings);
  }
});

// Cancel booking (protected)
router.put('/bookings/:id/cancel', authenticateToken, async (req, res) => {
  const bookingId = req.params.id;
  try {
    const conn = await pool.getConnection();
    // Verify ownership and status
    const [rows] = await conn.execute('SELECT user_id, status FROM bookings WHERE id = ?', [bookingId]);
    if (rows.length === 0) {
      conn.release();
      return res.status(404).json({ message: 'Booking not found' });
    }
    if (rows[0].user_id !== req.user.userId) {
      conn.release();
      return res.status(403).json({ message: 'Unauthorized' });
    }
    if (rows[0].status === 'cancelled') {
      conn.release();
      return res.status(400).json({ message: 'Booking already cancelled' });
    }

    await conn.execute('UPDATE bookings SET status = ? WHERE id = ?', ['cancelled', bookingId]);
    conn.release();
    res.json({ message: 'Booking cancelled successfully' });
  } catch (error) {
    console.warn('[DB Fallback] Cancel booking using memory store:', error.message);
    const booking = bookingsMemoryStore.find(b => String(b.id) === String(bookingId));
    if (booking) {
      if (booking.status === 'cancelled') return res.status(400).json({ message: 'Booking already cancelled' });
      booking.status = 'cancelled'; if (typeof saveFallbackData === 'function') saveFallbackData();
      return res.json({ message: 'Booking cancelled successfully (Memory Fallback)' });
    }
    return res.status(404).json({ message: 'Booking not found' });
  }
});

// Add to wishlist (protected)
router.post('/wishlist', authenticateToken, async (req, res) => {
  const { itemId, itemType, placeDetails } = req.body;
  if (!itemId || !itemType) {
    return res.status(400).json({ message: 'Missing required fields' });
  }
  try {
    const conn = await pool.getConnection();

    // If it's a real-time place, make sure it is cached in the database
    if (['hotel', 'restaurant', 'cafe', 'club'].includes(itemType)) {
      const details = placeDetails || {};
      const name = details.name || 'Unnamed Place';
      const type = details.type || itemType;
      const location = details.location || 'Goa, India';
      const region = details.region || (details.latitude && details.latitude >= 15.45 ? 'North Goa' : 'South Goa') || 'Goa';
      const description = details.description || `A wonderful ${itemType} in Goa.`;
      const price_range = details.priceRange || details.price_range || 'Mid-range';
      const opening_hours = details.openingHours || details.opening_hours || '9:00 AM - 11:00 PM';
      const image = details.image || details.image_url || '';
      const rating = details.rating || 4.5;
      const review_count = details.reviewCount || details.review_count || 10;
      const latitude = details.latitude || null;
      const longitude = details.longitude || null;

      await conn.execute(`
        INSERT INTO realtime_places_cache (id, name, type, location, region, description, price_range, opening_hours, image, rating, review_count, latitude, longitude)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
        name = VALUES(name), type = VALUES(type), location = VALUES(location), region = VALUES(region),
        description = VALUES(description), price_range = VALUES(price_range), opening_hours = VALUES(opening_hours),
        image = VALUES(image), rating = VALUES(rating), review_count = VALUES(review_count),
        latitude = VALUES(latitude), longitude = VALUES(longitude)
      `, [String(itemId), name, type, location, region, description, price_range, opening_hours, image, rating, review_count, latitude, longitude]);
    }

    // Check if already in wishlist
    const [existing] = await conn.execute(
      'SELECT id FROM wishlist WHERE user_id = ? AND item_id = ? AND item_type = ?',
      [req.user.userId, String(itemId), itemType]
    );
    if (existing.length > 0) {
      conn.release();
      return res.status(409).json({ message: 'Item already in wishlist' });
    }
    await conn.execute(
      'INSERT INTO wishlist (user_id, item_id, item_type) VALUES (?, ?, ?)',
      [req.user.userId, String(itemId), itemType]
    );
    conn.release();
    res.status(201).json({ message: 'Added to wishlist' });
  } catch (error) {
    console.error('Wishlist error:', error);
    return res.status(500).json({ message: 'Failed to update wishlist' });
  }
});

// Get user wishlist (protected)
router.get('/wishlist', authenticateToken, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute(`
      SELECT w.*, 
             t.title as tour_title, t.image_url as tour_image_url,
             d.name as destination_name, d.image_url as destination_image_url,
             p.name as place_name, p.image as place_image, p.type as place_type, p.rating as place_rating, p.location as place_location
      FROM wishlist w
      LEFT JOIN tours t ON w.item_id = t.id AND w.item_type = 'tour'
      LEFT JOIN destinations d ON w.item_id = d.id AND w.item_type = 'destination'
      LEFT JOIN realtime_places_cache p ON w.item_id = p.id AND w.item_type IN ('hotel', 'restaurant', 'cafe', 'club')
      WHERE w.user_id = ?
      ORDER BY w.created_at DESC
    `, [req.user.userId]);
    conn.release();
    res.json(rows);
  } catch (error) {
    console.error('Get wishlist error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// Remove from wishlist (protected)
router.delete('/wishlist/:type/:itemId', authenticateToken, async (req, res) => {
  const { type, itemId } = req.params;
  try {
    const conn = await pool.getConnection();
    const [result] = await conn.execute(
      'DELETE FROM wishlist WHERE item_id = ? AND item_type = ? AND user_id = ?',
      [itemId, type, req.user.userId]
    );
    conn.release();
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Wishlist item not found' });
    }
    res.json({ message: 'Removed from wishlist' });
  } catch (error) {
    console.error('Remove wishlist error:', error);
    return res.status(500).json({ message: 'Failed to remove wishlist item' });
  }
});

// Add review (protected — supports tours, guides, and local businesses)
router.post('/reviews', authenticateToken, async (req, res) => {
  const { tourId, targetType, targetId, rating, comment } = req.body;
  const effectiveType = targetType || 'tour';
  const effectiveId = String(targetId || tourId || '');
  if (!effectiveId || !rating) {
    return res.status(400).json({ message: 'Missing required fields' });
  }
  if (Number(rating) < 1 || Number(rating) > 5) {
    return res.status(400).json({ message: 'Rating must be between 1 and 5' });
  }
  let conn = null;
  try {
    conn = await pool.getConnection();
    let isVerifiedBooking = 0;
    try {
      const [bMatch] = await conn.execute(
        "SELECT id FROM bookings WHERE user_id = ? AND status IN ('confirmed','Confirmed','completed','Completed') LIMIT 1",
        [req.user.userId]
      );
      const [eMatch] = await conn.execute(
        "SELECT id FROM business_enquiries WHERE customer_user_id = ? AND target_type = ? AND target_id = ? LIMIT 1",
        [req.user.userId, effectiveType, effectiveId]
      );
      if (bMatch.length > 0 || eMatch.length > 0) isVerifiedBooking = 1;
    } catch { }

    await conn.execute(
      'INSERT INTO reviews (user_id, tour_id, target_type, target_id, rating, comment, verified_booking) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.user.userId, effectiveType === 'tour' ? effectiveId : null, effectiveType, effectiveId, Number(rating), comment || null, isVerifiedBooking]
    );
    if (effectiveType === 'tour') {
      await conn.execute(`
        UPDATE tours
        SET rating = (SELECT AVG(rating) FROM reviews WHERE tour_id = ?),
            review_count = (SELECT COUNT(*) FROM reviews WHERE tour_id = ?)
        WHERE id = ?
      `, [effectiveId, effectiveId, effectiveId]).catch(() => { });
    }
    res.status(201).json({ success: true, verifiedBooking: Boolean(isVerifiedBooking), message: 'Review submitted successfully' });
  } catch (error) {
    console.error('Review error:', error);
    return res.status(500).json({ message: 'Failed to submit review' });
  } finally {
    if (conn) conn.release();
  }
});

// Get reviews for a tour
router.get('/reviews/:tourId', async (req, res) => {
  const { tourId } = req.params;
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute(`
      SELECT r.*, u.full_name
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.tour_id = ?
      ORDER BY r.created_at DESC
    `, [tourId]);
    conn.release();
    res.json(rows);
  } catch (error) {
    console.error('Get reviews error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// --- ADMIN ROUTES ---

// Create new tour (Admin)
router.post('/admin/tours', authenticateToken, verifyAdmin, async (req, res) => {
  const { title, description, destinationId, category, price, duration, maxParticipants, imageUrl, guideId } = req.body;

  if (!title || !destinationId || !price) {
    return res.status(400).json({ message: 'Title, Destination, and Price are required' });
  }

  try {
    const conn = await pool.getConnection();
    const [result] = await conn.execute(
      `INSERT INTO tours (title, description, destination_id, category, price, duration_hours, max_participants, image_url, guide_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [title, description || '', destinationId, category || 'General', price, duration || 0, maxParticipants || 10, imageUrl || '', guideId || null]
    );
    conn.release();
    res.status(201).json({ message: 'Tour created successfully', tourId: result.insertId });
  } catch (error) {
    console.error('Create Tour error:', error);
    return res.status(500).json({ message: 'Failed to create tour' });
  }
});

// Get Admin Analytics
router.get('/admin/analytics', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const conn = await pool.getConnection();

    // Total Users
    const [userRows] = await conn.execute('SELECT COUNT(*) as count FROM users');
    const totalUsers = Number(userRows[0]?.count || 0);

    // Total Tour Bookings + Rental Bookings
    const [bookingRows] = await conn.execute('SELECT COUNT(*) as count, COALESCE(SUM(CASE WHEN status != "cancelled" THEN total_price ELSE 0 END), 0) as total FROM bookings');
    const [rentalRows] = await conn.execute('SELECT COUNT(*) as count, COALESCE(SUM(CASE WHEN LOWER(status) != "cancelled" THEN total_amount ELSE 0 END), 0) as total FROM rental_bookings');
    let extraPayTotal = 0;
    try {
      const [payRows] = await conn.execute('SELECT COALESCE(SUM(amount), 0) as total FROM payment_transactions WHERE category IN ("marketplace","bundle","culinary") AND LOWER(status) = "paid"');
      extraPayTotal = Number(payRows[0]?.total || 0);
    } catch { }

    const totalBookings = Number(bookingRows[0]?.count || 0) + Number(rentalRows[0]?.count || 0);
    const totalRevenue = Number(bookingRows[0]?.total || 0) + Number(rentalRows[0]?.total || 0) + extraPayTotal;

    conn.release();

    res.json({
      totalUsers,
      totalBookings,
      totalRevenue
    });
  } catch (error) {
    console.error('Admin Analytics error:', error);
    res.json({ totalUsers: 0, totalBookings: 0, totalRevenue: 0 });
  }
});

// Get All Users (Admin)
router.get('/admin/users', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute(`
      SELECT u.id, u.full_name, u.email, u.created_at, u.role,
      (SELECT COUNT(*) FROM bookings b WHERE b.user_id = u.id) as total_bookings
      FROM users u
      ORDER BY u.created_at DESC
    `);
    conn.release();

    // Map to frontend expected structure
    const users = rows.map(u => ({
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      created_at: u.created_at,
      role: u.role,
      customer_data: {
        total_bookings: u.total_bookings
      }
    }));

    res.json(users);
  } catch (error) {
    console.error('Admin Users error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// Delete User (Admin)
router.delete('/admin/users/:id', authenticateToken, verifyAdmin, async (req, res) => {
  const userId = req.params.id;
  if (!userId) {
    return res.status(400).json({ message: 'User ID is required' });
  }

  // Prevent self-deletion
  if (Number(userId) === Number(req.user.userId)) {
    return res.status(400).json({ message: 'You cannot delete your own admin account.' });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    // 1. Delete user wishlist items
    await conn.execute('DELETE FROM wishlist WHERE user_id = ?', [userId]);

    // 2. Delete user reviews
    await conn.execute('DELETE FROM reviews WHERE user_id = ?', [userId]);

    // 3. Delete user transactions
    await conn.execute('DELETE FROM transactions WHERE user_id = ?', [userId]);

    // 4. Delete user bookings
    await conn.execute('DELETE FROM bookings WHERE user_id = ?', [userId]);

    // 5. Check if user is a guide and clean up guide records
    const [guides] = await conn.execute('SELECT id FROM guides WHERE user_id = ?', [userId]);
    if (guides.length > 0) {
      const guideId = guides[0].id;
      // Set guide_id to NULL in bookings where this guide was assigned
      await conn.execute('UPDATE bookings SET guide_id = NULL, status = "confirmed" WHERE guide_id = ?', [guideId]);
      // Delete documents and portfolio
      await conn.execute('DELETE FROM guide_documents WHERE guide_id = ?', [guideId]);
      await conn.execute('DELETE FROM guide_portfolio WHERE guide_id = ?', [guideId]);
      // Delete guide profile
      await conn.execute('DELETE FROM guides WHERE id = ?', [guideId]);
    }

    // 6. Delete user account
    const [result] = await conn.execute('DELETE FROM users WHERE id = ?', [userId]);
    if (result.affectedRows === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: 'User not found' });
    }

    await conn.commit();
    conn.release();
    res.json({ message: 'User and all associated records deleted successfully.' });

  } catch (error) {
    console.error('Delete User error:', error);
    if (conn) {
      await conn.rollback();
      conn.release();
    }
    return res.status(500).json({ message: 'Failed to delete user' });
  }
});

// Get All Bookings (Admin)
router.get('/admin/bookings', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute(`
      SELECT b.id, b.tour_id, b.booked_tour_title, b.booking_date, b.total_price, b.created_at, b.status,
             b.user_id,
             u.full_name as user_name,
             t.title as tour_title,
             g.name as guide_name,
             g.id as guide_id
      FROM bookings b
      LEFT JOIN users u ON b.user_id = u.id
      LEFT JOIN tours t ON b.tour_id = t.id
      LEFT JOIN guides g ON b.guide_id = g.id
      ORDER BY b.created_at DESC
    `);
    conn.release();

    const bookings = rows.map(b => ({
      id: b.id.toString(),
      user_id: b.user_id,
      booking_date: b.booking_date,
      total_price: b.total_price,
      status: b.status || 'confirmed',
      user_profiles: {
        full_name: b.user_name || 'Traveler'
      },
      tours: {
        title: resolveTourTitle(b.tour_title || b.booked_tour_title, b.tour_id)
      },
      guide: b.guide_id ? {
        id: b.guide_id,
        name: b.guide_name
      } : null
    }));

    res.json(bookings);
  } catch (error) {
    console.error('Admin Bookings error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// --- GUIDES MANAGEMENT ---

// Get all guides
router.get('/admin/guides', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute('SELECT * FROM guides ORDER BY name ASC');
    conn.release();
    res.json(rows);
  } catch (error) {
    console.error('Get Guides error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// Add new guide
router.post('/admin/guides', authenticateToken, verifyAdmin, async (req, res) => {
  const { name, contact, specialty, languages, experience_years, image_url } = req.body;
  try {
    const conn = await pool.getConnection();
    await conn.execute(
      'INSERT INTO guides (name, contact, specialty, languages, experience_years, image_url, whatsapp_number) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, contact, specialty, languages || 'English', experience_years || 0, image_url || '', req.body.whatsapp_number || '']
    );
    conn.release();
    res.status(201).json({ message: 'Guide added successfully' });
  } catch (error) {
    console.error('Add Guide error:', error);
    return res.status(500).json({ message: 'Failed to add guide' });
  }
});

// Verify/Unverify Guide


// Assign guide to booking
router.put('/admin/bookings/:id/assign', authenticateToken, verifyAdmin, async (req, res) => {
  const { guideId } = req.body;
  const bookingId = req.params.id;
  try {
    const conn = await pool.getConnection();

    if (!guideId || guideId === 'unassign') {
      // Unassign Limit: Set guide_id to NULL and status to confirmed (or keeps current status aside from assigned)
      await conn.execute(
        'UPDATE bookings SET guide_id = NULL, status = ? WHERE id = ?',
        ['confirmed', bookingId]
      );
    } else {
      // Assign Guide
      await conn.execute(
        'UPDATE bookings SET guide_id = ?, status = ? WHERE id = ?',
        [guideId, 'assigned', bookingId]
      );

      // Fetch details for email notification
      const [rows] = await conn.execute(`
        SELECT b.booking_date, b.guests,
               u.email, u.full_name,
               t.title,
               g.name as guide_name, g.contact as guide_contact, g.specialty as guide_specialty,
               g.languages as guide_languages, g.experience_years as guide_experience, g.image_url as guide_image
        FROM bookings b
        JOIN users u ON b.user_id = u.id
        JOIN tours t ON b.tour_id = t.id
        JOIN guides g ON g.id = ? 
        WHERE b.id = ?
    `, [guideId, bookingId]);

      if (rows.length > 0) {
        const data = rows[0];
        const booking = { booking_date: data.booking_date, guests: data.guests };
        const tour = { title: data.title };
        const user = { email: data.email, full_name: data.full_name };
        const guide = {
          name: data.guide_name,
          contact: data.guide_contact,
          specialty: data.guide_specialty,
          languages: data.guide_languages,
          experience_years: data.guide_experience,
          image_url: data.guide_image
        };

        // Fire and forget email
        if (typeof emailService !== 'undefined' && emailService.sendGuideAssignedEmail) {
          emailService.sendGuideAssignedEmail(booking, tour, guide, user)
            .catch(err => console.error('Failed to send guide assignment email:', err));
        }
      }
    }

    conn.release();
    res.json({ message: 'Guide updated successfully' });

  } catch (error) {
    console.error('Assign Guide error:', error);
    return res.status(500).json({ message: 'Failed to assign guide' });
  }
});

// Update Admin Profile (Email/Password)
router.put('/admin/profile', authenticateToken, verifyAdmin, async (req, res) => {
  const { email, password, newPassword } = req.body;

  if (!email) return res.status(400).json({ message: 'Email is required' });

  try {
    const conn = await pool.getConnection();
    try {
      // 1. Verify credentials (current password)
      const [rows] = await conn.execute('SELECT * FROM users WHERE id = ?', [req.user.userId]);
      if (rows.length === 0) return res.status(404).json({ message: 'User not found' });

      const admin = rows[0];
      // If updating password, require current password check
      if (newPassword || (email !== admin.email)) {
        if (!password) return res.status(400).json({ message: 'Current password required to change sensitive info' });
        const match = await bcrypt.compare(password, admin.password_hash);
        if (!match) return res.status(401).json({ message: 'Incorrect current password' });
      }

      // 2. Update
      let query = 'UPDATE users SET email = ?';
      let params = [email];

      if (newPassword) {
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        query += ', password_hash = ?';
        params.push(hashedPassword);
      }

      query += ' WHERE id = ?';
      params.push(req.user.userId);

      await conn.execute(query, params);

      res.json({ message: 'Admin profile updated successfully. Please re-login if you changed credentials.' });

    } catch (dbError) {
      if (dbError.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ message: 'Email already currently in use by another account.' });
      }
      throw dbError;
    } finally {
      conn.release();
    }

  } catch (error) {
    console.error('Update Admin Profile error:', error);
    res.status(500).json({ message: 'Failed to update admin profile' });
  }
});

// --- ADMIN MESSAGES & REVIEWS ---

// Get all messages
router.get('/admin/messages', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute('SELECT * FROM contact_messages ORDER BY created_at DESC');
    conn.release();
    res.json(rows);
  } catch (error) {
    console.error('Admin Messages error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// Delete message
router.delete('/admin/messages/:id', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    await conn.execute('DELETE FROM contact_messages WHERE id = ?', [req.params.id]);
    conn.release();
    res.json({ message: 'Message deleted' });
  } catch (error) {
    console.error('Delete Message error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// Get all reviews (for admin)
router.get('/admin/reviews', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute(`
      SELECT r.*, u.full_name as user_name, t.title as tour_title
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      JOIN tours t ON r.tour_id = t.id
      ORDER BY r.created_at DESC
    `);
    conn.release();
    res.json(rows);
  } catch (error) {
    console.error('Admin Reviews error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// Delete review
router.delete('/admin/reviews/:id', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    await conn.execute('DELETE FROM reviews WHERE id = ?', [req.params.id]);
    conn.release();
    res.json({ message: 'Review deleted' });
  } catch (error) {
    console.error('Delete Review error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});


// --- GUIDE ROUTES (GOVERNMENT DEMO PHASE 2) ---

// Guide Registration (Separate from User Registration)
router.post('/guide/register', async (req, res) => {
  const { email, password, fullName, phone } = req.body;

  if (!email || !password || !fullName || !phone) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  try {
    const conn = await pool.getConnection();

    // Check if email exists
    const [existing] = await conn.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      conn.release();
      return res.status(409).json({ message: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // 1. Create User with role 'guide'
    const [userRes] = await conn.execute(
      'INSERT INTO users (full_name, email, password_hash, role, phone, created_at) VALUES (?, ?, ?, "guide", ?, NOW())',
      [fullName, email, passwordHash, phone]
    );
    const userId = userRes.insertId;

    // 2. Create Guide Entry linked to User
    await conn.execute(
      'INSERT INTO guides (name, contact, status, user_id, is_verified, created_at) VALUES (?, ?, "available", ?, 0, NOW())',
      [fullName, phone, userId]
    );

    conn.release();
    res.status(201).json({ message: 'Guide registered successfully. Please login to upload documents.' });

  } catch (error) {
    console.error('Guide Register error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// Get Guide Dashboard Data
router.get('/guide/dashboard', authenticateToken, async (req, res) => {
  if (req.user.role !== 'guide') return res.status(403).json({ message: 'Access denied' });

  try {
    const conn = await pool.getConnection();

    // Get Guide Details
    const [guideRows] = await conn.execute('SELECT * FROM guides WHERE user_id = ?', [req.user.userId]);
    if (guideRows.length === 0) {
      conn.release();
      return res.status(404).json({ message: 'Guide profile not found' });
    }
    const guide = guideRows[0];

    // Get Guide Documents
    const [docs] = await conn.execute('SELECT * FROM guide_documents WHERE guide_id = ?', [guide.id]);

    // Get Guide Portfolio
    const [portfolio] = await conn.execute('SELECT * FROM guide_portfolio WHERE guide_id = ? ORDER BY created_at DESC', [guide.id]);

    // Get Recent Assigned Bookings
    const [rawBookings] = await conn.execute(`
      SELECT b.*, t.title as joined_tour_title, u.full_name as user_name, u.phone as user_contact
      FROM bookings b
      LEFT JOIN tours t ON b.tour_id = t.id
      LEFT JOIN users u ON b.user_id = u.id
      WHERE b.guide_id = ?
      ORDER BY b.booking_date ASC
      LIMIT 10
    `, [guide.id]);
    const bookings = rawBookings.map(b => ({
      ...b,
      tour_title: resolveTourTitle(b.joined_tour_title || b.booked_tour_title, b.tour_id)
    }));

    conn.release();
    res.json({
      profile: guide,
      documents: docs,
      portfolio: portfolio,
      bookings: bookings
    });

  } catch (error) {
    console.error('Guide Dashboard error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// Upload Guide Document
// Note: In a real app we would use Multer middleware here. 
// For demo, we might mock the upload or use existing multer if configured.
// Assuming client sends a 'fileUrl' (maybe from a separate upload endpoint or simulated).
// Let's add a generic upload endpoint first if not exists, or just accept URL.
// We will accept 'fileUrl' in body for simplicity or add Multer later.
// Using existing 'upload' middleware defined above for simplicity
// Note: Existing middleware restricts to images. Ensure documents are uploaded as images for this demo.

// Generic File Upload Endpoint (authenticated)
router.post('/upload', authenticateToken, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
  res.json({ url: fileUrl });
});

router.post('/guide/documents', authenticateToken, async (req, res) => {
  const { documentType, fileUrl } = req.body; // Expects JSON with URL from /upload
  if (req.user.role !== 'guide') return res.status(403).json({ message: 'Access denied' });

  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute('SELECT id FROM guides WHERE user_id = ?', [req.user.userId]);
    if (rows.length === 0) return res.status(404).json({ message: 'Guide not found' });

    // Check if document of this type already exists for this guide and delete it (or clean up file)
    // Ideally we should delete the old file from disk too, but for now we just remove the DB record
    await conn.execute(
      'DELETE FROM guide_documents WHERE guide_id = ? AND document_type = ?',
      [rows[0].id, documentType]
    );

    await conn.execute(
      'INSERT INTO guide_documents (guide_id, document_type, file_url, status) VALUES (?, ?, ?, "pending")',
      [rows[0].id, documentType, fileUrl]
    );
    conn.release();
    res.json({ message: 'Document uploaded' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/guide/portfolio', authenticateToken, async (req, res) => {
  const { imageUrl, caption } = req.body;
  if (req.user.role !== 'guide') return res.status(403).json({ message: 'Access denied' });

  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute('SELECT id FROM guides WHERE user_id = ?', [req.user.userId]);

    await conn.execute(
      'INSERT INTO guide_portfolio (guide_id, image_url, caption) VALUES (?, ?, ?)',
      [rows[0].id, imageUrl, caption || '']
    );
    conn.release();
    res.json({ message: 'Portfolio image added' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update Guide Status (only verified guides may activate public availability)
router.put('/guide/status', authenticateToken, async (req, res) => {
  const { status } = req.body;
  if (req.user.role !== 'guide') return res.status(403).json({ message: 'Access denied' });

  let conn = null;
  try {
    conn = await pool.getConnection();
    const [gRows] = await conn.execute('SELECT id, is_verified FROM guides WHERE user_id = ?', [req.user.userId]);
    if (gRows.length === 0) return res.status(404).json({ message: 'Guide profile not found' });
    if (Number(gRows[0].is_verified) !== 1 && String(status).toLowerCase() === 'available') {
      return res.status(403).json({ message: 'Your guide profile must be verified by an Administrator before activating live availability.' });
    }
    await conn.execute('UPDATE guides SET status = ? WHERE user_id = ?', [status, req.user.userId]);
    res.json({ message: `Status updated to ${status}` });
  } catch (error) {
    console.error('Update Status error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  } finally {
    if (conn) conn.release();
  }
});

router.delete('/guide/portfolio/:id', authenticateToken, async (req, res) => {
  if (req.user.role !== 'guide') return res.status(403).json({ message: 'Access denied' });
  const imageId = req.params.id;
  console.log('Delete Portfolio Request:', { userId: req.user.userId, imageId }); // DEBUG

  try {
    const conn = await pool.getConnection();
    // Verify ownership
    const [rows] = await conn.execute(
      'SELECT gp.id FROM guide_portfolio gp JOIN guides g ON gp.guide_id = g.id WHERE gp.id = ? AND g.user_id = ?',
      [imageId, req.user.userId]
    );
    console.log('Ownership Check Rows:', rows); // DEBUG

    if (rows.length === 0) {
      conn.release();
      console.log('Image not found or access denied for user', req.user.userId); // DEBUG
      return res.status(404).json({ message: 'Image not found or access denied' });
    }

    await conn.execute('DELETE FROM guide_portfolio WHERE id = ?', [imageId]);
    conn.release();
    res.json({ message: 'Image deleted' });
  } catch (error) {
    console.error('Delete Portfolio error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// Update Guide Profile
router.put('/guide/profile', authenticateToken, async (req, res) => {
  const { name, contact, bio, languages, experience_years, specialty } = req.body;

  if (req.user.role !== 'guide') return res.status(403).json({ message: 'Access denied' });

  try {
    const conn = await pool.getConnection();

    // Update Guide Details
    await conn.execute(
      `UPDATE guides 
       SET name = ?, contact = ?, bio = ?, languages = ?, experience_years = ?, specialty = ? 
       WHERE user_id = ?`,
      [name, contact, bio, languages, experience_years, specialty, req.user.userId]
    );
    conn.release();
    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    console.error('Update Profile error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// Get Full Guide Details for Admin
router.get('/admin/guides/:id', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });

  try {
    const conn = await pool.getConnection();
    const [guideRows] = await conn.execute(`
      SELECT g.*, u.email 
      FROM guides g 
      LEFT JOIN users u ON g.user_id = u.id 
      WHERE g.id = ?
    `, [req.params.id]);

    if (guideRows.length === 0) {
      conn.release();
      return res.status(404).json({ message: 'Guide not found' });
    }
    const guide = guideRows[0];

    // Get Documents
    const [documents] = await conn.execute('SELECT * FROM guide_documents WHERE guide_id = ?', [guide.id]);

    // Get Portfolio
    const [portfolio] = await conn.execute('SELECT * FROM guide_portfolio WHERE guide_id = ? ORDER BY created_at DESC', [guide.id]);

    conn.release();

    res.json({
      profile: guide,
      documents,
      portfolio
    });

  } catch (error) {
    console.error('Fetch Guide Details error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});

// Verify/Reject Guide
// Verify/Reject Guide
router.put('/admin/guides/:id/verify', authenticateToken, async (req, res) => {
  const guideId = req.params.id;
  console.log('VERIFY HIT - ID:', guideId, 'Body:', req.body);

  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
  if (!guideId) return res.status(400).json({ message: 'Guide ID required' });

  const { status, rejectionReason } = req.body; // status: 'verified' | 'rejected'
  const isVerified = status === 'verified' ? 1 : 0;
  const reason = status === 'rejected' ? (rejectionReason || null) : null;

  try {
    const conn = await pool.getConnection();

    // Explicitly cast to string
    const guideIdString = String(guideId);

    await conn.execute(
      'UPDATE guides SET is_verified = ?, rejection_reason = ? WHERE id = ?',
      [isVerified, reason, guideIdString]
    );

    conn.release();
    res.json({ message: `Guide ${status === 'verified' ? 'verified' : 'rejected'} successfully` });

  } catch (error) {
    console.error('Verify Guide error:', error);
    return res.status(500).json({ message: 'Database operation failed. Please try again.' });
  }
});


const { buildSmartGoaItinerary } = require('./itineraryEngine');

// --- AI ITINERARY PLANNER ROUTE ---
router.post('/ai/plan-itinerary', async (req, res) => {
  const { days, budget, interests, regionPreference, travelStyle, variation, excludePlaces } = req.body;
  if (!days || !budget) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  try {
    let destinations = [];
    let activeVendors = [];
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute('SELECT id, name, region, category, description FROM destinations LIMIT 40');
      destinations = rows || [];
      const [vendors] = await conn.execute(
        "SELECT id, title, type, location, taluka, description, price_range FROM vendor_listings WHERE status = 'Active' LIMIT 30"
      );
      activeVendors = vendors || [];
    } catch (dbErr) {
      console.warn('[AI Planner DB Notice]: Database query failed, continuing with curated Goa catalog:', dbErr.message);
    } finally {
      if (conn) conn.release();
    }

    // If Gemini API Key is provided, call Google Gemini to plan the itinerary
    if (process.env.GEMINI_API_KEY) {
      try {
        const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
        const prompt = `Create a detailed ${days}-day itinerary for a trip to Goa.
Total Budget: ₹${String(budget).replace(/[^\d]/g, '') || budget} INR
Preferred Region: ${regionPreference || 'Balanced Goa'}
Travel Style: ${travelStyle || 'Balanced'}
Interests: ${interests || 'Beaches, Local Goan Food, Heritage'}
Places to avoid repeating: ${Array.isArray(excludePlaces) ? excludePlaces.join(', ') : 'None'}

Strict planning rules:
1. Do NOT repeat any place across days. Every morning, lunch, sunset, and evening stop must be unique.
2. Group each day geographically (e.g., North Coast together, Panjim & Old Goa together, South Coast together, Hinterland/Waterfalls together) so the traveler does not backtrack across Goa in one day.
3. Estimate realistic INR (₹) budgets per stop matching the user's total budget and realistic corridor distances.
4. Prioritize real website places and verified local Goan businesses listed below (use their exact id and placeCategory):
Destinations: ${JSON.stringify(destinations)}
Local Businesses & Stays: ${JSON.stringify(activeVendors)}
Valid placeCategory values: "beach", "temple", "church", "waterfall", "culture", "authentic", "nightlife", "hidden-gem", "vendor", "homestay".
Format the output as JSON matching the schema.`;

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${process.env.GEMINI_API_KEY}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: prompt
                    }
                  ]
                }
              ],
              generationConfig: {
                responseMimeType: "application/json",
                responseSchema: {
                  type: "OBJECT",
                  properties: {
                    itinerary: {
                      type: "ARRAY",
                      items: {
                        type: "OBJECT",
                        properties: {
                          day: { type: "INTEGER" },
                          title: { type: "STRING" },
                          activities: {
                            type: "ARRAY",
                            items: {
                              type: "OBJECT",
                              properties: {
                                time: { type: "STRING" },
                                place: { type: "STRING" },
                                description: { type: "STRING" },
                                budget: { type: "STRING" },
                                distance: { type: "STRING" },
                                type: { type: "STRING", enum: ["internal", "external"] },
                                placeId: { type: "STRING" },
                                placeCategory: { type: "STRING" }
                              },
                              required: ["time", "place", "description", "budget", "distance", "type"]
                            }
                          }
                        },
                        required: ["day", "title", "activities"]
                      }
                    }
                  },
                  required: ["itinerary"]
                }
              }
            })
          }
        );

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`Gemini API failed: ${response.statusText} - ${errText}`);
        }

        const result = await response.json();
        if (result.candidates && result.candidates[0] && result.candidates[0].content && result.candidates[0].content.parts[0]) {
          const generatedData = JSON.parse(result.candidates[0].content.parts[0].text);
          if (Array.isArray(generatedData.itinerary) && generatedData.itinerary.length > 0) {
            return res.json({
              itinerary: generatedData.itinerary,
              message: 'Trip itinerary generated in real-time by Gemini AI!'
            });
          }
        }
      } catch (geminiError) {
        console.error('Gemini API error, using smart geo-clustered Goa planner:', geminiError.message);
      }
    }

    const itinerary = buildSmartGoaItinerary({
      days,
      budgetAmount: budget,
      interestsInput: interests,
      regionPreference,
      travelStyle,
      variation,
      excludePlaces,
      activeVendors
    });

    return res.json({
      itinerary,
      message: 'Geo-clustered Goa itinerary tailored to your region, interests, and INR budget.'
    });
  } catch (error) {
    console.error('AI Planner error:', error);
    return res.status(500).json({ message: 'Failed to generate itinerary. Please try again.' });
  }
});

    // --- CUSTOMER CUSTOM ITINERARY ARRANGEMENT REQUEST ---
    const itineraryRequestsMemoryStore = [];

    router.post('/ai/request-arrangement', async (req, res) => {
      const { name, email, phone, startDate, travelers, days, budget, interests, notes, itinerary } = req.body;

      if (!name || !email || !phone || !Array.isArray(itinerary) || itinerary.length === 0) {
        return res.status(400).json({ message: 'Name, email, phone, and a generated itinerary are required.' });
      }

      const requestId = `ITN-${Date.now().toString().slice(-6)}`;
      const travelerCount = parseInt(travelers, 10) || 1;
      const dayCount = parseInt(days, 10) || itinerary.length;

      const formattedDays = itinerary.map(day => {
        const acts = (day.activities || [])
          .map(a => `  - ${a.time || ''}: ${a.place || ''} [${a.budget || 'N/A'} | ${a.distance || 'N/A'}]\n    ${a.description || ''}`)
          .join('\n');
        return `${day.title || `Day ${day.day}`}\n${acts}`;
      }).join('\n\n');

      const formattedSummary = [
        `Request ID: ${requestId}`,
        `Travelers: ${travelerCount} | Duration: ${dayCount} Days | Budget: ${budget || 'Flexible'}`,
        startDate ? `Preferred Start Date: ${startDate}` : null,
        interests ? `Interests: ${interests}` : null,
        notes ? `Customer Needs / Notes: ${notes}` : null,
        '',
        '--- Requested Itinerary ---',
        formattedDays
      ].filter(Boolean).join('\n');

      const record = {
        request_id: requestId,
        customer_name: name,
        customer_email: email,
        customer_phone: phone,
        start_date: startDate || null,
        travelers: travelerCount,
        days: dayCount,
        budget: budget || '',
        interests: interests || '',
        notes: notes || '',
        itinerary,
        status: 'Pending Review',
        created_at: new Date().toISOString()
      };

      let conn = null;
      try {
        conn = await pool.getConnection();
        await conn.execute(`
      CREATE TABLE IF NOT EXISTS itinerary_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        request_id VARCHAR(50) NOT NULL UNIQUE,
        customer_name VARCHAR(255) NOT NULL,
        customer_email VARCHAR(255) NOT NULL,
        customer_phone VARCHAR(50) NOT NULL,
        start_date VARCHAR(50) DEFAULT NULL,
        travelers INT DEFAULT 1,
        days INT DEFAULT 1,
        budget VARCHAR(100) DEFAULT NULL,
        interests VARCHAR(500) DEFAULT NULL,
        notes TEXT,
        itinerary_json LONGTEXT NOT NULL,
        status VARCHAR(50) DEFAULT 'Pending Review',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        await conn.execute(
          `INSERT INTO itinerary_requests (request_id, customer_name, customer_email, customer_phone, start_date, travelers, days, budget, interests, notes, itinerary_json, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [requestId, name, email, phone, startDate || null, travelerCount, dayCount, budget || '', interests || '', notes || '', JSON.stringify(itinerary), 'Pending Review']
        );

        await conn.execute(
          `INSERT INTO contact_messages (name, email, phone, subject, message, created_at)
       VALUES (?, ?, ?, ?, ?, NOW())`,
          [name, email, phone, `Trip Arrangement (${requestId})`, formattedSummary]
        );
      } catch (dbErr) {
        console.warn('[Itinerary Request DB Notice]: Saved to memory fallback:', dbErr.message);
        itineraryRequestsMemoryStore.unshift(record);
      } finally {
        if (conn) conn.release();
      }

      emailService.sendItineraryRequestEmail({
        requestId,
        name,
        email,
        phone,
        startDate,
        travelers: travelerCount,
        days: dayCount,
        budget,
        interests,
        notes,
        itinerary
      }).catch(err => console.error('Itinerary request email error:', err.message));

      const webhookUrl = process.env.N8N_CONTACT_WEBHOOK_URL || process.env.N8N_WEBHOOK_URL;
      if (webhookUrl) {
        axios.post(webhookUrl, {
          event: 'itinerary_arrangement_requested',
          data: record
        }).catch(err => console.error('[n8n Webhook Error]:', err.message));
      }

      res.status(201).json({
        success: true,
        requestId,
        message: `Itinerary submitted (${requestId})! Our team will arrange your trip and contact you shortly.`
      });
    });

    router.get('/admin/itinerary-requests', authenticateToken, verifyAdmin, async (req, res) => {
      let conn = null;
      try {
        conn = await pool.getConnection();
        await conn.execute(`
      CREATE TABLE IF NOT EXISTS itinerary_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        request_id VARCHAR(50) NOT NULL UNIQUE,
        customer_name VARCHAR(255) NOT NULL,
        customer_email VARCHAR(255) NOT NULL,
        customer_phone VARCHAR(50) NOT NULL,
        start_date VARCHAR(50) DEFAULT NULL,
        travelers INT DEFAULT 1,
        days INT DEFAULT 1,
        budget VARCHAR(100) DEFAULT NULL,
        interests VARCHAR(500) DEFAULT NULL,
        notes TEXT,
        itinerary_json LONGTEXT NOT NULL,
        status VARCHAR(50) DEFAULT 'Pending Review',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
        const [rows] = await conn.execute('SELECT * FROM itinerary_requests ORDER BY created_at DESC');
        res.json(rows);
      } catch (err) {
        console.warn('Fetch itinerary requests fallback:', err.message);
        res.json(itineraryRequestsMemoryStore);
      } finally {
        if (conn) conn.release();
      }
    });

    router.put('/admin/itinerary-requests/:id/status', authenticateToken, verifyAdmin, async (req, res) => {
      const { id } = req.params;
      const { status } = req.body;
      if (!status) return res.status(400).json({ message: 'Status is required' });
      let conn = null;
      try {
        conn = await pool.getConnection();
        await conn.execute('UPDATE itinerary_requests SET status = ? WHERE id = ? OR request_id = ?', [status, id, id]);
        res.json({ success: true, message: 'Status updated' });
      } catch (err) {
        res.status(500).json({ message: 'Failed to update status' });
      } finally {
        if (conn) conn.release();
      }
    });

    // --- REAL-TIME AI CHATBOT ROUTE ---
    router.post('/chatbot/query', async (req, res) => {
      const { message, history } = req.body;
      if (!message) {
        return res.status(400).json({ message: 'Message is required' });
      }

      try {
        // 1. Retrieve real-time data from database
        let tours = [];
        let destinations = [];
        let events = [];
        let conn = null;
        try {
          conn = await pool.getConnection();
          const [tRows] = await conn.execute('SELECT id, title, price, category, rating FROM tours LIMIT 10');
          tours = tRows;
          const [dRows] = await conn.execute('SELECT id, name, region, category FROM destinations LIMIT 15');
          destinations = dRows;
          const [eRows] = await conn.execute('SELECT title, start_date AS date, location FROM events LIMIT 5');
          events = eRows;
        } catch (dbErr) {
          console.log('Database query warning in chatbot route:', dbErr.message);
        } finally {
          if (conn) conn.release();
        }

        // 2. Fetch live web search / local business info from OpenWebNinja (RapidAPI) if message asks for local places
        let liveSearchResult = '';
        if (process.env.RAPIDAPI_KEY && (message.toLowerCase().includes('casino') || message.toLowerCase().includes('restaurant') || message.toLowerCase().includes('shack') || message.toLowerCase().includes('bar') || message.toLowerCase().includes('hotel') || message.toLowerCase().includes('club') || message.toLowerCase().includes('rent') || message.toLowerCase().includes('beach'))) {
          try {
            const searchRes = await fetch(`https://api.openwebninja.com/local-business-data/search-local-businesses?query=${encodeURIComponent(message + ' Goa')}&limit=3`, {
              headers: { 'x-api-key': process.env.RAPIDAPI_KEY }
            });
            if (searchRes.ok) {
              const searchData = await searchRes.json();
              if (searchData && searchData.data) {
                liveSearchResult = JSON.stringify(searchData.data.map(b => ({
                  name: b.name,
                  address: b.address,
                  rating: b.rating,
                  phone: b.phone_number,
                  website: b.website
                })));
              }
            }
          } catch (err) {
            console.log('OpenWebNinja live search skipped/failed:', err.message);
          }
        }

        // 3. Try Gemini API first if configured
        let botReply = '';
        let isRealtimeAI = false;

        if (process.env.GEMINI_API_KEY) {
          try {
            const systemContext = `You are SushegaadGoa's real-time AI Travel Assistant. You provide friendly, accurate, and up-to-date travel help for Goa.
CURRENT LIVE DATABASE DATA:
- Active Tours: ${JSON.stringify(tours)}
- Top Destinations: ${JSON.stringify(destinations)}
- Upcoming Events: ${JSON.stringify(events)}
${liveSearchResult ? `- Live Local Business Search Results: ${liveSearchResult}` : ''}

Instructions:
- Use the live data above whenever answering questions about tours, destinations, events, or local spots in Goa.
- Mention actual prices, real place names, and accurate details from the live database or live search.
- Keep answers concise, helpful, clear, and well-formatted with markdown lists/bullet points.
- DO NOT use text emojis in your answer. Keep formatting clean and professional.`;

            const geminiRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  contents: [
                    {
                      role: 'user',
                      parts: [{ text: `${systemContext}\n\nUser Question: ${message}` }]
                    }
                  ]
                })
              }
            );

            if (geminiRes.ok) {
              const gData = await geminiRes.json();
              if (gData.candidates && gData.candidates[0] && gData.candidates[0].content && gData.candidates[0].content.parts[0]) {
                botReply = gData.candidates[0].content.parts[0].text;
                isRealtimeAI = true;
              }
            }
          } catch (gErr) {
            console.error('Gemini call error:', gErr);
          }
        }

        // 4. Dynamic Intelligent Fallback Engine using Real DB Data
        if (!botReply) {
          const lowerMsg = message.toLowerCase();
          if (lowerMsg.includes('tour') || lowerMsg.includes('package') || lowerMsg.includes('trip')) {
            const tourList = tours.length > 0
              ? tours.map(t => `• **${t.title}** (${t.category}) - ₹${t.price} [Rating: ${t.rating || '4.8'}/5]`).join('\n')
              : '• **South Goa Grand Island Snorkeling Tour** - ₹2,499\n• **Dudhsagar Waterfall & Spice Plantation Safari** - ₹1,850\n• **Panaji Latin Quarter Fontainhas Heritage Walk** - ₹799';
            botReply = `Here are live active tour packages in Goa from our database:\n\n${tourList}\n\nYou can book any of these directly on our Tours page!`;
          } else if (lowerMsg.includes('event') || lowerMsg.includes('festival') || lowerMsg.includes('nightlife')) {
            const eventList = events.length > 0
              ? events.map(e => `• **${e.title}** on ${e.date ? new Date(e.date).toLocaleDateString() : 'Upcoming'} at ${e.location}`).join('\n')
              : '• **Sunburn Sunset Beach Party** - Vagator Beach\n• **Baga Shack Night & DJ Session** - Baga Beach\n• **Panaji Latin Quarter Heritage Walk** - Fontainhas';
            botReply = `Here are the latest live upcoming events and nightlife highlights in Goa:\n\n${eventList}\n\nCheck out our Events Calendar page for tickets and schedules!`;
          } else if (lowerMsg.includes('rent') || lowerMsg.includes('scooter') || lowerMsg.includes('bike') || lowerMsg.includes('car')) {
            botReply = `Our live scooter & car rental fleet is available with 24/7 hub pickup across MOPA Airport, Dabolim Airport, Thivim, Panjim, and Calangute:\n\n• **Honda Activa 6G** - ₹450/day\n• **Yamaha Fascino 125** - ₹500/day\n• **Royal Enfield Classic 350** - ₹1,100/day\n• **Mahindra Thar 4x4 Convertible** - ₹3,800/day\n\nAll rentals come with yellow commercial permit plates and free helmets. Book on our Rentals page!`;
          } else if (lowerMsg.includes('beach') || lowerMsg.includes('place') || lowerMsg.includes('destination')) {
            const destList = destinations.length > 0
              ? destinations.slice(0, 5).map(d => `• **${d.name}** (${d.region}) - ${d.category}`).join('\n')
              : '• **Palolem Beach** (South Goa) - Pristine Beach\n• **Baga Beach** (North Goa) - Nightlife & Water Sports\n• **Anjuna Beach** (North Goa) - Flea Market & Sunset Cliffs\n• **Agonda Beach** (South Goa) - Tranquil Cove';
            botReply = `Here are top real-time Goa destinations from our database:\n\n${destList}\n\nVisit our Destinations page to explore maps and details for each spot!`;
          } else {
            botReply = `Thank you for reaching out! As your real-time Goa travel assistant, I can help you with:\n\n• **Tours & Experiences**: Real-time prices & packages\n• **Scooter & Car Rentals**: Live availability & airport pickup\n• **Beaches & Destinations**: Region guides & local spots\n• **Live Events & Nightlife**: Upcoming parties & festivals\n\nWhat would you like to explore?`;
          }
        }

        res.json({
          reply: botReply,
          timestamp: new Date(),
          isRealtime: true,
          realtimeData: {
            toursCount: tours.length,
            destinationsCount: destinations.length,
            eventsCount: events.length
          }
        });
      } catch (err) {
        console.error('Chatbot endpoint error:', err);
        res.status(500).json({ message: 'Internal server error processing chatbot query' });
      }
    });

    // --- EVENTS MANAGEMENT ROUTES ---
    router.get('/events/live', async (req, res) => {
      try {
        const conn = await pool.getConnection();
        const [events] = await conn.execute(
          'SELECT * FROM events WHERE status = "published" AND (end_date >= NOW() OR (end_date IS NULL AND start_date >= DATE_SUB(NOW(), INTERVAL 1 DAY))) ORDER BY start_date ASC LIMIT 10'
        );
        conn.release();
        res.json(events);
      } catch (error) {
        console.error('Fetch live events error:', error);
        return res.status(500).json({ message: 'Database operation failed. Please try again.' });
      }
    });

    router.get('/events', async (req, res) => {
      const { upcoming } = req.query;
      try {
        const conn = await pool.getConnection();
        let query = 'SELECT * FROM events';

        if (upcoming === 'true') {
          query += ' WHERE status = "published" AND (end_date >= NOW() OR (end_date IS NULL AND start_date >= DATE_SUB(NOW(), INTERVAL 1 DAY)))';
        }

        query += ' ORDER BY start_date DESC';
        const [events] = await conn.execute(query);
        conn.release();
        res.json(events);
      } catch (error) {
        console.error('Fetch all events error:', error);
        return res.status(500).json({ message: 'Database operation failed. Please try again.' });
      }
    });

    router.post('/events', authenticateToken, verifyAdmin, async (req, res) => {
      const { title, description, start_date, end_date, location, image_url, category, price, source, status } = req.body;
      if (!title || !start_date) {
        return res.status(400).json({ message: 'Title and start date are required' });
      }

      try {
        const conn = await pool.getConnection();
        const [result] = await conn.execute(
          'INSERT INTO events (title, description, start_date, end_date, location, image_url, category, price, source, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [title, description || null, start_date, end_date || null, location || null, image_url || null, category || null, price || null, source || 'manual', status || 'published']
        );
        conn.release();
        res.status(201).json({ message: 'Event created successfully', id: result.insertId });
      } catch (error) {
        console.error('Create event error:', error);
        return res.status(500).json({ message: 'Failed to create event' });
      }
    });

    router.put('/events/:id', authenticateToken, verifyAdmin, async (req, res) => {
      const { id } = req.params;
      const { title, description, start_date, end_date, location, image_url, category, price, status } = req.body;

      try {
        const conn = await pool.getConnection();
        await conn.execute(
          'UPDATE events SET title=?, description=?, start_date=?, end_date=?, location=?, image_url=?, category=?, price=?, status=? WHERE id=?',
          [title, description, start_date, end_date, location, image_url, category, price, status, id]
        );
        conn.release();
        res.json({ message: 'Event updated successfully' });
      } catch (error) {
        console.error('Update event error:', error);
        return res.status(500).json({ message: 'Failed to update event' });
      }
    });

    router.delete('/events/:id', authenticateToken, verifyAdmin, async (req, res) => {
      const { id } = req.params;
      try {
        const conn = await pool.getConnection();
        await conn.execute('DELETE FROM events WHERE id=?', [id]);
        conn.release();
        res.json({ message: 'Event deleted successfully' });
      } catch (error) {
        console.error('Delete event error:', error);
        return res.status(500).json({ message: 'Failed to delete event' });
      }
    });

    router.post('/events/sync', authenticateToken, verifyAdmin, async (req, res) => {
      const apiKey = process.env.TICKETMASTER_API_KEY;
      let syncedCount = 0;

      try {
        // 1. Attempt to fetch real-time events from Ticketmaster API
        let ticketmasterEvents = [];
        try {
          const response = await fetch(
            `https://app.ticketmaster.com/discovery/v2/events.json?apikey=${apiKey}&keyword=Goa`
          );
          if (response.ok) {
            const data = await response.json();
            if (data._embedded && data._embedded.events) {
              ticketmasterEvents = data._embedded.events;
            }
          }
        } catch (apiErr) {
          console.error('Ticketmaster API fetch failed, using fallback:', apiErr.message);
        }

        const conn = await pool.getConnection();

        // 2. If Ticketmaster returns empty, load a rich database of actual Goan upcoming events
        if (ticketmasterEvents.length === 0) {
          const today = new Date();

          const fallbackEvents = [
            {
              title: 'Sunburn Festival Goa',
              description: 'Asia\'s premier electronic dance music festival featuring world-renowned DJs, massive stage designs, and electric vibes on the coast of Vagator.',
              start_date: new Date(today.getTime() + 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + ' 16:00:00', // 10 days from now
              end_date: new Date(today.getTime() + 13 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + ' 22:00:00',
              location: 'Vagator Beach, North Goa',
              image_url: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&q=80',
              category: 'Music',
              price: '₹3000 - ₹8000',
              source: 'realtime_sync'
            },
            {
              title: 'Goa Carnival 2026',
              description: 'A vibrant celebration of music, dance, and culture. Featuring colorful floats, street parades, traditional Goan food, and masks across major towns.',
              start_date: new Date(today.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + ' 10:00:00', // 2 days from now
              end_date: new Date(today.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + ' 20:00:00',
              location: 'Panaji Promenade, Goa',
              image_url: 'https://images.unsplash.com/photo-1533174072545-e8d4aa97edf9?auto=format&fit=crop&q=80',
              category: 'Cultural',
              price: 'Free Entry',
              source: 'realtime_sync'
            },
            {
              title: 'Anjuna Wednesday Flea Market Party',
              description: 'Browse through local handicrafts, clothing, spices, and musical instruments, while enjoying live acoustic performances and tasty street eats near Anjuna Beach.',
              start_date: new Date(today.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + ' 09:00:00', // 5 days from now
              end_date: new Date(today.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + ' 18:00:00',
              location: 'Anjuna Beach, North Goa',
              image_url: 'https://images.unsplash.com/photo-1520156473893-b422b96b250d?auto=format&fit=crop&q=80',
              category: 'Nightlife',
              price: 'Free Entry',
              source: 'realtime_sync'
            },
            {
              title: 'Silent Noise Club Night',
              description: 'Unique silent disco clubbing experience. Wear wireless headphones, switch between multiple live DJs playing EDM, Rock, and Hip-hop overlooking Palolem Beach.',
              start_date: new Date(today.getTime() + 4 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + ' 21:00:00', // 4 days from now
              end_date: new Date(today.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + ' 03:00:00',
              location: 'Palolem Beach, South Goa',
              image_url: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&q=80',
              category: 'Music',
              price: '₹1200 - ₹2000',
              source: 'realtime_sync'
            },
            {
              title: 'Goa Food & Cultural Festival',
              description: 'Savor traditional Goan fish curries, vindaloos, and feni-cocktails prepared by local culinary masters, paired with Goan folk performances.',
              start_date: new Date(today.getTime() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + ' 11:00:00', // 15 days from now
              end_date: new Date(today.getTime() + 18 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + ' 23:00:00',
              location: 'Miramar Beach, Panaji',
              image_url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&q=80',
              category: 'Food',
              price: 'Free Entry (Pay for Food)',
              source: 'realtime_sync'
            }
          ];

          for (const ev of fallbackEvents) {
            // Check if event already exists to avoid duplicate entries
            const [existing] = await conn.execute('SELECT id FROM events WHERE title = ? AND DATE(start_date) = DATE(?)', [ev.title, ev.start_date]);
            if (existing.length === 0) {
              await conn.execute(
                'INSERT INTO events (title, description, start_date, end_date, location, image_url, category, price, source, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, "published")',
                [ev.title, ev.description, ev.start_date, ev.end_date, ev.location, ev.image_url, ev.category, ev.price, ev.source]
              );
              syncedCount++;
            }
          }
        } else {
          // 3. Process Ticketmaster events
          for (const item of ticketmasterEvents) {
            const title = item.name;
            const description = item.info || item.description || 'An exciting event in Goa synced from Ticketmaster.';
            const start_date = item.dates.start.localDate + ' ' + (item.dates.start.localTime || '00:00:00');
            const end_date = item.dates.end ? (item.dates.end.localDate + ' ' + (item.dates.end.localTime || '00:00:00')) : null;
            const location = item._embedded && item._embedded.venues ? item._embedded.venues[0].name + ', Goa' : 'Goa';
            const image_url = item.images && item.images[0] ? item.images[0].url : '';
            const category = item.classifications && item.classifications[0] ? item.classifications[0].segment.name : 'Music';
            const price = item.priceRanges ? `${item.priceRanges[0].min} - ${item.priceRanges[0].max} ${item.priceRanges[0].currency}` : 'TBA';
            const external_id = item.id;

            const [existing] = await conn.execute('SELECT id FROM events WHERE title = ? AND DATE(start_date) = DATE(?)', [title, start_date]);
            if (existing.length === 0) {
              await conn.execute(
                'INSERT INTO events (title, description, start_date, end_date, location, image_url, category, price, source, external_id, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, "published")',
                [title, description, start_date, end_date, location, image_url, category, price, 'ticketmaster', external_id]
              );
              syncedCount++;
            }
          }
        }

        conn.release();
        res.json({
          success: true,
          message: `Synced successfully! Added ${syncedCount} new events.`
        });
      } catch (error) {
        console.error('Events Sync error:', error);
        res.status(500).json({ message: 'Failed to sync events' });
      }
    });


    // Cancel Booking Endpoint (Protected + Ownership Verified)
    router.post('/bookings/:id/cancel', authenticateToken, async (req, res) => {
      try {
        const { id } = req.params;
        const conn = await pool.getConnection();
        const [rows] = await conn.execute('SELECT user_id FROM bookings WHERE id = ?', [id]);
        if (rows.length === 0) {
          conn.release();
          return res.status(404).json({ message: 'Booking not found' });
        }
        if (req.user.role !== 'admin' && rows[0].user_id !== req.user.userId) {
          conn.release();
          return res.status(403).json({ message: 'Unauthorized to cancel this booking' });
        }
        await conn.execute('UPDATE bookings SET status = ? WHERE id = ?', ['cancelled', id]);
        conn.release();

        const bookingIndex = bookingsMemoryStore.findIndex(b => String(b.id) === String(id));
        if (bookingIndex !== -1) {
          bookingsMemoryStore[bookingIndex].status = 'cancelled';
          if (typeof saveFallbackData === 'function') saveFallbackData();
        }

        res.json({ message: 'Booking cancelled successfully' });
      } catch (error) {
        console.error('Cancel booking error:', error.message);
        return res.status(500).json({ message: 'Failed to cancel booking' });
      }
    });

    // Deprecated mock payment endpoints — redirect clients to verified /api/payments/checkout & verify-order
    router.post('/payment/create-order', authenticateToken, async (req, res) => {
      return res.status(410).json({ message: 'Deprecated endpoint. Use /api/payments/checkout for verified Razorpay orders.' });
    });

    router.post('/payment/verify', authenticateToken, async (req, res) => {
      return res.status(410).json({ message: 'Deprecated unverified endpoint. Use /api/payments/verify-order with Razorpay signature.' });
    });

    // --- EVENTS ROUTES ---

    // Get all events
    router.get('/events', async (req, res) => {
      try {
        const conn = await pool.getConnection();
        // Fetch published events, sorted by date (nearest first)
        const [rows] = await conn.execute(`
            SELECT * FROM events 
            WHERE status = 'published' AND start_date >= DATE_SUB(NOW(), INTERVAL 1 DAY)
            ORDER BY start_date ASC
        `);
        conn.release();
        res.json(rows);
      } catch (error) {
        console.error('Get Events error:', error);
        return res.status(500).json({ message: 'Database operation failed. Please try again.' });
      }
    });

    // Get single event by ID
    router.get('/events/:id', async (req, res) => {
      try {
        const conn = await pool.getConnection();
        const [rows] = await conn.execute('SELECT * FROM events WHERE id = ?', [req.params.id]);
        conn.release();

        if (rows.length === 0) {
          return res.status(404).json({ message: 'Event not found' });
        }
        res.json(rows[0]);
      } catch (error) {
        console.error('Get Event error:', error);
        return res.status(500).json({ message: 'Database operation failed. Please try again.' });
      }
    });

    // Admin: Create Event
    router.post('/admin/events', authenticateToken, verifyAdmin, async (req, res) => {
      const { title, description, start_date, end_date, location, image_url, gallery_images, category, price, ticket_url, mood, highlights } = req.body;
      if (!title || !start_date || !location) {
        return res.status(400).json({ message: 'Title, Start Date, and Location are required' });
      }

      try {
        const conn = await pool.getConnection();
        // Ensure highlights is stored as JSON string if it's an array, or plain text
        const highlightsStr = Array.isArray(highlights) ? JSON.stringify(highlights) : highlights;
        const galleryStr = Array.isArray(gallery_images) ? JSON.stringify(gallery_images) : gallery_images;

        await conn.execute(
          `INSERT INTO events (title, description, start_date, end_date, location, image_url, gallery_images, category, price, ticket_url, mood, highlights, source, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', 'published')`,
          [title, description || '', start_date, end_date || null, location, image_url || '', galleryStr || '[]', category || 'Other', price || 'Free', ticket_url || '', mood || '', highlightsStr || '']
        );
        conn.release();
        res.status(201).json({ message: 'Event created successfully' });
      } catch (error) {
        console.error('Create Event error:', error);
        return res.status(500).json({ message: 'Database operation failed. Please try again.' });
      }
    });

    // Admin: Delete Event
    router.delete('/admin/events/:id', authenticateToken, verifyAdmin, async (req, res) => {
      try {
        const conn = await pool.getConnection();
        await conn.execute('DELETE FROM events WHERE id = ?', [req.params.id]);
        conn.release();
        res.json({ message: 'Event deleted successfully' });
      } catch (error) {
        console.error('Delete Event error:', error);
        return res.status(500).json({ message: 'Database operation failed. Please try again.' });
      }
    });

    // Admin: Sync Google Events via OpenWebNinja Direct API
    router.post('/admin/events/sync', authenticateToken, verifyAdmin, async (req, res) => {
      const apiKey = process.env.RAPIDAPI_KEY; // Using the same env var name for convenience, though it's a direct key now
      if (!apiKey) {
        return res.status(500).json({ message: 'RAPIDAPI_KEY (Direct API Key) is missing in .env file' });
      }

      try {
        const axios = require('axios');

        // Direct OpenWebNinja Endpoint
        // Confirmed via debug script that /search-events works with x-api-key
        const options = {
          method: 'GET',
          url: 'https://api.openwebninja.com/realtime-events-data/search-events',
          params: {
            query: 'Events in Goa',
            date: 'any',
            is_virtual: 'false',
            start: '0',
            timezone: 'Asia/Kolkata'
          },
          headers: {
            'x-api-key': apiKey
          }
        };

        const response = await axios.request(options);
        // Robustly handle data structure
        const eventsData = response.data.data || response.data.events || [];

        if (eventsData.length === 0) {
          console.log('No events found inside response keys:', Object.keys(response.data));
        }

        let addedCount = 0;
        const conn = await pool.getConnection();

        for (const event of eventsData) {
          // Map Fields
          const title = event.title || event.name || 'Untitled Event';
          const description = event.description || 'Event in Goa';

          // Parse Date
          let start_date = new Date();
          if (event.start_time) {
            start_date = new Date(event.start_time * 1000);
            if (isNaN(start_date.getTime())) start_date = new Date(event.start_time);
          } else if (event.date && event.date.start_date) {
            start_date = new Date(event.date.start_date);
          }

          const end_date = null;

          const venue = event.venue || {};
          const location = event.location || venue.full_address || venue.name || 'Goa, India';

          const image_url = event.thumbnail || event.image || '';
          const category = 'Other';

          const ticket_info = event.ticket_info || [];
          const price = ticket_info.length > 0 ? (ticket_info[0].cost || 'See Details') : 'See Details';
          const ticket_url = event.link || (ticket_info.length > 0 ? ticket_info[0].link : '') || '';

          const external_id = event.event_id || event.id || Math.random().toString(36).substring(7);

          // Upsert
          await conn.execute(
            `INSERT INTO events (title, description, start_date, end_date, location, image_url, category, price, ticket_url, source, external_id, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'google_events', ?, 'published')
                 ON DUPLICATE KEY UPDATE 
                 title = VALUES(title), description = VALUES(description), start_date = VALUES(start_date), 
                 location = VALUES(location), image_url = VALUES(image_url), ticket_url = VALUES(ticket_url)`,
            [title, description.substring(0, 500), start_date, end_date, location, image_url, category, price, ticket_url, external_id]
          );
          addedCount++;
        }

        conn.release();
        res.json({ message: `Sync successful! Processed ${eventsData.length} events.` });

      } catch (error) {
        console.error('API Sync error:', error);
        const msg = error.response ? JSON.stringify(error.response.data) : error.message;
        res.status(500).json({ message: 'Failed to sync with API', error: msg });
      }
    });

    // Curated high-res Unsplash images for dynamic assignment
    const hotelImages = [
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800',
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=800',
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=800',
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=800',
      'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?w=800'
    ];

    const restaurantImages = [
      'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800',
      'https://images.unsplash.com/photo-1552566626-52f8b828add9?w=800',
      'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800',
      'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800',
      'https://images.unsplash.com/photo-1559339352-11d035aa65de?w=800'
    ];

    const cafeImages = [
      'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800',
      'https://images.unsplash.com/photo-1498804103079-a6351b050096?w=800',
      'https://images.unsplash.com/photo-1445116572660-236099ec97a0?w=800',
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800',
      'https://images.unsplash.com/photo-1507133750040-4a8f57021571?w=800'
    ];

    const clubImages = [
      'https://images.unsplash.com/photo-1566737236500-c8ac43014a67?w=800',
      'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=800',
      'https://images.unsplash.com/photo-15145252531617a46d19cd819?w=800',
      'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800',
      'https://images.unsplash.com/photo-1574091826950-7d727a67970c?w=800'
    ];

    const beachShackImages = [
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800',
      'https://images.unsplash.com/photo-1506929562872-bb421503ef21?w=800',
      'https://images.unsplash.com/photo-1473116763269-255ea7657c61?w=800',
      'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=800',
      'https://images.unsplash.com/photo-1519046904884-53103b34b206?w=800'
    ];

    const casinoImages = [
      'https://images.unsplash.com/photo-1596838132731-3301c3fd4317?w=800',
      'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=800',
      'https://images.unsplash.com/photo-1570649236495-42fa5fe3c48b?w=800',
      'https://images.unsplash.com/photo-1606167668584-78701c57f13d?w=800'
    ];

    // Reviews pool for real-time places
    const reviewsPool = {
      Hotel: [
        { author: 'Vikram Mehta', rating: 5, comment: 'Exceptional hospitality. Clean rooms and beautiful views.' },
        { author: 'Sarah Connor', rating: 4, comment: 'Great location close to the beach. Friendly staff.' },
        { author: 'Rahul Deshmukh', rating: 5, comment: 'Premium stay experience. The pool area is magnificent!' }
      ],
      Restaurant: [
        { author: 'Elena Gilbert', rating: 5, comment: 'Phenomenal Goan seafood. The fish curry is out of this world!' },
        { author: 'Amit Sharma', rating: 4, comment: 'Wonderful dining experience. Try the bebinca for dessert.' },
        { author: 'Riya Sen', rating: 5, comment: 'Perfect ambiance for dinner. Prompt and polite service.' }
      ],
      Cafe: [
        { author: 'John Doe', rating: 5, comment: 'Best espresso in town! Very chill and productive environment.' },
        { author: 'Pooja Hegde', rating: 4, comment: 'Lovely croissants and matcha lattes. Beautiful interior design.' },
        { author: 'Sam Wilson', rating: 5, comment: 'Cozy place to relax. Good coffee, friendly hosts.' }
      ],
      Club: [
        { author: 'Dj Shadow', rating: 5, comment: 'Incredible acoustics and high-energy music. Best party in Goa!' },
        { author: 'Neha Kakkar', rating: 4, comment: 'Wild crowd and fantastic cocktails. The light show was amazing.' },
        { author: 'Steve Rogers', rating: 5, comment: 'Upscale venue. Highly secure and awesome cocktails.' }
      ],
      Casino: [
        { author: 'Tony Stark', rating: 5, comment: 'Thrilling experience. Excellent games, premium drinks, and live shows.' },
        { author: 'Bruce Wayne', rating: 5, comment: 'Upscale floating casino. The hospitality is top notch.' },
        { author: 'Diana Prince', rating: 4, comment: 'Very exciting atmosphere. Great entertainment options on board.' }
      ],
      Default: [
        { author: 'Sahil Sawant', rating: 5, comment: 'Amazing place! Strongly recommend visiting when in Goa.' },
        { author: 'Anjali R.', rating: 4, comment: 'Lovely ambiance and great staff. Very pleasant visit.' }
      ]
    };

    // GET Real-time places from Overpass API (with memory + DB caching & fallback)
    const realtimePlacesMemCache = new Map();
    const REALTIME_CACHE_TTL_MS = 15 * 60 * 1000;

    router.get('/realtime/places', async (req, res) => {
      const { category, region, search } = req.query;
      const cacheKey = String(category || 'all');
      const cached = realtimePlacesMemCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < REALTIME_CACHE_TTL_MS) {
        let hit = cached.data;
        if (region && region !== 'all') {
          hit = hit.filter(p => (p.region || '').toLowerCase() === String(region).toLowerCase());
        }
        if (search) {
          const q = String(search).toLowerCase();
          hit = hit.filter(p => (p.name || '').toLowerCase().includes(q) || (p.location || '').toLowerCase().includes(q));
        }
        return res.json(hit);
      }
      const axios = require('axios');

      const firstNames = ['Vikram', 'Sarah', 'Rahul', 'Elena', 'Amit', 'Riya', 'John', 'Pooja', 'Sam', 'Neha', 'Chris', 'Anita', 'Raj', 'Emma'];
      const lastNames = ['Mehta', 'Connor', 'Deshmukh', 'Gilbert', 'Sharma', 'Sen', 'Doe', 'Hegde', 'Wilson', 'Kakkar', 'Evans', 'Nair', 'Patel', 'Watson'];
      const reviewTexts = [
        'Amazing experience! Would definitely come back.',
        'Great place, friendly staff and lovely vibe.',
        'Absolutely loved it. Highly recommended for anyone visiting Goa.',
        'A bit crowded, but the service was excellent.',
        'Fantastic! Exceeded our expectations.',
        'Very good ambiance and reasonable prices.',
        'The best place in town! 5 stars all the way.',
        'Nice place, decent food/drinks and good music.',
        'Wonderful time here with friends.',
        'Perfect spot to relax and enjoy the evening.'
      ];

      const categoryMap = {
        hotels: ['node["tourism"="hotel"]', 'node["tourism"="guest_house"]', 'node["tourism"="resort"]', 'node["tourism"="hostel"]'],
        restaurants: ['node["amenity"="restaurant"]', 'node["amenity"="food_court"]'],
        cafes: ['node["amenity"="cafe"]'],
        clubs: ['node["amenity"="nightclub"]', 'node["amenity"="bar"]', 'node["amenity"="pub"]', 'node["restaurant"="beach_shack"]', 'node["beach_shack"="yes"]', 'node["bar"="yes"]'],
        casinos: ['node["amenity"="casino"]', 'node["leisure"="casino"]'],
        beaches: ['node["natural"="beach"]'],
        temples: ['node["amenity"="place_of_worship"]["religion"="hindu"]'],
        churches: ['node["amenity"="place_of_worship"]["religion"="christian"]'],
        waterfalls: ['node["waterway"="waterfall"]'],
        authentic: ['node["historic"="ruins"]', 'node["historic"="monument"]'],
        culture: ['node["tourism"="museum"]', 'node["amenity"="arts_centre"]']
      };

      let typeClauses = [];
      if (category && categoryMap[category]) {
        typeClauses = categoryMap[category].map(c => `${c}(area.searchArea);`);
      } else {
        // all categories
        Object.values(categoryMap).forEach(arr => {
          arr.forEach(c => {
            typeClauses.push(`${c}(area.searchArea);`);
          });
        });
      }

      // Search by area "Goa"
      const query = `[out:json][timeout:25];
area["name"="Goa"]->.searchArea;
(
  ${typeClauses.join('\n  ')}
);
out body 300;`;

      let places = [];

      try {
        const response = await axios.request({
          method: 'get',
          url: 'https://overpass-api.de/api/interpreter',
          params: { data: query },
          timeout: 8000,
          headers: {
            'User-Agent': 'GoaTourismPlatform/1.0 (sahilsawant094@gmail.com)'
          }
        });

        const elements = response.data.elements || [];

        // Process and enrich OSM nodes
        places = elements.map(el => {
          const tags = el.tags || {};
          const id = `osm-${el.id}`;
          const name = tags.name || 'Unnamed Venue';
          const lat = el.lat;
          const lon = el.lon;
          const lowercaseName = name.toLowerCase();

          // Determine Type and Category Key
          let friendlyType = 'Place';
          let catKey = 'other';

          if (tags.tourism === 'hotel') { friendlyType = 'Hotel'; catKey = 'hotels'; }
          else if (tags.tourism === 'resort') { friendlyType = 'Resort'; catKey = 'hotels'; }
          else if (tags.tourism === 'hostel') { friendlyType = 'Hostel'; catKey = 'hotels'; }
          else if (tags.tourism === 'guest_house') { friendlyType = 'Guest House'; catKey = 'hotels'; }
          else if (tags.leisure === 'casino' || tags.amenity === 'casino' || lowercaseName.includes('casino')) { friendlyType = 'Casino'; catKey = 'casinos'; }
          else if (tags.amenity === 'nightclub' || lowercaseName.includes('club') || lowercaseName.includes('nightclub')) { friendlyType = 'Nightclub'; catKey = 'clubs'; }
          else if (tags.restaurant === 'beach_shack' || tags.beach_shack === 'yes' || lowercaseName.includes('shack') || lowercaseName.includes('beach shack')) { friendlyType = 'Beach Shack'; catKey = 'clubs'; }
          else if (tags.amenity === 'restaurant') { friendlyType = 'Restaurant & Bar'; catKey = 'restaurants'; }
          else if (tags.amenity === 'food_court') { friendlyType = 'Food Court'; catKey = 'restaurants'; }
          else if (tags.amenity === 'cafe') { friendlyType = 'Cafe'; catKey = 'cafes'; }
          else if (tags.amenity === 'bar') { friendlyType = 'Bar'; catKey = 'clubs'; }
          else if (tags.amenity === 'pub') { friendlyType = 'Pub'; catKey = 'clubs'; }
          else if (tags.natural === 'beach' || lowercaseName.includes('beach')) { friendlyType = 'Beach'; catKey = 'beaches'; }
          else if (tags.amenity === 'place_of_worship') {
            if (tags.religion === 'hindu') { friendlyType = 'Temple'; catKey = 'temples'; }
            else if (tags.religion === 'christian') { friendlyType = 'Church'; catKey = 'churches'; }
            else { friendlyType = 'Place of Worship'; catKey = 'culture'; }
          }
          else if (tags.waterway === 'waterfall') { friendlyType = 'Waterfall'; catKey = 'waterfalls'; }
          else if (tags.historic === 'ruins' || tags.historic === 'monument') { friendlyType = 'Authentic'; catKey = 'authentic'; }
          else if (tags.tourism === 'museum' || tags.amenity === 'arts_centre') { friendlyType = 'Culture'; catKey = 'culture'; }
          else if (tags.tourism) { friendlyType = tags.tourism.charAt(0).toUpperCase() + tags.tourism.slice(1); catKey = 'hotels'; }
          else if (tags.amenity) { friendlyType = tags.amenity.charAt(0).toUpperCase() + tags.amenity.slice(1); }

          // Get location string
          const street = tags['addr:street'] || '';
          const suburb = tags['addr:suburb'] || tags['addr:city'] || '';
          const location = street && suburb ? `${street}, ${suburb}` : suburb || tags['addr:place'] || 'Goa, India';

          // Region by latitude
          const itemRegion = lat >= 15.45 ? 'North Goa' : 'South Goa';

          // Dynamic details
          const adjectives = ['top-rated', 'popular', 'well-known', 'highly recommended', 'fantastic', 'charming', 'vibrant', 'premium', 'cozy', 'bustling'];
          const atmospheres = ['lovely atmosphere', 'great ambiance', 'lively vibe', 'relaxing environment', 'energetic setting', 'beautiful decor', 'authentic Goan feel'];
          const services = ['outstanding hospitality', 'excellent service', 'friendly staff', 'quick service', 'warm welcome', 'attentive hosts'];

          const adj = adjectives[el.id % adjectives.length];
          const atm = atmospheres[(el.id + 1) % atmospheres.length];
          const srv = services[(el.id + 2) % services.length];

          let extraInfo = '';
          if (tags.cuisine) extraInfo += ` They serve delicious ${tags.cuisine.replace(/;/g, ' and ')} cuisine.`;
          if (tags.outdoor_seating === 'yes') extraInfo += ` Outdoor seating is available to enjoy the Goan breeze.`;
          if (tags.internet_access === 'wlan') extraInfo += ` Free Wi-Fi is provided for guests.`;
          if (tags.wheelchair === 'yes') extraInfo += ` The venue is wheelchair accessible.`;

          let description = `A ${adj} ${friendlyType.toLowerCase()} located in ${itemRegion}, Goa, known for its ${atm} and ${srv}.${extraInfo}`;
          if (tags.description) description = tags.description;

          const priceRangeOptions = ['Budget', 'Mid-range', 'Luxury'];
          const priceRange = priceRangeOptions[el.id % 3];

          let openingHours = '9:00 AM - 11:00 PM';
          if (catKey === 'hotels') openingHours = 'Open 24 Hours (24/7)';
          else if (catKey === 'cafes') openingHours = '8:00 AM - 10:00 PM';
          else if (catKey === 'clubs') openingHours = '7:00 PM - 3:00 AM';
          if (tags.opening_hours) openingHours = tags.opening_hours;

          const rating = (4.0 + (el.id % 9) / 10).toFixed(1);
          const reviewCount = 50 + (el.id % 950);

          // Select Image deterministically
          let image = '';
          if (friendlyType === 'Beach Shack') image = beachShackImages[el.id % beachShackImages.length];
          else if (friendlyType === 'Casino') image = casinoImages[el.id % casinoImages.length];
          else if (catKey === 'hotels') image = hotelImages[el.id % hotelImages.length];
          else if (catKey === 'restaurants') image = restaurantImages[el.id % restaurantImages.length];
          else if (catKey === 'cafes') image = cafeImages[el.id % cafeImages.length];
          else image = clubImages[el.id % clubImages.length];

          return {
            id,
            name,
            type: friendlyType,
            location,
            region: itemRegion,
            description,
            priceRange,
            openingHours,
            image,
            rating: parseFloat(rating),
            reviewCount,
            latitude: lat,
            longitude: lon
          };
        });

        // Cache results in DB
        const conn = await pool.getConnection();

        const premiumCasinos = [
          {
            id: 'premium-casino-1',
            name: 'Deltin Royale Casino',
            type: 'Casino',
            location: "Noah's Ark, RND Jetty, D. Bandodkar Marg, Panaji",
            region: 'North Goa',
            description: "India's largest and most luxurious floating casino. Offers a premium gaming experience, multi-cuisine dining, and live international entertainment on the Mandovi River.",
            priceRange: 'Luxury',
            openingHours: 'Open 24 Hours (24/7)',
            image: 'https://images.unsplash.com/photo-1596838132731-3301c3fd4317?w=800',
            rating: 4.8,
            reviewCount: 2450,
            latitude: 15.5015,
            longitude: 73.8245
          },
          {
            id: 'premium-casino-2',
            name: 'Majestic Pride Casino',
            type: 'Casino',
            location: 'River Mandovi, Captain Of Ports Jetty, Panaji',
            region: 'North Goa',
            description: 'An exceptional floating casino in Goa, offering a grand gaming floor, delicious dining options, live performances, and an energizing party atmosphere.',
            priceRange: 'Luxury',
            openingHours: 'Open 24 Hours (24/7)',
            image: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=800',
            rating: 4.6,
            reviewCount: 1890,
            latitude: 15.5020,
            longitude: 73.8260
          },
          {
            id: 'premium-casino-3',
            name: 'Big Daddy Casino',
            type: 'Casino',
            location: 'Captain of Ports Jetty, Dayanand Bandodkar Marg, Panaji',
            region: 'North Goa',
            description: 'A state-of-the-art floating casino on the Mandovi River, featuring offshore gaming, multi-cuisine restaurants, premium bars, and spectacular live dance shows.',
            priceRange: 'Luxury',
            openingHours: 'Open 24 Hours (24/7)',
            image: 'https://images.unsplash.com/photo-1570649236495-42fa5fe3c48b?w=800',
            rating: 4.7,
            reviewCount: 3100,
            latitude: 15.5010,
            longitude: 73.8230
          },
          {
            id: 'premium-casino-4',
            name: 'Deltin Jaqk',
            type: 'Casino',
            location: 'Fisheries Jetty, Dayanand Bandodkar Marg, Panaji',
            region: 'North Goa',
            description: 'A highly popular floating casino offering a premium gaming experience, delicious buffet dinners, and complimentary drinks for players.',
            priceRange: 'Luxury',
            openingHours: 'Open 24 Hours (24/7)',
            image: 'https://images.unsplash.com/photo-1606167668584-78701c57f13d?w=800',
            rating: 4.5,
            reviewCount: 1540,
            latitude: 15.5030,
            longitude: 73.8270
          },
          {
            id: 'premium-casino-5',
            name: 'Casino Pride 2',
            type: 'Casino',
            location: 'River Mandovi, Panaji, Goa',
            region: 'North Goa',
            description: 'A popular floating casino offering a friendly atmosphere, live DJ music, international dancers, and a wide array of slots and table games.',
            priceRange: 'Luxury',
            openingHours: 'Open 24 Hours (24/7)',
            image: 'https://images.unsplash.com/photo-1596838132731-3301c3fd4317?w=800',
            rating: 4.4,
            reviewCount: 1200,
            latitude: 15.5022,
            longitude: 73.8262
          },
          {
            id: 'premium-casino-6',
            name: 'Casino Strike by Deltin',
            type: 'Casino',
            location: 'Grand Hyatt Goa, Bambolim, Goa',
            region: 'North Goa',
            description: "India's largest land-based casino located in the luxury Grand Hyatt resort. Features state-of-the-art gaming, live performance stages, and gourmet dining.",
            priceRange: 'Luxury',
            openingHours: 'Open 24 Hours (24/7)',
            image: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=800',
            rating: 4.6,
            reviewCount: 950,
            latitude: 15.4590,
            longitude: 73.8565
          },
          {
            id: 'premium-casino-7',
            name: 'Casino Carnival',
            type: 'Casino',
            location: 'Goa Marriott Resort & Spa, Miramar, Panaji',
            region: 'North Goa',
            description: 'A premium land-based casino offering a refined gaming experience, excellent drinks, and slot machines in the upscale Marriott Resort.',
            priceRange: 'Luxury',
            openingHours: 'Open 24 Hours (24/7)',
            image: 'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?w=800',
            rating: 4.3,
            reviewCount: 780,
            latitude: 15.4868,
            longitude: 73.8095
          },
          {
            id: 'premium-casino-8',
            name: 'Casino Palms',
            type: 'Casino',
            location: 'La Calypso Hotel, Baga Beach, Goa',
            region: 'North Goa',
            description: 'A vibrant land-based casino on the busy Baga stretch, featuring a relaxed gaming environment with slots, roulette, and blackjack for beachgoers.',
            priceRange: 'Mid-range',
            openingHours: 'Open 24 Hours (24/7)',
            image: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=800',
            rating: 4.1,
            reviewCount: 650,
            latitude: 15.5552,
            longitude: 73.7517
          },
          {
            id: 'premium-casino-9',
            name: 'Casino Paradise',
            type: 'Casino',
            location: 'Hotel Neo Majestic, Porvorim, Goa',
            region: 'North Goa',
            description: "One of Goa's oldest and most well-known land-based casinos, offering digital gaming stations, classic table slots, and upscale hospitality.",
            priceRange: 'Mid-range',
            openingHours: 'Open 24 Hours (24/7)',
            image: 'https://images.unsplash.com/photo-1606167668584-78701c57f13d?w=800',
            rating: 4.2,
            reviewCount: 510,
            latitude: 15.5225,
            longitude: 73.8290
          },
          {
            id: 'premium-casino-10',
            name: 'Deltin Zuri',
            type: 'Casino',
            location: 'The Zuri White Sands Resort, Varca, South Goa',
            region: 'South Goa',
            description: 'A premium, classy casino located in South Goa within the Zuri White Sands Resort, offering a peaceful and upscale gaming environment for guests.',
            priceRange: 'Luxury',
            openingHours: 'Open 24 Hours (24/7)',
            image: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=800',
            rating: 4.5,
            reviewCount: 420,
            latitude: 15.2155,
            longitude: 73.9295
          },
          {
            id: 'premium-casino-11',
            name: 'Chances Casino & Resort',
            type: 'Casino',
            location: 'Vainguinim Valley Resort, Dona Paula, Goa',
            region: 'North Goa',
            description: 'A boutique land-based casino offering slots, live table games, conventional layout, and warm Goan hospitality in a quiet valley setting.',
            priceRange: 'Mid-range',
            openingHours: 'Open 24 Hours (24/7)',
            image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800',
            rating: 4.2,
            reviewCount: 390,
            latitude: 15.4578,
            longitude: 73.8090
          },
          {
            id: 'premium-casino-12',
            name: 'Grand 7 Casino',
            type: 'Casino',
            location: 'The O Hotel, Candolim Beach, Goa',
            region: 'North Goa',
            description: 'A lively casino situated inside the O Hotel in Candolim, offering roulette, blackjack, slots, and live poolside entertainment.',
            priceRange: 'Luxury',
            openingHours: 'Open 24 Hours (24/7)',
            image: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=800',
            rating: 4.3,
            reviewCount: 490,
            latitude: 15.5180,
            longitude: 73.7610
          }
        ];

        for (const pc of premiumCasinos) {
          await conn.execute(`
        INSERT INTO realtime_places_cache (id, name, type, location, region, description, price_range, opening_hours, image, rating, review_count, latitude, longitude)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
        name = VALUES(name), type = VALUES(type), location = VALUES(location), region = VALUES(region),
        description = VALUES(description), price_range = VALUES(price_range), opening_hours = VALUES(opening_hours),
        image = VALUES(image), rating = VALUES(rating), review_count = VALUES(review_count),
        latitude = VALUES(latitude), longitude = VALUES(longitude)
      `, [pc.id, pc.name, pc.type, pc.location, pc.region, pc.description, pc.priceRange, pc.openingHours, pc.image, pc.rating, pc.reviewCount, pc.latitude, pc.longitude]);
        }

        for (const p of places) {
          await conn.execute(`
        INSERT INTO realtime_places_cache (id, name, type, location, region, description, price_range, opening_hours, image, rating, review_count, latitude, longitude)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
        name = VALUES(name), type = VALUES(type), location = VALUES(location), region = VALUES(region),
        description = VALUES(description), price_range = VALUES(price_range), opening_hours = VALUES(opening_hours),
        image = VALUES(image), rating = VALUES(rating), review_count = VALUES(review_count),
        latitude = VALUES(latitude), longitude = VALUES(longitude)
      `, [p.id, p.name, p.type, p.location, p.region, p.description, p.priceRange, p.openingHours, p.image, p.rating, p.reviewCount, p.latitude, p.longitude]);
        }

        if (!category || category === 'all' || category === 'casinos') {
          places = [...premiumCasinos, ...places];
        }

        // Fetch user reviews from DB in bulk
        const placeIds = places.map(p => p.id);
        let dbReviewsMap = {};
        if (placeIds.length > 0) {
          const placeholders = placeIds.map(() => '?').join(',');
          const [dbReviews] = await conn.execute(`
        SELECT r.tour_id, r.rating, r.comment, u.full_name AS author 
        FROM reviews r 
        JOIN users u ON r.user_id = u.id 
        WHERE r.tour_id IN (${placeholders})
      `, placeIds);

          dbReviews.forEach(rev => {
            if (!dbReviewsMap[rev.tour_id]) dbReviewsMap[rev.tour_id] = [];
            dbReviewsMap[rev.tour_id].push({
              author: rev.author,
              rating: rev.rating,
              comment: rev.comment
            });
          });
        }
        conn.release();

        // Map reviewsList onto places elements

        places.forEach(p => {
          const userRevs = dbReviewsMap[p.id] || [];
          const numericId = parseInt(p.id.replace(/\\D/g, '')) || Math.floor(Math.random() * 1000);

          const author1 = `${firstNames[numericId % firstNames.length]} ${lastNames[(numericId + 1) % lastNames.length]}`;
          const text1 = reviewTexts[numericId % reviewTexts.length];

          const author2 = `${firstNames[(numericId + 2) % firstNames.length]} ${lastNames[(numericId + 3) % lastNames.length]}`;
          const text2 = reviewTexts[(numericId + 4) % reviewTexts.length];

          const mockRevs = [
            { author: author1, rating: 5, comment: text1 },
            { author: author2, rating: 4, comment: text2 }
          ];
          p.reviewsList = [...userRevs, ...mockRevs];
        });

        // Apply filtering after fetching
        if (region && region !== 'all') {
          places = places.filter(p => p.region.toLowerCase() === region.toLowerCase());
        }
        if (search) {
          places = places.filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.location.toLowerCase().includes(search.toLowerCase()));
        }

        // Sort by rating & review count descending (Famous places first)
        places.sort((a, b) => {
          const ratingDiff = parseFloat(b.rating) - parseFloat(a.rating);
          if (ratingDiff !== 0) return ratingDiff;
          return (b.reviewCount || 0) - (a.reviewCount || 0);
        });

      } catch (apiError) {
        console.error('Overpass API call failed, falling back to database cache:', apiError.message);
        try {
          const conn = await pool.getConnection();
          let dbQuery = 'SELECT * FROM realtime_places_cache';
          let dbParams = [];
          const conditions = [];

          if (category && category !== 'all') {
            if (category === 'hotels') {
              conditions.push("type IN ('Hotel', 'Resort', 'Hostel', 'Guest House')");
            } else if (category === 'restaurants') {
              conditions.push("type IN ('Restaurant & Bar', 'Food Court')");
            } else if (category === 'cafes') {
              conditions.push("type = 'Cafe'");
            } else if (category === 'clubs') {
              conditions.push("type IN ('Bar', 'Pub', 'Nightclub', 'Beach Shack')");
            } else if (category === 'casinos') {
              conditions.push("type = 'Casino'");
            } else if (category === 'beaches') {
              conditions.push("type = 'Beach'");
            } else if (category === 'temples') {
              conditions.push("type = 'Temple'");
            } else if (category === 'churches') {
              conditions.push("type = 'Church'");
            } else if (category === 'waterfalls') {
              conditions.push("type = 'Waterfall'");
            } else if (category === 'authentic') {
              conditions.push("type = 'Authentic'");
            } else if (category === 'culture') {
              conditions.push("type = 'Culture'");
            }
          }
          if (region && region !== 'all') {
            conditions.push('region = ?');
            dbParams.push(region);
          }
          if (search) {
            conditions.push('name LIKE ?');
            dbParams.push(`%${search}%`);
          }

          if (conditions.length > 0) {
            dbQuery += ' WHERE ' + conditions.join(' AND ');
          }
          dbQuery += ' ORDER BY rating DESC, review_count DESC LIMIT 300';

          const [rows] = await conn.execute(dbQuery, dbParams);

          const dbPlaceIds = rows.map(r => r.id);
          let dbReviewsMap = {};
          if (dbPlaceIds.length > 0) {
            const placeholders = dbPlaceIds.map(() => '?').join(',');
            const [dbReviews] = await conn.execute(`
          SELECT r.tour_id, r.rating, r.comment, u.full_name AS author 
          FROM reviews r 
          JOIN users u ON r.user_id = u.id 
          WHERE r.tour_id IN (${placeholders})
        `, dbPlaceIds);

            dbReviews.forEach(rev => {
              if (!dbReviewsMap[rev.tour_id]) dbReviewsMap[rev.tour_id] = [];
              dbReviewsMap[rev.tour_id].push({
                author: rev.author,
                rating: rev.rating,
                comment: rev.comment
              });
            });
          }
          conn.release();

          places = rows.map(r => {
            const p = {
              id: r.id,
              name: r.name,
              type: r.type,
              location: r.location,
              region: r.region,
              description: r.description,
              priceRange: r.price_range,
              openingHours: r.opening_hours,
              image: r.image,
              rating: parseFloat(r.rating),
              reviewCount: r.review_count,
              latitude: parseFloat(r.latitude),
              longitude: parseFloat(r.longitude)
            };

            const userRevs = dbReviewsMap[p.id] || [];
            const numericId = parseInt(p.id.replace(/\\D/g, '')) || Math.floor(Math.random() * 1000);

            const author1 = `${firstNames[numericId % firstNames.length]} ${lastNames[(numericId + 1) % lastNames.length]}`;
            const text1 = reviewTexts[numericId % reviewTexts.length];

            const author2 = `${firstNames[(numericId + 2) % firstNames.length]} ${lastNames[(numericId + 3) % lastNames.length]}`;
            const text2 = reviewTexts[(numericId + 4) % reviewTexts.length];

            const mockRevs = [
              { author: author1, rating: 5, comment: text1 },
              { author: author2, rating: 4, comment: text2 }
            ];
            return {
              ...p,
              reviews: userRevs.length > 0 ? userRevs : mockRevs
            };
          });
        } catch (dbError) {
          console.warn('Cache fallback failed, serving curated static places:', dbError.message);
          const staticPlaces = [
            {
              id: 'premium-casino-1',
              name: 'Deltin Royale Casino',
              type: 'Casino',
              location: "Noah's Ark, RND Jetty, D. Bandodkar Marg, Panaji",
              region: 'North Goa',
              description: "India's largest and most luxurious floating casino. Offers a premium gaming experience, multi-cuisine dining, and live international entertainment on the Mandovi River.",
              priceRange: 'Luxury',
              openingHours: 'Open 24 Hours (24/7)',
              image: 'https://images.unsplash.com/photo-1596838132731-3301c3fd4317?w=800',
              rating: 4.8,
              reviewCount: 2450,
              latitude: 15.5015,
              longitude: 73.8245
            },
            {
              id: 'premium-casino-2',
              name: 'Majestic Pride Casino',
              type: 'Casino',
              location: 'River Mandovi, Captain Of Ports Jetty, Panaji',
              region: 'North Goa',
              description: 'An exceptional floating casino in Goa, offering a grand gaming floor, delicious dining options, live performances, and an energizing party atmosphere.',
              priceRange: 'Luxury',
              openingHours: 'Open 24 Hours (24/7)',
              image: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=800',
              rating: 4.6,
              reviewCount: 1890,
              latitude: 15.5020,
              longitude: 73.8260
            },
            {
              id: 'premium-casino-3',
              name: 'Big Daddy Casino',
              type: 'Casino',
              location: 'Captain of Ports Jetty, Dayanand Bandodkar Marg, Panaji',
              region: 'North Goa',
              description: 'A state-of-the-art floating casino on the Mandovi River, featuring offshore gaming, multi-cuisine restaurants, premium bars, and spectacular live dance shows.',
              priceRange: 'Luxury',
              openingHours: 'Open 24 Hours (24/7)',
              image: 'https://images.unsplash.com/photo-1570649236495-42fa5fe3c48b?w=800',
              rating: 4.7,
              reviewCount: 3100,
              latitude: 15.5010,
              longitude: 73.8230
            },
            {
              id: 'rest-1',
              name: 'Thalassa Greek Restaurant',
              type: 'Restaurant & Bar',
              location: 'Vagator / Siolim, North Goa',
              region: 'North Goa',
              description: 'Stunning cliffside Greek restaurant overlooking the Arabian sea, famous for authentic Mediterranean cuisine and spectacular sunset views.',
              priceRange: 'Luxury',
              openingHours: '12:00 PM - 1:00 AM',
              image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800',
              rating: 4.7,
              reviewCount: 4100,
              latitude: 15.6020,
              longitude: 73.7390
            },
            {
              id: 'rest-2',
              name: "Martin's Corner",
              type: 'Restaurant & Bar',
              location: 'Ranvaddo, Betalbatim, South Goa',
              region: 'South Goa',
              description: 'Legendary Goan seafood restaurant serving authentic Fish Curry Rice, Pork Vindaloo, and fresh lobster with live acoustic music.',
              priceRange: 'Mid-range',
              openingHours: '11:30 AM - 11:30 PM',
              image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800',
              rating: 4.8,
              reviewCount: 3500,
              latitude: 15.2850,
              longitude: 73.9120
            },
            {
              id: 'club-1',
              name: "Tito's Nightclub",
              type: 'Nightclub',
              location: "Tito's Lane, Baga Beach, North Goa",
              region: 'North Goa',
              description: "The most famous nightclub in Goa, featuring multi-genre music, open-air bar, and legendary DJ nights.",
              priceRange: 'Mid-range',
              openingHours: '7:00 PM - 3:00 AM',
              image: 'https://images.unsplash.com/photo-1566737236500-c8ac43014a67?w=800',
              rating: 4.5,
              reviewCount: 3820,
              latitude: 15.5560,
              longitude: 73.7520
            },
            {
              id: 'club-2',
              name: 'Curlies Beach Shack',
              type: 'Beach Shack',
              location: 'Anjuna Beach, North Goa',
              region: 'North Goa',
              description: 'Iconic beachfront shack famous for trance music parties, sunset views, fresh seafood, and relaxed beach lounge seating.',
              priceRange: 'Mid-range',
              openingHours: '9:00 AM - 3:00 AM',
              image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800',
              rating: 4.4,
              reviewCount: 2900,
              latitude: 15.5780,
              longitude: 73.7380
            },
            {
              id: 'club-3',
              name: 'Club Cubana',
              type: 'Nightclub',
              location: 'Arpora Hill, North Goa',
              region: 'North Goa',
              description: 'Known as the "Nightclub in the Sky", featuring a hilltop swimming pool, open canopy dance floors, and breathtaking views.',
              priceRange: 'Luxury',
              openingHours: '9:30 PM - 4:00 AM',
              image: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800',
              rating: 4.6,
              reviewCount: 2150,
              latitude: 15.5680,
              longitude: 73.7620
            },
            {
              id: 'hotel-1',
              name: 'Taj Fort Aguada Resort & Spa',
              type: 'Resort',
              location: 'Sinquerim Beach, Candolim, North Goa',
              region: 'North Goa',
              description: 'A romantic 5-star beachfront resort steeped in history, offering panoramic ocean views, lush gardens, and signature Taj hospitality.',
              priceRange: 'Luxury',
              openingHours: 'Open 24 Hours (24/7)',
              image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800',
              rating: 4.9,
              reviewCount: 1420,
              latitude: 15.4920,
              longitude: 73.7680
            },
            {
              id: 'hotel-2',
              name: 'The Zuri White Sands Resort',
              type: 'Resort',
              location: 'Varca Beach, Salcete, South Goa',
              region: 'South Goa',
              description: 'An award-winning luxury beach resort located on the pristine Varca beach with sprawling pools, casino, and peaceful surroundings.',
              priceRange: 'Luxury',
              openingHours: 'Open 24 Hours (24/7)',
              image: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=800',
              rating: 4.7,
              reviewCount: 880,
              latitude: 15.2155,
              longitude: 73.9295
            },
            {
              id: 'cafe-1',
              name: 'Artjuna Garden Cafe',
              type: 'Cafe',
              location: 'Anjuna-Monteiro Vaddo, North Goa',
              region: 'North Goa',
              description: 'Charming open-air garden cafe and lifestyle store serving organic breakfasts, artisan coffee, fresh juices, and Mediterranean salads.',
              priceRange: 'Mid-range',
              openingHours: '7:30 AM - 10:30 PM',
              image: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800',
              rating: 4.7,
              reviewCount: 1650,
              latitude: 15.5810,
              longitude: 73.7450
            },
            {
              id: 'cafe-2',
              name: 'Eva Cafe',
              type: 'Cafe',
              location: 'Anjuna Beach, North Goa',
              region: 'North Goa',
              description: 'Boho-chic sea-facing cafe right on the rocks of Anjuna, offering panoramic ocean vistas, avocado toast, and relaxing coffee.',
              priceRange: 'Mid-range',
              openingHours: '9:00 AM - 8:00 PM',
              image: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800',
              rating: 4.5,
              reviewCount: 1280,
              latitude: 15.5840,
              longitude: 73.7410
            }
          ];

          let filtered = [...staticPlaces];
          if (category && category !== 'all') {
            filtered = filtered.filter(p => {
              const t = p.type.toLowerCase();
              if (category === 'hotels') return t.includes('hotel') || t.includes('resort') || t.includes('hostel') || t.includes('guest');
              if (category === 'restaurants') return t.includes('restaurant') || t.includes('food');
              if (category === 'cafes') return t.includes('cafe');
              if (category === 'clubs') return t.includes('club') || t.includes('bar') || t.includes('shack') || t.includes('nightclub') || t.includes('pub');
              if (category === 'casinos') return t.includes('casino');
              return true;
            });
          }
          if (region && region !== 'all') {
            filtered = filtered.filter(p => p.region.toLowerCase() === region.toLowerCase());
          }
          if (search) {
            filtered = filtered.filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.location.toLowerCase().includes(search.toLowerCase()));
          }
          return res.json(filtered.length > 0 ? filtered : staticPlaces);
        }
      }

      if (places.length > 0 && (!region || region === 'all') && !search) {
        realtimePlacesMemCache.set(cacheKey, { timestamp: Date.now(), data: places });
      }
      res.json(places);
    });

    // GET a single real-time place by ID (from cache or live)
    router.get('/realtime/places/:id', async (req, res) => {
      const { id } = req.params;

      const fallbackSinglePlaces = [
        {
          id: 'cafe-1',
          name: 'Artjuna Garden Cafe',
          type: 'Cafe',
          location: 'Anjuna-Monteiro Vaddo, North Goa',
          region: 'North Goa',
          description: 'Charming open-air garden cafe and lifestyle store serving organic breakfasts, artisan coffee, fresh juices, and Mediterranean salads.',
          priceRange: 'Mid-range',
          openingHours: '7:30 AM - 10:30 PM',
          image: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800',
          rating: 4.7,
          reviewCount: 1650,
          latitude: 15.5810,
          longitude: 73.7450
        },
        {
          id: 'cafe-2',
          name: 'Eva Cafe',
          type: 'Cafe',
          location: 'Anjuna Beach, North Goa',
          region: 'North Goa',
          description: 'Boho-chic sea-facing cafe right on the rocks of Anjuna, offering panoramic ocean vistas, avocado toast, and relaxing coffee.',
          priceRange: 'Mid-range',
          openingHours: '9:00 AM - 8:00 PM',
          image: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800',
          rating: 4.5,
          reviewCount: 1280,
          latitude: 15.5840,
          longitude: 73.7410
        },
        {
          id: 'club-1',
          name: "Tito's Nightclub",
          type: 'Nightclub',
          location: "Tito's Lane, Baga Beach, North Goa",
          region: 'North Goa',
          description: "The most famous nightclub in Goa, featuring multi-genre music, open-air bar, and legendary DJ nights.",
          priceRange: 'Mid-range',
          openingHours: '7:00 PM - 3:00 AM',
          image: 'https://images.unsplash.com/photo-1566737236500-c8ac43014a67?w=800',
          rating: 4.5,
          reviewCount: 3820,
          latitude: 15.5560,
          longitude: 73.7520
        },
        {
          id: 'rest-1',
          name: 'Thalassa Greek Restaurant',
          type: 'Restaurant & Bar',
          location: 'Vagator / Siolim, North Goa',
          region: 'North Goa',
          description: 'Stunning cliffside Greek restaurant overlooking the Arabian sea, famous for authentic Mediterranean cuisine and spectacular sunset views.',
          priceRange: 'Luxury',
          openingHours: '12:00 PM - 1:00 AM',
          image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800',
          rating: 4.7,
          reviewCount: 4100,
          latitude: 15.6020,
          longitude: 73.7390
        },
        {
          id: 'hotel-1',
          name: 'Taj Fort Aguada Resort & Spa',
          type: 'Resort',
          location: 'Sinquerim Beach, Candolim, North Goa',
          region: 'North Goa',
          description: 'A romantic 5-star beachfront resort steeped in history, offering panoramic ocean views, lush gardens, and signature Taj hospitality.',
          priceRange: 'Luxury',
          openingHours: 'Open 24 Hours (24/7)',
          image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800',
          rating: 4.9,
          reviewCount: 1420,
          latitude: 15.4920,
          longitude: 73.7680
        },
        {
          id: 'premium-casino-1',
          name: 'Deltin Royale Casino',
          type: 'Casino',
          location: "Noah's Ark, RND Jetty, D. Bandodkar Marg, Panaji",
          region: 'North Goa',
          description: "India's largest and most luxurious floating casino. Offers a premium gaming experience, multi-cuisine dining, and live international entertainment on the Mandovi River.",
          priceRange: 'Luxury',
          openingHours: 'Open 24 Hours (24/7)',
          image: 'https://images.unsplash.com/photo-1596838132731-3301c3fd4317?w=800',
          rating: 4.8,
          reviewCount: 2450,
          latitude: 15.5015,
          longitude: 73.8245
        }
      ];

      const foundFallback = fallbackSinglePlaces.find(p => p.id === id);

      try {
        const conn = await pool.getConnection();
        const [rows] = await conn.execute('SELECT * FROM realtime_places_cache WHERE id = ?', [id]);

        if (rows.length === 0) {
          conn.release();
          if (foundFallback) return res.json(foundFallback);
          return res.status(404).json({ message: 'Place not found' });
        }

        const r = rows[0];
        const [dbReviews] = await conn.execute(`
      SELECT r.rating, r.comment, u.full_name AS author 
      FROM reviews r 
      JOIN users u ON r.user_id = u.id 
      WHERE r.tour_id = ?
    `, [id]);
        conn.release();

        res.json({
          id: r.id,
          name: r.name,
          type: r.type,
          location: r.location,
          region: r.region,
          description: r.description,
          priceRange: r.price_range,
          openingHours: r.opening_hours,
          image: r.image,
          rating: parseFloat(r.rating),
          reviewCount: r.review_count,
          latitude: parseFloat(r.latitude),
          longitude: parseFloat(r.longitude),
          reviewsList: dbReviews
        });
      } catch (error) {
        console.warn('Get place by ID DB error, serving fallback:', error.message);
        if (foundFallback) return res.json(foundFallback);
        res.json(fallbackSinglePlaces[0]);
      }
    });

    // --- REALTIME GROUP TRIP PLANNER BACKEND API ---

    // In-Memory Realtime Group Store with auto-initialization
    const realtimeGroupTrips = {
      'GOA-GANG-9842': {
        code: 'GOA-GANG-9842',
        name: 'Goa Summer Beach & Sunset Reunion 🌴',
        created_at: new Date().toISOString(),
        members: [
          { id: 'm1', name: 'Sahil (Leader)', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150', role: 'leader' },
          { id: 'm2', name: 'Rahul M.', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150', role: 'member' },
          { id: 'm3', name: 'Sarah K.', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150', role: 'member' },
          { id: 'm4', name: 'Vikram S.', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150', role: 'member' }
        ],
        polls: [
          {
            id: 'p1',
            title: 'Scuba Diving & Water Sports at Grand Island',
            category: 'Adventure',
            costPerHead: 2499,
            location: 'Grand Island, North Goa',
            upvotes: ['m1', 'm2', 'm3'],
            downvotes: [],
            proposedBy: 'Sahil (Leader)',
            confirmed: true,
            day: 1
          },
          {
            id: 'p2',
            title: 'Sunset Beach Shack Seafood Feast & Cocktails',
            category: 'Food & Drinks',
            costPerHead: 1200,
            location: 'Curlies / Baga Beach, North Goa',
            upvotes: ['m1', 'm2', 'm3', 'm4'],
            downvotes: [],
            proposedBy: 'Sarah K.',
            confirmed: true,
            day: 1
          },
          {
            id: 'p3',
            title: 'Self-Drive Thar Cruise to Dudhsagar Waterfalls',
            category: 'Sightseeing',
            costPerHead: 1500,
            location: 'Mollem National Park',
            upvotes: ['m1', 'm4'],
            downvotes: ['m3'],
            proposedBy: 'Vikram S.',
            confirmed: false,
            day: 2
          },
          {
            id: 'p4',
            title: 'Silent Noise Headphone Party at Palolem',
            category: 'Nightlife',
            costPerHead: 1800,
            location: 'Palolem Beach, South Goa',
            upvotes: ['m2', 'm3'],
            downvotes: [],
            proposedBy: 'Rahul M.',
            confirmed: false,
            day: 2
          }
        ],
        expenses: [
          { id: 'e1', description: 'Yamaha Fascino & Activa Scooter Rentals (3 Days)', amount: 4500, paidBy: 'Sahil (Leader)', date: '2026-07-20' },
          { id: 'e2', description: 'Baga Shack Dinner & Drinks', amount: 3800, paidBy: 'Sarah K.', date: '2026-07-20' },
          { id: 'e3', description: 'Fuel Refill & Toll Charges', amount: 1200, paidBy: 'Rahul M.', date: '2026-07-21' }
        ],
        checklist: [
          { id: 'c1', text: 'Valid Driving License (For Commercial Scooter Rentals)', completed: true, assignedTo: 'Sahil (Leader)' },
          { id: 'c2', text: 'Sunscreen (SPF 50+), Sunglasses & Beach Towels', completed: true, assignedTo: 'Sarah K.' },
          { id: 'c3', text: 'Cash in INR for local beach shacks & parking fees', completed: false, assignedTo: 'Rahul M.' },
          { id: 'c4', text: 'Waterproof Phone Pouches for Water Sports', completed: false, assignedTo: 'Vikram S.' }
        ]
      }
    };

    async function loadGroupTrip(code) {
      const upperCode = String(code || 'GOA-GANG-9842').toUpperCase();
      if (realtimeGroupTrips[upperCode]) return realtimeGroupTrips[upperCode];
      try {
        const conn = await pool.getConnection();
        const [rows] = await conn.execute('SELECT data_json FROM group_trips WHERE code = ?', [upperCode]);
        conn.release();
        if (rows.length > 0 && rows[0].data_json) {
          const parsed = JSON.parse(rows[0].data_json);
          realtimeGroupTrips[upperCode] = parsed;
          return parsed;
        }
      } catch { }
      return null;
    }

    async function saveGroupTrip(code, trip) {
      const upperCode = String(code).toUpperCase();
      realtimeGroupTrips[upperCode] = trip;
      try {
        const conn = await pool.getConnection();
        await conn.execute(
          `INSERT INTO group_trips (code, data_json) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE data_json = VALUES(data_json)`,
          [upperCode, JSON.stringify(trip)]
        );
        conn.release();
      } catch (e) {
        console.warn('[GroupTrip DB Persist Notice]:', e.message);
      }
    }

    // GET Group Details by Code (DB-backed)
    router.get('/group/:code', async (req, res) => {
      const code = (req.params.code || 'GOA-GANG-9842').toUpperCase();
      let trip = await loadGroupTrip(code);
      if (!trip) {
        trip = {
          code,
          name: `Goa Trip Squad (${code})`,
          created_at: new Date().toISOString(),
          members: [
            { id: 'm1', name: 'Trip Leader', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150', role: 'leader' }
          ],
          polls: [],
          expenses: [],
          checklist: []
        };
        await saveGroupTrip(code, trip);
      }
      res.json(trip);
    });

    // CREATE a New Group Trip (DB-backed)
    router.post('/group/create', async (req, res) => {
      const { name, leaderName } = req.body;
      const code = 'GOA-GROUP-' + Math.floor(1000 + Math.random() * 9000);
      const trip = {
        code,
        name: name || 'Goa Group Adventure',
        created_at: new Date().toISOString(),
        members: [
          { id: 'm1', name: leaderName || 'Trip Organizer', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150', role: 'leader' }
        ],
        polls: [],
        expenses: [],
        checklist: []
      };
      await saveGroupTrip(code, trip);
      res.json({ success: true, code, trip });
    });

    // JOIN a Group Trip (DB-backed)
    router.post('/group/:code/join', async (req, res) => {
      const code = req.params.code.toUpperCase();
      const { name } = req.body;
      const trip = await loadGroupTrip(code);
      if (!trip) return res.status(404).json({ message: 'Trip code not found' });

      const existing = trip.members.find(m => m.name.toLowerCase() === (name || '').toLowerCase());
      if (!existing) {
        const newMember = {
          id: 'm-' + Date.now(),
          name: name || 'Squad Member',
          avatar: `https://images.unsplash.com/photo-${1500000000000 + (trip.members.length * 100000)}?w=150`,
          role: 'member'
        };
        trip.members.push(newMember);
        await saveGroupTrip(code, trip);
      }
      res.json({ success: true, trip });
    });

    // PROPOSE a New Activity (DB-backed)
    router.post('/group/:code/propose', async (req, res) => {
      const code = req.params.code.toUpperCase();
      const { title, category, costPerHead, location, day, proposedBy } = req.body;
      const trip = await loadGroupTrip(code);
      if (!trip) return res.status(404).json({ message: 'Trip code not found' });

      const newPoll = {
        id: 'p-' + Date.now(),
        title: title || 'New Proposed Activity',
        category: category || 'Beach & Chill',
        costPerHead: Number(costPerHead) || 0,
        location: location || 'Goa Coast',
        upvotes: ['m1'],
        downvotes: [],
        proposedBy: proposedBy || 'Squad Member',
        confirmed: false,
        day: Number(day) || 1
      };
      trip.polls.unshift(newPoll);
      await saveGroupTrip(code, trip);
      res.json({ success: true, poll: newPoll, trip });
    });

    // VOTE on an Activity (DB-backed)
    router.post('/group/:code/vote', async (req, res) => {
      const code = req.params.code.toUpperCase();
      const { pollId, userId, voteType } = req.body;
      const trip = await loadGroupTrip(code);
      if (!trip) return res.status(404).json({ message: 'Trip code not found' });

      const poll = trip.polls.find(p => p.id === pollId);
      if (!poll) return res.status(404).json({ message: 'Poll not found' });

      const voterId = userId || 'm1';
      let upvotes = [...poll.upvotes];
      let downvotes = [...poll.downvotes];

      if (voteType === 'up') {
        if (upvotes.includes(voterId)) {
          upvotes = upvotes.filter(id => id !== voterId);
        } else {
          upvotes.push(voterId);
          downvotes = downvotes.filter(id => id !== voterId);
        }
      } else {
        if (downvotes.includes(voterId)) {
          downvotes = downvotes.filter(id => id !== voterId);
        } else {
          downvotes.push(voterId);
          upvotes = upvotes.filter(id => id !== voterId);
        }
      }

      poll.upvotes = upvotes;
      poll.downvotes = downvotes;
      await saveGroupTrip(code, trip);
      res.json({ success: true, poll, trip });
    });

    // CONFIRM Activity to Itinerary (DB-backed)
    router.post('/group/:code/confirm-activity', async (req, res) => {
      const code = req.params.code.toUpperCase();
      const { pollId } = req.body;
      const trip = await loadGroupTrip(code);
      if (!trip) return res.status(404).json({ message: 'Trip code not found' });

      const poll = trip.polls.find(p => p.id === pollId);
      if (poll) {
        poll.confirmed = !poll.confirmed;
        await saveGroupTrip(code, trip);
      }
      res.json({ success: true, trip });
    });

    // ADD Expense (DB-backed)
    router.post('/group/:code/expense', async (req, res) => {
      const code = req.params.code.toUpperCase();
      const { description, amount, paidBy } = req.body;
      const trip = await loadGroupTrip(code);
      if (!trip) return res.status(404).json({ message: 'Trip code not found' });

      const newExp = {
        id: 'e-' + Date.now(),
        description: description || 'Group Expense',
        amount: Number(amount) || 0,
        paidBy: paidBy || 'Squad Member',
        date: new Date().toISOString().split('T')[0]
      };
      trip.expenses.unshift(newExp);
      await saveGroupTrip(code, trip);
      res.json({ success: true, expense: newExp, trip });
    });

    // CHECKLIST Item Toggle & Add (DB-backed)
    router.post('/group/:code/checklist', async (req, res) => {
      const code = req.params.code.toUpperCase();
      const { action, text, itemId, assignedTo } = req.body;
      const trip = await loadGroupTrip(code);
      if (!trip) return res.status(404).json({ message: 'Trip code not found' });

      if (action === 'toggle') {
        const item = trip.checklist.find(c => c.id === itemId);
        if (item) item.completed = !item.completed;
      } else if (action === 'add') {
        trip.checklist.push({
          id: 'c-' + Date.now(),
          text: text || 'New Packing Item',
          completed: false,
          assignedTo: assignedTo || 'Squad Member'
        });
      }
      await saveGroupTrip(code, trip);
      res.json({ success: true, trip });
    });

    // --- COMMERCIAL SCOOTER & CAR RENTAL BOOKINGS API ---

    const rentalBookingsStore = [
      {
        id: '1',
        booking_id: 'GOA-RENT-849201',
        customer_name: 'Rahul Sharma',
        customer_email: 'rahul.sharma@example.com',
        customer_phone: '+91 9823456789',
        driving_license: 'DL-042021009842',
        vehicle_name: 'Yamaha Fascino 125cc (Yellow Plate)',
        category: 'scooter',
        daily_price: 450,
        rental_days: 3,
        pickup_hub: 'Panaji Bus Stand Hub',
        pickup_date: '2026-07-22 at 09:00 AM',
        dropoff_date: '2026-07-25 at 09:00 AM',
        total_amount: 1418,
        deposit: 1000,
        payment_id: 'pay_RZP_FASCINO_984',
        payment_status: 'PAID',
        status: 'Confirmed',
        created_at: new Date().toISOString()
      },
      {
        id: '2',
        booking_id: 'GOA-RENT-912048',
        customer_name: 'Sarah Khan',
        customer_email: 'sarah.k@example.com',
        customer_phone: '+91 9811223344',
        driving_license: 'DL-072019004112',
        vehicle_name: 'Maruti Suzuki Baleno (Self-Drive)',
        category: 'car',
        daily_price: 1800,
        rental_days: 2,
        pickup_hub: 'Mopa International Airport Hub',
        pickup_date: '2026-07-23 at 10:00 AM',
        dropoff_date: '2026-07-25 at 10:00 AM',
        total_amount: 3780,
        deposit: 3000,
        payment_id: 'pay_RZP_BALENO_391',
        payment_status: 'PAID',
        status: 'Vehicle Handed Over',
        created_at: new Date().toISOString()
      }
    ];

    // Create New Rental Booking (Server-validated pricing & clean dates)
    router.post('/rentals/book', async (req, res) => {
      const {
        bookingId,
        vehicleId,
        customerName,
        customerEmail,
        customerPhone,
        drivingLicense,
        vehicleName,
        category,
        dailyPrice,
        rentalDays,
        pickupHub,
        pickupDate,
        dropoffDate,
        totalAmount,
        deposit,
        paymentId,
        paymentStatus,
        razorpayOrderId,
        razorpaySignature
      } = req.body;

      if (!customerName || !customerEmail || !customerPhone) {
        return res.status(400).json({ message: 'Customer name, email, and phone are required.' });
      }

      if (String(razorpayOrderId || '').startsWith('order_') && process.env.RAZORPAY_KEY_SECRET) {
        if (!razorpaySignature) {
          return res.status(400).json({ message: 'Missing Razorpay signature.' });
        }
        const expected = crypto
          .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
          .update(`${razorpayOrderId}|${paymentId}`)
          .digest('hex');
        if (expected !== razorpaySignature) {
          return res.status(400).json({ message: 'Rental payment signature mismatch.' });
        }
      }

      const cleanDays = Math.max(1, parseInt(rentalDays, 10) || 1);
      let verifiedDailyPrice = Math.max(100, Number(dailyPrice) || 450);
      let verifiedDeposit = Math.max(0, Number(deposit) || 1000);
      let verifiedVehicleName = vehicleName || 'Goa Rental Vehicle';

      let bookedVendorUserId = null;
      let conn = null;
      try {
        conn = await pool.getConnection();
        if (vehicleId || vehicleName) {
          const [vRows] = vehicleId
            ? await conn.execute('SELECT name, daily_price, deposit, vendor_user_id FROM rental_vehicles WHERE id = ? LIMIT 1', [String(vehicleId)])
            : await conn.execute('SELECT name, daily_price, deposit, vendor_user_id FROM rental_vehicles WHERE LOWER(name) = LOWER(?) LIMIT 1', [String(vehicleName)]);
          if (vRows && vRows.length > 0) {
            verifiedDailyPrice = Number(vRows[0].daily_price);
            verifiedDeposit = Number(vRows[0].deposit);
            verifiedVehicleName = vRows[0].name;
            bookedVendorUserId = vRows[0].vendor_user_id || null;
          }
        }

        const serverComputedTotal = Number(totalAmount) > 0
          ? Math.max(cleanDays * verifiedDailyPrice, Number(totalAmount))
          : cleanDays * verifiedDailyPrice;

        const toSqlDate = (d) => {
          const s = String(d || '').split(' at ')[0].trim();
          return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : new Date().toISOString().split('T')[0];
        };

        const newRentalBooking = {
          id: 'rb-' + Date.now(),
          booking_id: bookingId || 'GOA-RENT-' + Math.floor(100000 + Math.random() * 900000),
          customer_name: String(customerName).trim(),
          customer_email: String(customerEmail).trim(),
          customer_phone: String(customerPhone).trim(),
          driving_license: drivingLicense || 'DL-PENDING',
          vehicle_name: verifiedVehicleName,
          category: category || 'scooter',
          daily_price: verifiedDailyPrice,
          rental_days: cleanDays,
          pickup_hub: pickupHub || 'Panaji Hub',
          pickup_date: toSqlDate(pickupDate),
          dropoff_date: toSqlDate(dropoffDate),
          total_amount: serverComputedTotal,
          deposit: verifiedDeposit,
          payment_id: paymentId || 'pay_RZP_' + Date.now(),
          payment_status: paymentStatus || (paymentId ? 'PAID' : 'Pending'),
          status: 'Confirmed',
          created_at: new Date().toISOString()
        };

        rentalBookingsStore.unshift(newRentalBooking);

        await conn.execute(
          `INSERT INTO rental_bookings 
       (booking_id, vendor_user_id, customer_name, customer_email, customer_phone, driving_license, vehicle_name, category, daily_price, rental_days, pickup_hub, pickup_date, dropoff_date, total_amount, deposit, payment_id, payment_status, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed', NOW())`,
          [
            newRentalBooking.booking_id,
            bookedVendorUserId,
            newRentalBooking.customer_name,
            newRentalBooking.customer_email,
            newRentalBooking.customer_phone,
            newRentalBooking.driving_license,
            newRentalBooking.vehicle_name,
            newRentalBooking.category,
            newRentalBooking.daily_price,
            newRentalBooking.rental_days,
            newRentalBooking.pickup_hub,
            newRentalBooking.pickup_date,
            newRentalBooking.dropoff_date,
            newRentalBooking.total_amount,
            newRentalBooking.deposit,
            newRentalBooking.payment_id,
            newRentalBooking.payment_status
          ]
        );

        const optUser = getOptionalUser(req);
        await ensurePaymentTransactionsTable(conn);
        await conn.execute(
          `INSERT INTO payment_transactions (payment_ref, user_id, category, title, customer_name, customer_email, customer_phone, details_json, amount, razorpay_payment_id, status)
       VALUES (?, ?, 'rental', ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), razorpay_payment_id = VALUES(razorpay_payment_id)`,
          [
            newRentalBooking.booking_id,
            optUser?.userId || null,
            `${newRentalBooking.vehicle_name} (${newRentalBooking.rental_days} Days)`,
            newRentalBooking.customer_name,
            newRentalBooking.customer_email,
            newRentalBooking.customer_phone,
            JSON.stringify({
              hub: newRentalBooking.pickup_hub,
              pickupDate: newRentalBooking.pickup_date,
              dropoffDate: newRentalBooking.dropoff_date,
              deposit: newRentalBooking.deposit,
              license: newRentalBooking.driving_license
            }),
            newRentalBooking.total_amount,
            newRentalBooking.payment_id,
            newRentalBooking.payment_status === 'PAID' ? 'Paid' : 'Pending'
          ]
        );
        return res.status(201).json({ success: true, booking: newRentalBooking });
      } catch (err) {
        console.error('Rental book error:', err.message);
        return res.status(500).json({ message: 'Failed to create rental booking' });
      } finally {
        if (conn) conn.release();
      }
    });

    // Get User Rental Bookings (Protected)
    router.get('/rentals/my-bookings', authenticateToken, async (req, res) => {
      const userEmail = req.user?.email;
      const userId = req.user?.userId;
      let userRentals = [];

      try {
        const conn = await pool.getConnection();
        const [rows] = await conn.execute(
          'SELECT * FROM rental_bookings WHERE LOWER(TRIM(customer_email)) = LOWER(TRIM(?)) ORDER BY created_at DESC',
          [userEmail || '']
        );
        conn.release();
        if (rows && rows.length > 0) userRentals = rows;
      } catch (err) {
        // DB error fallback
      }

      // Combine with memory store matches
      const memoryMatches = rentalBookingsStore.filter(
        b => (b.customer_email && userEmail && b.customer_email.toLowerCase() === userEmail.toLowerCase()) || (userId && b.user_id === userId)
      );

      const mergedMap = new Map();
      [...userRentals, ...memoryMatches].forEach(item => {
        const key = item.booking_id || item.id;
        if (!mergedMap.has(key)) {
          mergedMap.set(key, item);
        }
      });

      res.json(Array.from(mergedMap.values()));
    });

    // Real-time Fleet Vehicles Store (DB-first with memory fallback)
    const rentalVehiclesMemoryStore = [];

    function mapRentalVehicleRow(row) {
      let features = [];
      if (Array.isArray(row.features)) features = row.features;
      else if (typeof row.features_json === 'string') {
        try { features = JSON.parse(row.features_json); } catch { }
      }
      return {
        id: row.id,
        vendorUserId: row.vendor_user_id || null,
        name: row.name,
        category: row.category || 'scooter',
        categoryLabel: row.category_label || row.categoryLabel || 'Scooter',
        badge: row.badge || 'Partner Fleet Live',
        image: row.image || 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&q=80&w=800',
        dailyPrice: Number(row.daily_price ?? row.dailyPrice ?? 500),
        hourlyPrice: Number(row.hourly_price ?? row.hourlyPrice ?? Math.round(Number(row.daily_price || 500) / 8)),
        engineCc: row.engine_cc || row.engineCc || 'Standard',
        transmission: row.transmission || 'Manual',
        mileage: row.mileage || '45 km/l',
        deposit: Number(row.deposit ?? 1000),
        seatingCapacity: Number(row.seating_capacity ?? row.seatingCapacity ?? 2),
        fuelType: row.fuel_type || row.fuelType || 'Petrol',
        hub: row.hub || 'Calangute Beach Central',
        status: row.status || 'Available',
        rating: Number(row.rating ?? 4.9),
        reviewCount: Number(row.review_count ?? row.reviewCount ?? 1),
        features: features.length > 0 ? features : ['GPS Tracked', 'Helmet Included', '24/7 Roadside Assist'],
        popularFor: row.popular_for || row.popularFor || `Pickup at ${row.hub || 'Goa Hub'}`,
        description: row.description || `Well-maintained ${row.name} verified by Sushegaad GOA Rental Partner.`,
        created_at: row.created_at
      };
    }

    // Public & Partner: GET All Rental Vehicles from TiDB (supports ?mine=true for Rental Partner own fleet)
    router.get('/rentals/vehicles', async (req, res) => {
      const includeAll = req.query.includeAll === 'true';
      const mineOnly = req.query.mine === 'true';
      const optUser = getOptionalUser(req);
      if (mineOnly && !optUser) {
        return res.status(401).json({ message: 'Authentication required to view partner fleet' });
      }
      try {
        const conn = await pool.getConnection();
        let rows;
        if (mineOnly && optUser.role !== 'admin') {
          [rows] = await conn.execute('SELECT * FROM rental_vehicles WHERE vendor_user_id = ? ORDER BY created_at DESC', [optUser.userId]);
        } else {
          const sql = (includeAll && optUser && ['rental', 'admin'].includes(optUser.role))
            ? 'SELECT * FROM rental_vehicles ORDER BY created_at DESC'
            : "SELECT * FROM rental_vehicles WHERE status = 'Available' ORDER BY created_at DESC";
          [rows] = await conn.execute(sql);
        }
        conn.release();
        return res.json(rows.map(mapRentalVehicleRow));
      } catch (err) {
        const list = includeAll
          ? rentalVehiclesMemoryStore
          : rentalVehiclesMemoryStore.filter(v => v.status === 'Available');
        return res.json(list.map(mapRentalVehicleRow));
      }
    });

    async function ensurePartnerApproved(conn, userId, email) {
      const [apps] = await conn.execute(
        'SELECT status FROM vendor_listings WHERE vendor_user_id = ? OR LOWER(TRIM(email)) = ?',
        [userId, String(email || '').toLowerCase().trim()]
      );
      if (apps.length > 0 && !apps.some((a) => a.status === 'Active' || a.status === 'Seasonal Pause')) {
        return false;
      }
      return true;
    }

    // Rental Partner & Admin: Add New Car / Scooter to TiDB Fleet
    router.post('/rentals/vehicles', authenticateToken, async (req, res) => {
      const role = req.user?.role;
      if (role !== 'rental' && role !== 'admin') {
        return res.status(403).json({ message: 'Access denied: Rental Partner privileges required' });
      }
      if (role === 'rental') {
        const checkConn = await pool.getConnection();
        try {
          const approved = await ensurePartnerApproved(checkConn, req.user.userId, req.user.email);
          if (!approved) {
            return res.status(403).json({ message: 'Your Rental Partner application is awaiting Administrator approval before adding fleet vehicles.' });
          }
        } finally {
          checkConn.release();
        }
      }

      const {
        name, category, categoryLabel, image, dailyPrice, transmission,
        fuelType, seatingCapacity, hub, engineCc, deposit, mileage, popularFor, description, badge
      } = req.body;

      if (!name || !dailyPrice) {
        return res.status(400).json({ message: 'Vehicle name and dailyPrice are required' });
      }

      const catRaw = (category || '').toLowerCase();
      const normalizedCategory = ['scooter', 'cruiser', 'sports', 'electric', 'jeep'].includes(catRaw)
        ? catRaw
        : (catRaw.includes('suv') || catRaw.includes('jeep') || catRaw.includes('car'))
          ? 'jeep'
          : catRaw.includes('ev') || catRaw.includes('electric')
            ? 'electric'
            : catRaw.includes('cruiser')
              ? 'cruiser'
              : 'scooter';

      const defaultImg = normalizedCategory === 'jeep'
        ? 'https://images.unsplash.com/photo-1533473359338-05a7c075a9a7?auto=format&fit=crop&q=80&w=900'
        : 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&q=80&w=900';

      const id = `rv-${Date.now()}`;
      const priceNum = Number(dailyPrice) || 500;
      const features = ['GPS Enabled', 'Free Helpline', 'Zero Hidden Charges'];
      const rowObj = {
        id,
        vendor_user_id: req.user?.userId || null,
        name: String(name).trim(),
        category: normalizedCategory,
        category_label: categoryLabel || (normalizedCategory === 'jeep' ? '4x4 Jeep / Car' : 'Scooter / Bike'),
        badge: badge || 'Live Partner Fleet',
        image: image || defaultImg,
        daily_price: priceNum,
        hourly_price: Math.max(50, Math.round(priceNum / 8)),
        engine_cc: engineCc || (normalizedCategory === 'jeep' ? '1500cc / SUV' : '125cc'),
        transmission: transmission || (normalizedCategory === 'scooter' ? 'Automatic' : 'Manual'),
        mileage: mileage || (normalizedCategory === 'jeep' ? '16 km/l' : '45 km/l'),
        deposit: Number(deposit) || (normalizedCategory === 'jeep' ? 3000 : 1000),
        seating_capacity: Number(seatingCapacity) || (normalizedCategory === 'jeep' ? 4 : 2),
        fuel_type: fuelType || (normalizedCategory === 'electric' ? 'Electric' : 'Petrol'),
        hub: hub || 'Calangute Beach Central',
        status: 'Available',
        rating: 4.9,
        review_count: 1,
        features_json: JSON.stringify(features),
        popular_for: popularFor || `Available at ${hub || 'Goa Hub'}`,
        description: description || `Verified ${String(name).trim()} available for instant pickup across Goa.`
      };

      rentalVehiclesMemoryStore.unshift(rowObj);
      try {
        const conn = await pool.getConnection();
        await conn.execute(
          `INSERT INTO rental_vehicles
       (id, vendor_user_id, name, category, category_label, badge, image, daily_price, hourly_price, engine_cc, transmission, mileage, deposit, seating_capacity, fuel_type, hub, status, rating, review_count, features_json, popular_for, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Available', ?, ?, ?, ?, ?)`,
          [
            rowObj.id, rowObj.vendor_user_id, rowObj.name, rowObj.category, rowObj.category_label,
            rowObj.badge, rowObj.image, rowObj.daily_price, rowObj.hourly_price, rowObj.engine_cc,
            rowObj.transmission, rowObj.mileage, rowObj.deposit, rowObj.seating_capacity, rowObj.fuel_type,
            rowObj.hub, rowObj.rating, rowObj.review_count, rowObj.features_json, rowObj.popular_for, rowObj.description
          ]
        );
        conn.release();
      } catch (err) {
        console.warn('[Rental Vehicle DB Insert Notice]:', err.message);
      }

      res.status(201).json({ success: true, vehicle: mapRentalVehicleRow(rowObj) });
    });

    // Rental Partner & Admin: Update Vehicle Status / Price / Hub
    router.put('/rentals/vehicles/:id', authenticateToken, async (req, res) => {
      const role = req.user?.role;
      if (role !== 'rental' && role !== 'admin') {
        return res.status(403).json({ message: 'Access denied' });
      }
      const { id } = req.params;
      const { status, dailyPrice, hub, name, description, image, deposit } = req.body;

      const mem = rentalVehiclesMemoryStore.find(v => v.id === id);
      if (mem) {
        if (status) mem.status = status;
        if (dailyPrice !== undefined) mem.daily_price = Number(dailyPrice);
        if (hub) mem.hub = hub;
        if (name) mem.name = String(name).trim();
        if (description) mem.description = description;
        if (image) mem.image = image;
        if (deposit !== undefined) mem.deposit = Number(deposit);
      }

      try {
        const conn = await pool.getConnection();
        if (role === 'rental') {
          const approved = await ensurePartnerApproved(conn, req.user.userId, req.user.email);
          if (!approved) {
            conn.release();
            return res.status(403).json({ message: 'Pending rental partners cannot modify fleet until approved.' });
          }
        }
        const [existing] = await conn.execute('SELECT vendor_user_id FROM rental_vehicles WHERE id = ?', [id]);
        if (existing.length === 0) {
          conn.release();
          return res.status(404).json({ message: 'Vehicle not found' });
        }
        if (role !== 'admin' && existing[0].vendor_user_id !== req.user.userId) {
          conn.release();
          return res.status(403).json({ message: 'You can only update vehicles in your own fleet' });
        }
        const sets = [];
        const params = [];
        if (status) { sets.push('status = ?'); params.push(status); }
        if (dailyPrice !== undefined) { sets.push('daily_price = ?'); params.push(Number(dailyPrice)); }
        if (hub) { sets.push('hub = ?'); params.push(hub); }
        if (name) { sets.push('name = ?'); params.push(String(name).trim()); }
        if (description) { sets.push('description = ?'); params.push(description); }
        if (image) { sets.push('image = ?'); params.push(image); }
        if (deposit !== undefined) { sets.push('deposit = ?'); params.push(Number(deposit)); }
        if (sets.length > 0) {
          params.push(id);
          await conn.execute(`UPDATE rental_vehicles SET ${sets.join(', ')} WHERE id = ?`, params);
        }
        conn.release();
      } catch (err) {
        console.warn('[Update Vehicle DB Notice]:', err.message);
      }

      res.json({ success: true, id, status });
    });

    // Rental Partner & Admin: Remove Vehicle from Fleet
    router.delete('/rentals/vehicles/:id', authenticateToken, async (req, res) => {
      const role = req.user?.role;
      if (role !== 'rental' && role !== 'admin') {
        return res.status(403).json({ message: 'Access denied' });
      }
      const { id } = req.params;

      try {
        const conn = await pool.getConnection();
        if (role === 'rental') {
          const approved = await ensurePartnerApproved(conn, req.user.userId, req.user.email);
          if (!approved) {
            conn.release();
            return res.status(403).json({ message: 'Pending rental partners cannot remove vehicles until approved.' });
          }
        }
        const [existing] = await conn.execute('SELECT vendor_user_id FROM rental_vehicles WHERE id = ?', [id]);
        if (existing.length === 0) {
          conn.release();
          return res.status(404).json({ message: 'Vehicle not found' });
        }
        if (role !== 'admin' && existing[0].vendor_user_id !== req.user.userId) {
          conn.release();
          return res.status(403).json({ message: 'You can only remove vehicles from your own fleet' });
        }
        await conn.execute('DELETE FROM rental_vehicles WHERE id = ?', [id]);
        conn.release();
      } catch (err) { }

      const idx = rentalVehiclesMemoryStore.findIndex(v => v.id === id);
      if (idx !== -1) rentalVehiclesMemoryStore.splice(idx, 1);

      res.json({ success: true, id });
    });

    // Rental Partner & Admin: GET Scoped Rental Bookings
    router.get('/rentals/partner-bookings', authenticateToken, async (req, res) => {
      const role = req.user?.role;
      if (role !== 'rental' && role !== 'admin') {
        return res.status(403).json({ message: 'Access denied: Rental Partner privileges required' });
      }
      try {
        const conn = await pool.getConnection();
        const [rows] = role === 'admin'
          ? await conn.execute('SELECT * FROM rental_bookings ORDER BY created_at DESC')
          : await conn.execute(
            'SELECT * FROM rental_bookings WHERE vendor_user_id = ? ORDER BY created_at DESC',
            [req.user.userId]
          );
        conn.release();
        return res.json(rows || []);
      } catch (err) {
        return res.status(500).json({ message: 'Failed to load rental bookings' });
      }
    });

    // Rental Partner & Admin: Update Scoped Rental Booking Status
    router.put('/rentals/partner-bookings/:id/status', authenticateToken, async (req, res) => {
      const role = req.user?.role;
      if (role !== 'rental' && role !== 'admin') {
        return res.status(403).json({ message: 'Access denied: Rental Partner privileges required' });
      }
      const { id } = req.params;
      const { status } = req.body;

      try {
        const conn = await pool.getConnection();
        if (role === 'rental') {
          const approved = await ensurePartnerApproved(conn, req.user.userId, req.user.email);
          if (!approved) {
            conn.release();
            return res.status(403).json({ message: 'Pending rental partners cannot manage bookings until approved.' });
          }
          const [bRows] = await conn.execute('SELECT vendor_user_id FROM rental_bookings WHERE id = ? OR booking_id = ?', [id, id]);
          if (bRows.length === 0) {
            conn.release();
            return res.status(404).json({ message: 'Rental booking not found' });
          }
          if (bRows[0].vendor_user_id !== req.user.userId) {
            conn.release();
            return res.status(403).json({ message: 'You can only update bookings for your own fleet' });
          }
        }
        await conn.execute('UPDATE rental_bookings SET status = ? WHERE id = ? OR booking_id = ?', [status, id, id]);
        conn.release();
        return res.json({ success: true, status });
      } catch (err) {
        return res.status(500).json({ message: 'Failed to update rental booking status' });
      }
    });

    // Admin: GET All Rental Bookings (Protected)
    router.get('/admin/rental-bookings', authenticateToken, verifyAdmin, async (req, res) => {
      try {
        const conn = await pool.getConnection();
        const [rows] = await conn.execute('SELECT * FROM rental_bookings ORDER BY created_at DESC');
        conn.release();
        if (rows && rows.length > 0) return res.json(rows);
      } catch (err) {
        // DB fallback
      }
      res.json(rentalBookingsStore);
    });

    // Admin: Update Rental Booking Status (Protected)
    router.put('/admin/rental-bookings/:id/status', authenticateToken, verifyAdmin, async (req, res) => {
      const { id } = req.params;
      const { status } = req.body;

      const booking = rentalBookingsStore.find(b => b.id === id || b.booking_id === id);
      if (booking) booking.status = status || booking.status;

      try {
        const conn = await pool.getConnection();
        await conn.execute('UPDATE rental_bookings SET status = ? WHERE id = ? OR booking_id = ?', [status, id, id]);
        conn.release();
      } catch (err) { }

      res.json({ success: true, status });
    });

    // Memory fallback store for vendor listings & partners
    const vendorListingsStore = [
      {
        id: 'v-101',
        title: 'Curlies Beach Shack & Sunset Deck',
        type: 'Beach Shack',
        location: 'Anjuna Beach',
        ownerName: 'Mario D\'Souza',
        email: 'mario@curliesgoa.com',
        phone: '+91 9822112233',
        licenseNumber: 'GOA-TSM-2026-981',
        capacityOrInventory: '40 Beach Tables & Sunbeds',
        registeredAt: '12 Jul 2026',
        status: 'Active'
      },
      {
        id: 'v-102',
        title: 'Calangute Extreme Jet Ski & Paragliding',
        type: 'Water Sports Operator',
        location: 'Calangute Beach',
        ownerName: 'Rahul Naik',
        email: 'rahul@watersportsgoa.com',
        phone: '+91 9890445566',
        licenseNumber: 'GOA-WS-2026-442',
        capacityOrInventory: '12 Speedboats & Jetskis',
        registeredAt: '24 Jul 2026',
        status: 'Pending Review'
      }
    ];

    // GET Vendor Listings (Admin sees all incl. documents & pending; Public/non-admin sees Active public listings only)
    router.get('/vendors/listings', async (req, res) => {
      const optUser = getOptionalUser(req);
      const isAdmin = optUser?.role === 'admin';
      const statusFilter = isAdmin ? req.query.status : 'Active';
      try {
        const conn = await pool.getConnection();
        const sql = statusFilter
          ? 'SELECT * FROM vendor_listings WHERE status = ? ORDER BY created_at DESC'
          : 'SELECT * FROM vendor_listings ORDER BY created_at DESC';
        const rows = await conn.execute(sql, statusFilter ? [statusFilter] : []);
        conn.release();
        const normalized = (rows[0] || []).map((r) => {
          if (!isAdmin) {
            const { documents_json, rejection_reason, email, ...publicFields } = r;
            return publicFields;
          }
          let parsedDocs = {};
          try {
            parsedDocs = typeof r.documents_json === 'string' && r.documents_json ? JSON.parse(r.documents_json) : {};
          } catch {}
          return { ...r, documents: parsedDocs };
        });
        return res.json(normalized);
      } catch (err) {
        console.warn('[Vendors listings query error]:', err.message);
        const list = (statusFilter
          ? vendorListingsStore.filter(v => v.status === statusFilter)
          : vendorListingsStore).map((v) => {
            if (isAdmin) return v;
            const { documents, email, ...pub } = v;
            return pub;
          });
        return res.json(list);
      }
    });

    // Local Business Partner: Real-Time Dashboard Summary (strictly scoped by owner unless Admin)
    router.get('/vendors/dashboard-summary', authenticateToken, async (req, res) => {
      const role = req.user?.role;
      const userId = req.user?.userId;
      const userEmail = (req.user?.email || '').toLowerCase().trim();
      if (role !== 'vendor' && role !== 'admin') {
        return res.status(403).json({ message: 'Local Business Partner access required' });
      }
      try {
        const conn = await pool.getConnection();
        const [listings] = role === 'admin'
          ? await conn.execute('SELECT * FROM vendor_listings ORDER BY created_at DESC')
          : await conn.execute(
            'SELECT * FROM vendor_listings WHERE vendor_user_id = ? OR LOWER(TRIM(email)) = ? ORDER BY created_at DESC',
            [userId, userEmail]
          );
        const [products] = role === 'admin'
          ? await conn.execute('SELECT * FROM marketplace_products ORDER BY created_at DESC')
          : await conn.execute('SELECT * FROM marketplace_products WHERE vendor_user_id = ? ORDER BY created_at DESC', [userId]);
        await ensurePaymentTransactionsTable(conn);
        const [allOrders] = await conn.execute(
          "SELECT * FROM payment_transactions WHERE category = 'culinary' ORDER BY created_at DESC LIMIT 50"
        );
        const myTitles = new Set((listings || []).map((l) => String(l.title || '').toLowerCase().trim()).filter(Boolean));
        const scopedOrders = role === 'admin'
          ? (allOrders || [])
          : (allOrders || []).filter((o) => {
              const t = String(o.title || '').toLowerCase();
              return Array.from(myTitles).some((mt) => mt && t.includes(mt));
            });
        const [enquiries] = role === 'admin'
          ? await conn.execute('SELECT * FROM business_enquiries ORDER BY created_at DESC LIMIT 50')
          : await conn.execute('SELECT * FROM business_enquiries WHERE partner_user_id = ? ORDER BY created_at DESC LIMIT 50', [userId]);
        conn.release();
        const totalRevenue = scopedOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
        return res.json({
          listings: listings || [],
          products: products || [],
          enquiries: enquiries || [],
          orders: scopedOrders.map(o => ({
            ...o,
            details: o.details_json ? (() => { try { return JSON.parse(o.details_json); } catch { return {}; } })() : {}
          })),
          totalRevenue,
          totalOrders: scopedOrders.length
        });
      } catch (err) {
        return res.status(500).json({ message: 'Failed to load local business summary' });
      }
    });

    // Local Business Partner: Toggle open / seasonal pause ONLY for own approved listings
    router.put('/vendors/listings/:id/status', authenticateToken, async (req, res) => {
      const role = req.user?.role;
      if (role !== 'vendor' && role !== 'admin') {
        return res.status(403).json({ message: 'Access denied' });
      }
      const { id } = req.params;
      const { status } = req.body;
      if (status !== 'Active' && status !== 'Seasonal Pause') {
        return res.status(400).json({ message: 'Partners may only toggle between Active and Seasonal Pause' });
      }
      try {
        const conn = await pool.getConnection();
        const [rows] = await conn.execute('SELECT status, vendor_user_id FROM vendor_listings WHERE id = ?', [id]);
        if (rows.length === 0) {
          conn.release();
          return res.status(404).json({ message: 'Listing not found' });
        }
        if (role !== 'admin' && rows[0].vendor_user_id !== req.user.userId) {
          conn.release();
          return res.status(403).json({ message: 'You can only update your own listing status' });
        }
        if (rows[0].status !== 'Active' && rows[0].status !== 'Seasonal Pause' && role !== 'admin') {
          conn.release();
          return res.status(403).json({ message: 'Listing must be approved by an Administrator first' });
        }
        await conn.execute('UPDATE vendor_listings SET status = ? WHERE id = ?', [status, id]);
        conn.release();
        return res.json({ success: true, id, status });
      } catch (err) {
        return res.status(500).json({ message: 'Failed to update listing status' });
      }
    });

    // POST Register Vendor / Submit Listing (authenticated partner or open submission tied to user if signed in)
    router.post('/vendors/listings', async (req, res) => {
      const optUser = getOptionalUser(req);
      const {
        title, type, location, taluka, village, description, priceRange,
        ownershipType, womenLed, imageUrl, ownerName, email, phone, licenseNumber,
        capacityOrInventory, documents
      } = req.body;
      if (!title || !location) {
        return res.status(400).json({ message: 'Business title and location are required.' });
      }
      const newListing = {
        id: `v-${Date.now()}`,
        vendor_user_id: optUser?.userId || null,
        title: String(title).trim(),
        type: type || 'Beach Shack',
        location: String(location).trim(),
        taluka: taluka || null,
        village: village || null,
        description: description || null,
        priceRange: priceRange || null,
        ownershipType: ownershipType || 'Independent Local',
        womenLed: Boolean(womenLed),
        imageUrl: imageUrl || null,
        ownerName: ownerName || 'Goan Partner',
        email: email || optUser?.email || 'partner@shackgoa.com',
        phone: phone || '+91 98221XXXXX',
        licenseNumber: licenseNumber || 'GOA-TSM-2026-PENDING',
        capacityOrInventory: capacityOrInventory || '25 Units',
        documents: documents || {},
        registeredAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
        status: 'Pending Review',
        verification_tier: 'Pending Verification',
        activeBookings: 0,
        revenueThisMonth: 0,
        rating: 5.0
      };
      vendorListingsStore.unshift(newListing);

      try {
        const conn = await pool.getConnection();
        await conn.execute(
          `INSERT INTO vendor_listings
       (id, vendor_user_id, title, type, location, taluka, village, description, price_range, image_url, ownership_type, women_led, owner_name, email, phone, license_number, capacity_inventory, documents_json, status, verification_tier)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Review', 'Pending Verification')`,
          [
            newListing.id, newListing.vendor_user_id, newListing.title, newListing.type, newListing.location,
            newListing.taluka, newListing.village, newListing.description, newListing.priceRange, newListing.imageUrl,
            newListing.ownershipType, newListing.womenLed ? 1 : 0, newListing.ownerName, newListing.email,
            newListing.phone, newListing.licenseNumber, newListing.capacityOrInventory, JSON.stringify(newListing.documents)
          ]
        );
        conn.release();
      } catch (err) {
        console.warn('[Vendor Listing DB Insert Notice]:', err.message);
      }

      res.status(201).json({ success: true, listing: newListing });
    });

    // PUT Admin Approve Vendor Listing (Protected + Audit Logged)
    router.put('/admin/vendors/listings/:id/approve', authenticateToken, verifyAdmin, async (req, res) => {
      const { id } = req.params;
      const tier = req.body?.verificationTier === 'Community Vouched' ? 'Community Vouched' : 'Platform Verified';
      const item = vendorListingsStore.find(v => v.id === id);
      if (item) {
        item.status = 'Active';
        item.verification_tier = tier;
        item.rejection_reason = null;
      }

      try {
        const conn = await pool.getConnection();
        await conn.execute(
          "UPDATE vendor_listings SET status = 'Active', verification_tier = ?, rejection_reason = NULL WHERE id = ?",
          [tier, id]
        );
        await logAdminAudit(conn, req.user.userId, 'APPROVE_VENDOR_LISTING', 'vendor_listing', id, tier);
        conn.release();
        return res.json({ success: true, id, status: 'Active', verification_tier: tier });
      } catch (err) {
        console.error('Approve vendor listing error:', err.message);
        return res.status(500).json({ message: 'Failed to approve vendor listing' });
      }
    });

    // PUT Admin Reject Vendor Listing (Protected + Audit Logged)
    router.put('/admin/vendors/listings/:id/reject', authenticateToken, verifyAdmin, async (req, res) => {
      const { id } = req.params;
      const reason = String(req.body?.rejectionReason || 'Rejected during verification review').trim();
      const item = vendorListingsStore.find(v => v.id === id);
      if (item) {
        item.status = 'Rejected';
        item.verification_tier = 'Rejected';
        item.rejection_reason = reason;
      }

      try {
        const conn = await pool.getConnection();
        await conn.execute(
          "UPDATE vendor_listings SET status = 'Rejected', verification_tier = 'Rejected', rejection_reason = ? WHERE id = ?",
          [reason, id]
        );
        await logAdminAudit(conn, req.user.userId, 'REJECT_VENDOR_LISTING', 'vendor_listing', id, reason);
        conn.release();
        return res.json({ success: true, id, status: 'Rejected', rejectionReason: reason });
      } catch (err) {
        console.error('Reject vendor listing error:', err.message);
        return res.status(500).json({ message: 'Failed to reject vendor listing' });
      }
    });

    // --- UNIFIED RAZORPAY PAYMENT GATEWAY & PAYMENT HISTORY ---
    const paymentTransactionsMemoryStore = [];

    function getOptionalUser(req) {
      try {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];
        if (!token) return null;
        return jwt.verify(token, jwtSecret);
      } catch {
        return null;
      }
    }

    async function ensurePaymentTransactionsTable(conn) {
      await conn.execute(`
    CREATE TABLE IF NOT EXISTS payment_transactions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      payment_ref VARCHAR(60) NOT NULL UNIQUE,
      user_id INT DEFAULT NULL,
      category VARCHAR(50) NOT NULL,
      title VARCHAR(255) NOT NULL,
      customer_name VARCHAR(255) NOT NULL,
      customer_email VARCHAR(255) NOT NULL,
      customer_phone VARCHAR(50) DEFAULT NULL,
      details_json LONGTEXT,
      amount DECIMAL(10, 2) NOT NULL,
      currency VARCHAR(10) DEFAULT 'INR',
      razorpay_order_id VARCHAR(100) DEFAULT NULL,
      razorpay_payment_id VARCHAR(100) DEFAULT NULL,
      status VARCHAR(50) DEFAULT 'Pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
    }

    // Generic Razorpay Checkout Initialization (Bundle Builder, Culinary Dining, Marketplace, etc.)
    router.post('/payments/checkout', async (req, res) => {
      const { category, title, amount, customer, details } = req.body;
      const parsedAmount = Number(amount);

      if (!category || !title || !parsedAmount || parsedAmount <= 0) {
        return res.status(400).json({ message: 'Valid category, title, and amount are required.' });
      }
      if (!customer || !customer.name || !customer.email || !customer.phone) {
        return res.status(400).json({ message: 'Customer name, email, and phone are required.' });
      }

      const prefixMap = { bundle: 'BND', culinary: 'CUL', marketplace: 'MKT', tour: 'TUR', rental: 'RNT' };
      const prefix = prefixMap[category] || 'PAY';
      const paymentRef = `${prefix}-${Date.now().toString().slice(-6)}`;
      const amountPaise = Math.round(parsedAmount * 100);
      const optUser = getOptionalUser(req);

      let razorpayOrder = null;
      try {
        razorpayOrder = await razorpay.orders.create({
          amount: amountPaise,
          currency: 'INR',
          receipt: paymentRef
        });
      } catch (rzpErr) {
        console.warn('[Unified Razorpay Order Notice]:', rzpErr?.error?.description || rzpErr.message);
      }

      const razorpayOrderId = razorpayOrder?.id || `mock_order_${paymentRef}`;
      const record = {
        payment_ref: paymentRef,
        user_id: optUser?.userId || null,
        category,
        title,
        customer_name: customer.name,
        customer_email: customer.email,
        customer_phone: customer.phone,
        details_json: JSON.stringify(details || {}),
        amount: parsedAmount,
        currency: 'INR',
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: null,
        status: 'Pending',
        created_at: new Date().toISOString()
      };

      let conn = null;
      try {
        conn = await pool.getConnection();
        await ensurePaymentTransactionsTable(conn);
        await conn.execute(
          `INSERT INTO payment_transactions (payment_ref, user_id, category, title, customer_name, customer_email, customer_phone, details_json, amount, currency, razorpay_order_id, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'INR', ?, 'Pending')`,
          [paymentRef, record.user_id, category, title, customer.name, customer.email, customer.phone, record.details_json, parsedAmount, razorpayOrderId]
        );
      } catch (dbErr) {
        console.warn('[Unified Checkout DB Notice]:', dbErr.message);
        paymentTransactionsMemoryStore.unshift(record);
      } finally {
        if (conn) conn.release();
      }

      res.status(201).json({
        success: true,
        paymentRef,
        razorpayOrderId,
        amount: razorpayOrder?.amount || amountPaise,
        currency: razorpayOrder?.currency || 'INR',
        keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_TDstsI3dZOt2yf'
      });
    });

    // Generic Razorpay Verification for Unified Checkout
    router.post('/payments/verify-order', async (req, res) => {
      const { paymentRef, razorpayPaymentId, razorpayOrderId, razorpaySignature } = req.body;
      if (!paymentRef || !razorpayPaymentId) {
        return res.status(400).json({ message: 'Missing payment verification details.' });
      }

      if (String(razorpayOrderId || '').startsWith('order_') && process.env.RAZORPAY_KEY_SECRET) {
        if (!razorpaySignature) {
          return res.status(400).json({ message: 'Missing Razorpay payment signature.' });
        }
        const expectedSignature = crypto
          .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
          .update(`${razorpayOrderId}|${razorpayPaymentId}`)
          .digest('hex');
        if (expectedSignature !== razorpaySignature) {
          return res.status(400).json({ message: 'Payment signature verification failed.' });
        }
      }

      let paymentRecord = paymentTransactionsMemoryStore.find(p => p.payment_ref === paymentRef) || null;
      let conn = null;
      try {
        conn = await pool.getConnection();
        await ensurePaymentTransactionsTable(conn);
        await conn.execute(
          `UPDATE payment_transactions SET status = 'Paid', razorpay_payment_id = ? WHERE payment_ref = ?`,
          [razorpayPaymentId, paymentRef]
        );
        const [rows] = await conn.execute('SELECT * FROM payment_transactions WHERE payment_ref = ?', [paymentRef]);
        if (rows && rows.length > 0) {
          paymentRecord = rows[0];
          await conn.execute(
            `INSERT INTO contact_messages (name, email, phone, subject, message, created_at)
         VALUES (?, ?, ?, ?, ?, NOW())`,
            [
              paymentRecord.customer_name,
              paymentRecord.customer_email,
              paymentRecord.customer_phone || '',
              `Payment Received (${paymentRef}) - ${paymentRecord.category}`,
              `Title: ${paymentRecord.title}\nAmount: ₹${paymentRecord.amount}\nRazorpay ID: ${razorpayPaymentId}\nDetails: ${paymentRecord.details_json || '{}'}`
            ]
          );
        }
      } catch (dbErr) {
        console.warn('[Unified Verify DB Notice]:', dbErr.message);
        if (paymentRecord) {
          paymentRecord.status = 'Paid';
          paymentRecord.razorpay_payment_id = razorpayPaymentId;
        }
      } finally {
        if (conn) conn.release();
      }

      if (paymentRecord) {
        emailService.sendPaymentReceiptEmail({
          paymentRef,
          category: paymentRecord.category,
          title: paymentRecord.title,
          customerName: paymentRecord.customer_name,
          customerEmail: paymentRecord.customer_email,
          amount: paymentRecord.amount,
          paymentId: razorpayPaymentId
        }).catch(err => console.error('Receipt email error:', err.message));
      }

      res.json({
        success: true,
        paymentRef,
        paymentId: razorpayPaymentId,
        payment: paymentRecord,
        message: 'Payment verified and confirmed!'
      });
    });

    // Get Logged-in User's Full Payment History across all sections
    router.get('/payments/my', authenticateToken, async (req, res) => {
      const userId = req.user.userId;
      let userEmail = req.user.email || '';
      const allPayments = [];
      const seenRefs = new Set();

      const pushUnique = (item) => {
        const key = String(item.payment_ref || item.id);
        if (!seenRefs.has(key)) {
          seenRefs.add(key);
          allPayments.push(item);
        }
      };

      let conn = null;
      try {
        conn = await pool.getConnection();
        await ensurePaymentTransactionsTable(conn);

        if (!userEmail) {
          const [uRows] = await conn.execute('SELECT email FROM users WHERE id = ?', [userId]);
          if (uRows && uRows.length > 0) userEmail = uRows[0].email;
        }

        const [txRows] = await conn.execute(
          `SELECT * FROM payment_transactions
       WHERE (user_id = ? OR LOWER(customer_email) = LOWER(?))
       ORDER BY created_at DESC`,
          [userId, userEmail]
        );
        for (const r of txRows) {
          pushUnique({
            ...r,
            details: (() => { try { return JSON.parse(r.details_json || '{}'); } catch { return {}; } })()
          });
        }

        // Also include legacy confirmed tour bookings if not already in payment_transactions
        const [bRows] = await conn.execute(
          `SELECT b.*, u.full_name, u.email, u.phone FROM bookings b
       LEFT JOIN users u ON b.user_id = u.id
       WHERE b.user_id = ? AND b.status IN ('confirmed', 'Confirmed', 'paid', 'Paid')
       ORDER BY b.created_at DESC`,
          [userId]
        );
        for (const b of bRows) {
          pushUnique({
            payment_ref: `TOUR-${b.id}`,
            user_id: b.user_id,
            category: 'tour',
            title: resolveTourTitle(b.booked_tour_title, b.tour_id),
            customer_name: b.full_name || 'Traveler',
            customer_email: b.email || userEmail,
            customer_phone: b.phone || '',
            details: { bookingDate: b.booking_date, guests: b.guests || 1 },
            amount: Number(b.total_price || 0),
            currency: 'INR',
            razorpay_order_id: null,
            razorpay_payment_id: `TOUR_TXN_${b.id}`,
            status: 'Paid',
            created_at: b.created_at
          });
        }

        // Also include marketplace_orders matching user email
        try {
          const [mRows] = await conn.execute(
            `SELECT * FROM marketplace_orders WHERE LOWER(customer_email) = LOWER(?) AND status = 'Paid' ORDER BY created_at DESC`,
            [userEmail]
          );
          for (const m of mRows) {
            pushUnique({
              payment_ref: m.order_ref,
              category: 'marketplace',
              title: `Marketplace Order (${m.order_ref})`,
              customer_name: m.customer_name,
              customer_email: m.customer_email,
              customer_phone: m.customer_phone,
              details: {
                items: (() => { try { return JSON.parse(m.items_json || '[]'); } catch { return []; } })(),
                address: m.shipping_address
              },
              amount: Number(m.total_amount || 0),
              currency: 'INR',
              razorpay_order_id: m.razorpay_order_id,
              razorpay_payment_id: m.razorpay_payment_id,
              status: m.status,
              created_at: m.created_at
            });
          }
        } catch { }

        // Also include rental_bookings matching user email
        try {
          const [rRows] = await conn.execute(
            `SELECT * FROM rental_bookings WHERE LOWER(customer_email) = LOWER(?) ORDER BY created_at DESC`,
            [userEmail]
          );
          for (const r of rRows) {
            pushUnique({
              payment_ref: r.booking_id,
              category: 'rental',
              title: `${r.vehicle_name} (${r.rental_days} Days)`,
              customer_name: r.customer_name,
              customer_email: r.customer_email,
              customer_phone: r.customer_phone,
              details: { hub: r.pickup_hub, pickupDate: r.pickup_date, dropoffDate: r.dropoff_date, deposit: r.deposit },
              amount: Number(r.total_amount || 0),
              currency: 'INR',
              razorpay_order_id: null,
              razorpay_payment_id: r.payment_id,
              status: r.payment_status === 'PAID' ? 'Paid' : r.payment_status,
              created_at: r.created_at
            });
          }
        } catch { }
      } catch (err) {
        console.warn('[My Payments DB Notice]:', err.message);
        for (const p of paymentTransactionsMemoryStore) {
          if (p.user_id === userId || (userEmail && p.customer_email?.toLowerCase() === userEmail.toLowerCase())) {
            pushUnique(p);
          }
        }
      } finally {
        if (conn) conn.release();
      }

      allPayments.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      res.json(allPayments);
    });

    // Admin: View ALL Platform Payments across Marketplace, Bundles, Culinary, Tours, Rentals
    router.get('/admin/payments', authenticateToken, verifyAdmin, async (req, res) => {
      const allPayments = [];
      const seenRefs = new Set();

      const pushUnique = (item) => {
        const key = String(item.payment_ref || item.id);
        if (!seenRefs.has(key)) {
          seenRefs.add(key);
          allPayments.push(item);
        }
      };

      let conn = null;
      try {
        conn = await pool.getConnection();
        await ensurePaymentTransactionsTable(conn);

        const [txRows] = await conn.execute('SELECT * FROM payment_transactions ORDER BY created_at DESC');
        for (const r of txRows) {
          pushUnique({
            ...r,
            details: (() => { try { return JSON.parse(r.details_json || '{}'); } catch { return {}; } })()
          });
        }

        const [bRows] = await conn.execute(
          `SELECT b.*, u.full_name, u.email, u.phone FROM bookings b
       LEFT JOIN users u ON b.user_id = u.id
       WHERE b.status IN ('confirmed', 'Confirmed', 'paid', 'Paid')
       ORDER BY b.created_at DESC`
        );
        for (const b of bRows) {
          pushUnique({
            payment_ref: `TOUR-${b.id}`,
            user_id: b.user_id,
            category: 'tour',
            title: resolveTourTitle(b.booked_tour_title, b.tour_id),
            customer_name: b.full_name || 'Traveler',
            customer_email: b.email || '',
            customer_phone: b.phone || '',
            details: { bookingDate: b.booking_date, guests: b.guests || 1 },
            amount: Number(b.total_price || 0),
            currency: 'INR',
            razorpay_order_id: null,
            razorpay_payment_id: `TOUR_TXN_${b.id}`,
            status: 'Paid',
            created_at: b.created_at
          });
        }

        try {
          const [mRows] = await conn.execute('SELECT * FROM marketplace_orders ORDER BY created_at DESC');
          for (const m of mRows) {
            pushUnique({
              payment_ref: m.order_ref,
              category: 'marketplace',
              title: `Marketplace Order (${m.order_ref})`,
              customer_name: m.customer_name,
              customer_email: m.customer_email,
              customer_phone: m.customer_phone,
              details: {
                items: (() => { try { return JSON.parse(m.items_json || '[]'); } catch { return []; } })(),
                address: m.shipping_address
              },
              amount: Number(m.total_amount || 0),
              currency: 'INR',
              razorpay_order_id: m.razorpay_order_id,
              razorpay_payment_id: m.razorpay_payment_id,
              status: m.status,
              created_at: m.created_at
            });
          }
        } catch { }

        try {
          const [rRows] = await conn.execute('SELECT * FROM rental_bookings ORDER BY created_at DESC');
          for (const r of rRows) {
            pushUnique({
              payment_ref: r.booking_id,
              category: 'rental',
              title: `${r.vehicle_name} (${r.rental_days} Days)`,
              customer_name: r.customer_name,
              customer_email: r.customer_email,
              customer_phone: r.customer_phone,
              details: { hub: r.pickup_hub, pickupDate: r.pickup_date, dropoffDate: r.dropoff_date, deposit: r.deposit },
              amount: Number(r.total_amount || 0),
              currency: 'INR',
              razorpay_order_id: null,
              razorpay_payment_id: r.payment_id,
              status: r.payment_status === 'PAID' ? 'Paid' : r.payment_status,
              created_at: r.created_at
            });
          }
        } catch { }
      } catch (err) {
        console.warn('[Admin Payments DB Notice]:', err.message);
        for (const p of paymentTransactionsMemoryStore) pushUnique(p);
      } finally {
        if (conn) conn.release();
      }

      allPayments.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      res.json(allPayments);
    });

    // --- AUTHENTIC GOAN MARKETPLACE RAZORPAY CHECKOUT ---
    const marketplaceOrdersMemoryStore = [];

    router.post('/marketplace/checkout', async (req, res) => {
      const { items, customer } = req.body;
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ message: 'Cart is empty.' });
      }
      if (!customer || !customer.name || !customer.email || !customer.phone || !customer.address) {
        return res.status(400).json({ message: 'Customer name, email, phone, and delivery address are required.' });
      }

      // Recompute authoritative item prices from DB / catalog instead of trusting client prices
      const catalogPriceMap = new Map(SEEDED_MARKETPLACE_PRODUCTS.map(p => [p.id, Number(p.price)]));
      try {
        const pConn = await pool.getConnection();
        const [dbProds] = await pConn.execute("SELECT id, price FROM marketplace_products WHERE status = 'Active'");
        pConn.release();
        for (const row of dbProds) catalogPriceMap.set(String(row.id), Number(row.price));
      } catch { }

      const sanitizedItems = items.map(item => {
        const serverPrice = catalogPriceMap.get(String(item.id));
        return {
          ...item,
          price: serverPrice && serverPrice > 0 ? serverPrice : (Number(item.price) || 0),
          quantity: Math.max(1, parseInt(item.quantity, 10) || 1)
        };
      });

      const totalAmount = sanitizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

      if (totalAmount <= 0) {
        return res.status(400).json({ message: 'Invalid order amount.' });
      }

      const orderRef = `MKT-${Date.now().toString().slice(-6)}`;
      const amountPaise = Math.round(totalAmount * 100);

      let razorpayOrder = null;
      try {
        razorpayOrder = await razorpay.orders.create({
          amount: amountPaise,
          currency: 'INR',
          receipt: orderRef
        });
      } catch (rzpErr) {
        console.warn('[Marketplace Razorpay Order Notice]:', rzpErr?.error?.description || rzpErr.message);
      }

      const razorpayOrderId = razorpayOrder?.id || `mock_order_${orderRef}`;

      const orderRecord = {
        order_ref: orderRef,
        customer_name: customer.name,
        customer_email: customer.email,
        customer_phone: customer.phone,
        shipping_address: customer.address,
        items: sanitizedItems,
        total_amount: totalAmount,
        razorpay_order_id: razorpayOrderId,
        status: 'pending',
        created_at: new Date().toISOString()
      };

      const optUser = getOptionalUser(req);
      let conn = null;
      try {
        conn = await pool.getConnection();
        await conn.execute(`
      CREATE TABLE IF NOT EXISTS marketplace_orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_ref VARCHAR(50) NOT NULL UNIQUE,
        customer_name VARCHAR(255) NOT NULL,
        customer_email VARCHAR(255) NOT NULL,
        customer_phone VARCHAR(50) NOT NULL,
        shipping_address TEXT NOT NULL,
        items_json LONGTEXT NOT NULL,
        total_amount DECIMAL(10, 2) NOT NULL,
        razorpay_order_id VARCHAR(100) DEFAULT NULL,
        razorpay_payment_id VARCHAR(100) DEFAULT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
        await conn.execute(
          `INSERT INTO marketplace_orders (order_ref, customer_name, customer_email, customer_phone, shipping_address, items_json, total_amount, razorpay_order_id, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
          [orderRef, customer.name, customer.email, customer.phone, customer.address, JSON.stringify(sanitizedItems), totalAmount, razorpayOrderId]
        );
        await ensurePaymentTransactionsTable(conn);
        await conn.execute(
          `INSERT INTO payment_transactions (payment_ref, user_id, category, title, customer_name, customer_email, customer_phone, details_json, amount, currency, razorpay_order_id, status)
       VALUES (?, ?, 'marketplace', ?, ?, ?, ?, ?, ?, 'INR', ?, 'Pending')`,
          [
            orderRef,
            optUser?.userId || null,
            sanitizedItems.map(i => `${i.title || i.name} x${i.quantity || 1}`).join(', ').slice(0, 250),
            customer.name,
            customer.email,
            customer.phone,
            JSON.stringify({ items: sanitizedItems, address: customer.address }),
            totalAmount,
            razorpayOrderId
          ]
        );
      } catch (dbErr) {
        console.warn('[Marketplace DB Notice]: Using memory fallback:', dbErr.message);
        marketplaceOrdersMemoryStore.unshift(orderRecord);
      } finally {
        if (conn) conn.release();
      }

      res.status(201).json({
        success: true,
        orderRef,
        razorpayOrderId,
        amount: razorpayOrder?.amount || amountPaise,
        currency: razorpayOrder?.currency || 'INR',
        keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_TDstsI3dZOt2yf'
      });
    });

    router.post('/marketplace/verify', async (req, res) => {
      const { orderRef, razorpayPaymentId, razorpayOrderId, razorpaySignature } = req.body;
      if (!orderRef || !razorpayPaymentId) {
        return res.status(400).json({ message: 'Missing payment verification details.' });
      }

      // Verify HMAC-SHA256 signature whenever a live Razorpay order ID is used
      if (String(razorpayOrderId || '').startsWith('order_') && process.env.RAZORPAY_KEY_SECRET) {
        if (!razorpaySignature) {
          return res.status(400).json({ message: 'Missing Razorpay payment signature.' });
        }
        const expectedSignature = crypto
          .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
          .update(`${razorpayOrderId}|${razorpayPaymentId}`)
          .digest('hex');

        if (expectedSignature !== razorpaySignature) {
          return res.status(400).json({ message: 'Payment signature verification failed.' });
        }
      }

      let orderDetails = marketplaceOrdersMemoryStore.find(o => o.order_ref === orderRef) || null;
      let conn = null;
      try {
        conn = await pool.getConnection();
        await conn.execute(
          `UPDATE marketplace_orders SET status = 'Paid', razorpay_payment_id = ? WHERE order_ref = ?`,
          [razorpayPaymentId, orderRef]
        );
        await ensurePaymentTransactionsTable(conn);
        await conn.execute(
          `UPDATE payment_transactions SET status = 'Paid', razorpay_payment_id = ? WHERE payment_ref = ?`,
          [razorpayPaymentId, orderRef]
        );
        const [rows] = await conn.execute('SELECT * FROM marketplace_orders WHERE order_ref = ?', [orderRef]);
        if (rows && rows.length > 0) {
          const row = rows[0];
          orderDetails = {
            ...row,
            items: (() => { try { return JSON.parse(row.items_json); } catch { return []; } })()
          };
          const itemsSummary = orderDetails.items.map(i => `${i.title || i.name} x${i.quantity || 1}`).join(', ');
          await conn.execute(
            `INSERT INTO contact_messages (name, email, phone, subject, message, created_at)
         VALUES (?, ?, ?, ?, ?, NOW())`,
            [
              row.customer_name,
              row.customer_email,
              row.customer_phone,
              `Marketplace Order (${orderRef})`,
              `Paid via Razorpay (${razorpayPaymentId})\nTotal: ₹${row.total_amount}\nItems: ${itemsSummary}\nDelivery Address: ${row.shipping_address}`
            ]
          );
        }
      } catch (dbErr) {
        console.warn('[Marketplace Verify DB Notice]:', dbErr.message);
        if (orderDetails) {
          orderDetails.status = 'Paid';
          orderDetails.razorpay_payment_id = razorpayPaymentId;
        }
      } finally {
        if (conn) conn.release();
      }

      if (orderDetails) {
        emailService.sendMarketplaceOrderEmail({
          orderRef,
          customerName: orderDetails.customer_name,
          customerEmail: orderDetails.customer_email,
          totalAmount: orderDetails.total_amount,
          items: orderDetails.items,
          paymentId: razorpayPaymentId
        }).catch(err => console.error('Marketplace order email error:', err.message));
      }

      res.json({
        success: true,
        orderRef,
        paymentId: razorpayPaymentId,
        message: 'Payment verified and marketplace order confirmed!'
      });
    });

    // Mount Modular Goa Beach Directory Routes
    const { createBeachRouter } = require('./beachRoutes');
    router.use(createBeachRouter({
      pool,
      authenticateToken,
      verifyAdmin,
      getOptionalUser,
      logAdminAudit
    }));

    // Mount Modular Community, Onboarding, Enquiries, Public Guides, Fraud & Impact Routes
    router.use(createCommunityRouter({
      pool,
      emailService,
      authenticateToken,
      verifyAdmin,
      getOptionalUser,
      jwtSecret,
      authLimiter,
      enquiryLimiter
    }));

    module.exports = router;


