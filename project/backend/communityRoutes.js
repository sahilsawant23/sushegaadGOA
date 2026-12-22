const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const axios = require('axios');

const SEEDED_MARKETPLACE_PRODUCTS = [
  {
    id: 'prod-1',
    title: 'Handcrafted Heritage Feni (Heritage Oak-Aged)',
    artisan_name: 'Vaz Family Distillery',
    taluka: 'Sattari',
    origin_village: 'Valpoi',
    location: 'Sattari, North Goa',
    category: 'Feni & Spirits',
    price: 1450,
    stock: 25,
    image: 'https://images.unsplash.com/photo-1527281400683-1aae777175f8?auto=format&fit=crop&q=80&w=800',
    story: 'Distilled using traditional copper pots passed down through four generations in the lush forests of Sattari.',
    women_led: 0,
    eco_certified: 1,
    status: 'Active',
    verification_tier: 'Community Vouched'
  },
  {
    id: 'prod-2',
    title: 'Jumbo W320 Goan Roasted Cashews (500g)',
    artisan_name: 'Mapusa Artisan Co-op',
    taluka: 'Bardez',
    origin_village: 'Mapusa',
    location: 'Mapusa, Goa',
    category: 'Cashews & Spices',
    price: 680,
    stock: 80,
    image: 'https://images.unsplash.com/photo-1509358211425-24953c9cb697?auto=format&fit=crop&q=80&w=800',
    story: 'Organically grown and hand-shelled by women self-help groups in North Goa.',
    women_led: 1,
    eco_certified: 1,
    status: 'Active',
    verification_tier: 'Community Vouched'
  },
  {
    id: 'prod-3',
    title: 'Authentic Handwoven Kunbi Saree (Red & White Pattern)',
    artisan_name: 'Shanti Gaonkar',
    taluka: 'Quepem',
    origin_village: 'Avedem',
    location: 'Quepem, South Goa',
    category: 'Kunbi Textiles',
    price: 3200,
    stock: 8,
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=800',
    story: 'Traditional tribal weave of Goa worn by the indigenous Kunbi community, woven on handlooms with organic cotton.',
    women_led: 1,
    eco_certified: 1,
    status: 'Active',
    verification_tier: 'Community Vouched'
  },
  {
    id: 'prod-4',
    title: 'Hand-painted Terracotta Goan Rooster (Galo de Barcelos)',
    artisan_name: 'Bicholim Potter Guild',
    taluka: 'Bicholim',
    origin_village: 'Bicholim',
    location: 'Bicholim, North Goa',
    category: 'Handicrafts',
    price: 850,
    stock: 14,
    image: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&q=80&w=800',
    story: 'Symbolizing faith, good fortune, and Goan-Portuguese heritage, sculpted from natural red clay.',
    women_led: 0,
    eco_certified: 1,
    status: 'Active',
    verification_tier: 'Platform Verified'
  },
  {
    id: 'prod-5',
    title: 'Organic Ponda Spice Plantation Sampler Box',
    artisan_name: 'Sahakari Farm Collective',
    taluka: 'Ponda',
    origin_village: 'Curti',
    location: 'Ponda, Central Goa',
    category: 'Cashews & Spices',
    price: 950,
    stock: 40,
    image: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&q=80&w=800',
    story: 'Freshly harvested cardamom, black pepper, cinnamon bark, and nutmeg directly from eco-certified spice plantations.',
    women_led: 0,
    eco_certified: 1,
    status: 'Active',
    verification_tier: 'Platform Verified'
  },
  {
    id: 'prod-6',
    title: 'Traditional Goan Bebinca Cake (7 Layer Pack)',
    artisan_name: 'Costa Heritage Bakery',
    taluka: 'Salcete',
    origin_village: 'Margao',
    location: 'Margao, South Goa',
    category: 'Sweets & Preserves',
    price: 520,
    stock: 30,
    image: 'https://images.unsplash.com/photo-1587314168485-3236d6710814?auto=format&fit=crop&q=80&w=800',
    story: 'Slow-baked layer by layer with coconut milk, ghee, and nutmeg following a 150-year-old family recipe.',
    women_led: 1,
    eco_certified: 0,
    status: 'Active',
    verification_tier: 'Platform Verified'
  }
];

const RURAL_TALUKAS = new Set(['Sattari', 'Sanguem', 'Quepem', 'Dharbandora', 'Canacona', 'Ponda', 'Bicholim', 'Pernem']);

async function getExistingColumnsMap(conn) {
  const map = new Map();
  try {
    const [rows] = await conn.execute(
      `SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME IN ('vendor_listings', 'users', 'guides', 'reviews')`
    );
    for (const r of rows) {
      const t = String(r.TABLE_NAME).toLowerCase();
      if (!map.has(t)) map.set(t, new Set());
      map.get(t).add(String(r.COLUMN_NAME).toLowerCase());
    }
  } catch {}
  return map;
}

async function ensureColumn(conn, colsMap, table, column, sql) {
  const existing = colsMap.get(table.toLowerCase());
  if (existing && existing.has(column.toLowerCase())) return;
  try {
    await conn.execute(sql);
  } catch {}
}

async function safeAlter(conn, sql) {
  try {
    await conn.execute(sql);
  } catch {}
}

async function ensureCommunitySchema(conn) {
  const colsMap = await getExistingColumnsMap(conn);

  // Reconcile vendor_listings community/trust columns
  await ensureColumn(conn, colsMap, 'vendor_listings', 'description', 'ALTER TABLE vendor_listings ADD COLUMN description TEXT NULL');
  await ensureColumn(conn, colsMap, 'vendor_listings', 'image_url', 'ALTER TABLE vendor_listings ADD COLUMN image_url VARCHAR(500) NULL');
  await ensureColumn(conn, colsMap, 'vendor_listings', 'price_range', 'ALTER TABLE vendor_listings ADD COLUMN price_range VARCHAR(100) NULL');
  await ensureColumn(conn, colsMap, 'vendor_listings', 'taluka', 'ALTER TABLE vendor_listings ADD COLUMN taluka VARCHAR(100) NULL');
  await ensureColumn(conn, colsMap, 'vendor_listings', 'village', 'ALTER TABLE vendor_listings ADD COLUMN village VARCHAR(120) NULL');
  await ensureColumn(conn, colsMap, 'vendor_listings', 'ownership_type', "ALTER TABLE vendor_listings ADD COLUMN ownership_type VARCHAR(80) DEFAULT 'Independent Local'");
  await ensureColumn(conn, colsMap, 'vendor_listings', 'women_led', 'ALTER TABLE vendor_listings ADD COLUMN women_led BOOLEAN DEFAULT FALSE');
  await ensureColumn(conn, colsMap, 'vendor_listings', 'verification_tier', "ALTER TABLE vendor_listings ADD COLUMN verification_tier VARCHAR(50) DEFAULT 'Pending Verification'");
  await ensureColumn(conn, colsMap, 'vendor_listings', 'rejection_reason', 'ALTER TABLE vendor_listings ADD COLUMN rejection_reason TEXT NULL');
  await ensureColumn(conn, colsMap, 'vendor_listings', 'operating_hours', "ALTER TABLE vendor_listings ADD COLUMN operating_hours VARCHAR(100) DEFAULT '9:00 AM - 9:00 PM'");
  await ensureColumn(conn, colsMap, 'vendor_listings', 'allow_public_contact', 'ALTER TABLE vendor_listings ADD COLUMN allow_public_contact BOOLEAN DEFAULT TRUE');
  await safeAlter(conn, "ALTER TABLE marketplace_orders ADD COLUMN fulfillment_status VARCHAR(50) DEFAULT 'Confirmed'");
  await safeAlter(conn, "ALTER TABLE rental_bookings ADD COLUMN vendor_user_id INT NULL");

  await conn.execute(`
    CREATE TABLE IF NOT EXISTS consent_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL,
      email VARCHAR(255) NOT NULL,
      consent_type VARCHAR(80) NOT NULL,
      terms_version VARCHAR(40) DEFAULT '2026-12',
      accepted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Reconcile users role ENUM & profile/reset columns
  await safeAlter(conn, "ALTER TABLE users MODIFY COLUMN role ENUM('user','admin','guide','vendor','rental','artisan','homestay') DEFAULT 'user'");
  await ensureColumn(conn, colsMap, 'users', 'profile_picture', 'ALTER TABLE users ADD COLUMN profile_picture VARCHAR(500) NULL');
  await ensureColumn(conn, colsMap, 'users', 'reset_token', 'ALTER TABLE users ADD COLUMN reset_token VARCHAR(255) NULL');
  await ensureColumn(conn, colsMap, 'users', 'reset_token_expiry', 'ALTER TABLE users ADD COLUMN reset_token_expiry DATETIME NULL');

  // Reconcile guides columns
  await ensureColumn(conn, colsMap, 'guides', 'user_id', 'ALTER TABLE guides ADD COLUMN user_id INT NULL');
  await ensureColumn(conn, colsMap, 'guides', 'contact', 'ALTER TABLE guides ADD COLUMN contact VARCHAR(50) NULL');
  await ensureColumn(conn, colsMap, 'guides', 'bio', 'ALTER TABLE guides ADD COLUMN bio TEXT NULL');
  await ensureColumn(conn, colsMap, 'guides', 'experience_years', 'ALTER TABLE guides ADD COLUMN experience_years INT DEFAULT 1');
  await ensureColumn(conn, colsMap, 'guides', 'whatsapp_number', 'ALTER TABLE guides ADD COLUMN whatsapp_number VARCHAR(50) NULL');
  await ensureColumn(conn, colsMap, 'guides', 'image_url', 'ALTER TABLE guides ADD COLUMN image_url VARCHAR(500) NULL');
  await ensureColumn(conn, colsMap, 'guides', 'is_verified', 'ALTER TABLE guides ADD COLUMN is_verified TINYINT(1) DEFAULT 0');
  await ensureColumn(conn, colsMap, 'guides', 'rejection_reason', 'ALTER TABLE guides ADD COLUMN rejection_reason TEXT NULL');
  await ensureColumn(conn, colsMap, 'guides', 'taluka', 'ALTER TABLE guides ADD COLUMN taluka VARCHAR(100) NULL');

  await conn.execute(`
    CREATE TABLE IF NOT EXISTS guide_documents (
      id INT AUTO_INCREMENT PRIMARY KEY,
      guide_id INT NOT NULL,
      document_type VARCHAR(100) NOT NULL,
      file_url VARCHAR(500) NOT NULL,
      status VARCHAR(50) DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await conn.execute(`
    CREATE TABLE IF NOT EXISTS guide_portfolio (
      id INT AUTO_INCREMENT PRIMARY KEY,
      guide_id INT NOT NULL,
      image_url VARCHAR(500) NOT NULL,
      caption VARCHAR(255) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await conn.execute(`
    CREATE TABLE IF NOT EXISTS business_enquiries (
      id INT AUTO_INCREMENT PRIMARY KEY,
      target_type VARCHAR(50) NOT NULL,
      target_id VARCHAR(100) NOT NULL,
      target_name VARCHAR(255) NOT NULL,
      partner_user_id INT NULL,
      customer_user_id INT NULL,
      customer_name VARCHAR(255) NOT NULL,
      customer_email VARCHAR(255) NOT NULL,
      customer_phone VARCHAR(50) NULL,
      preferred_date VARCHAR(50) NULL,
      guests INT DEFAULT 1,
      message TEXT NOT NULL,
      status ENUM('New','Contacted','Confirmed','Closed') DEFAULT 'New',
      partner_reply TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await conn.execute(`
    CREATE TABLE IF NOT EXISTS marketplace_products (
      id VARCHAR(100) PRIMARY KEY,
      vendor_user_id INT NULL,
      title VARCHAR(255) NOT NULL,
      artisan_name VARCHAR(255) NOT NULL,
      taluka VARCHAR(100) DEFAULT 'Panaji / Tiswadi',
      origin_village VARCHAR(120) NULL,
      location VARCHAR(255) NOT NULL,
      category VARCHAR(100) NOT NULL,
      price DECIMAL(10, 2) NOT NULL,
      stock INT DEFAULT 10,
      image VARCHAR(500) NULL,
      story TEXT NULL,
      women_led BOOLEAN DEFAULT FALSE,
      eco_certified BOOLEAN DEFAULT FALSE,
      status ENUM('Pending Review','Active','Rejected') DEFAULT 'Pending Review',
      verification_tier VARCHAR(50) DEFAULT 'Pending Verification',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await conn.execute(`
    CREATE TABLE IF NOT EXISTS fraud_reports (
      id INT AUTO_INCREMENT PRIMARY KEY,
      target_type VARCHAR(50) NOT NULL,
      target_id VARCHAR(100) NOT NULL,
      target_name VARCHAR(255) NULL,
      reporter_name VARCHAR(255) NULL,
      reporter_email VARCHAR(255) NULL,
      reason VARCHAR(150) NOT NULL,
      details TEXT NOT NULL,
      status ENUM('Open','Investigating','Resolved','Dismissed') DEFAULT 'Open',
      admin_notes TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await conn.execute(`
    CREATE TABLE IF NOT EXISTS analytics_events (
      id INT AUTO_INCREMENT PRIMARY KEY,
      event_type VARCHAR(50) NOT NULL,
      target_type VARCHAR(50) NOT NULL,
      target_id VARCHAR(100) NOT NULL,
      taluka VARCHAR(100) NULL,
      women_led BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await conn.execute(`
    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      admin_user_id INT NULL,
      action VARCHAR(100) NOT NULL,
      target_type VARCHAR(60) NOT NULL,
      target_id VARCHAR(100) NOT NULL,
      details TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await conn.execute(`
    CREATE TABLE IF NOT EXISTS reviews (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      tour_id VARCHAR(100) NULL,
      target_type VARCHAR(50) DEFAULT 'tour',
      target_id VARCHAR(100) NULL,
      rating INT NOT NULL,
      comment TEXT NULL,
      verified_booking BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await safeAlter(conn, "ALTER TABLE reviews ADD COLUMN target_type VARCHAR(50) DEFAULT 'tour'");
  await safeAlter(conn, 'ALTER TABLE reviews ADD COLUMN target_id VARCHAR(100) NULL');
  await safeAlter(conn, 'ALTER TABLE reviews ADD COLUMN verified_booking BOOLEAN DEFAULT FALSE');

  await conn.execute(`
    CREATE TABLE IF NOT EXISTS group_trips (
      code VARCHAR(40) PRIMARY KEY,
      data_json LONGTEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  // Seed initial curated Goan craft catalog only if table is empty
  const [prodCount] = await conn.execute('SELECT COUNT(*) AS cnt FROM marketplace_products');
  if (Number(prodCount[0]?.cnt || 0) === 0) {
    for (const p of SEEDED_MARKETPLACE_PRODUCTS) {
      await conn.execute(
        `INSERT IGNORE INTO marketplace_products
         (id, title, artisan_name, taluka, origin_village, location, category, price, stock, image, story, women_led, eco_certified, status, verification_tier)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.id, p.title, p.artisan_name, p.taluka, p.origin_village, p.location,
          p.category, p.price, p.stock, p.image, p.story, p.women_led, p.eco_certified, p.status, p.verification_tier
        ]
      );
    }
  }
}

async function logAdminAudit(conn, adminUserId, action, targetType, targetId, details) {
  try {
    await conn.execute(
      'INSERT INTO admin_audit_logs (admin_user_id, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?)',
      [adminUserId || null, action, targetType, String(targetId), details ? String(details) : null]
    );
  } catch {
    // Non-blocking audit insert
  }
}

function createCommunityRouter({
  pool,
  emailService,
  authenticateToken,
  verifyAdmin,
  getOptionalUser,
  jwtSecret,
  authLimiter,
  enquiryLimiter
}) {
  const router = express.Router();

  // 1. Server-side Weather Proxy (removes client API key exposure)
  router.get('/weather', async (req, res) => {
    const city = String(req.query.city || 'Panjim').trim();
    const apiLocationMap = { Margao: 'Madgaon' };
    const queryCity = apiLocationMap[city] || city;
    const apiKey = process.env.OPENWEATHER_API_KEY || 'fe0e635e9c0eb54af58e1d54e5c10e93';

    try {
      const response = await axios.get('https://api.openweathermap.org/data/2.5/weather', {
        params: { q: `${queryCity},Goa,IN`, units: 'metric', appid: apiKey },
        timeout: 4500
      });
      const data = response.data;
      const main = data.weather?.[0]?.main || 'Clear';
      const iconCode = data.weather?.[0]?.icon || '';
      let condition = 'Sunny';
      if (main === 'Clear') condition = 'Sunny';
      else if (main === 'Clouds') condition = [801, 802].includes(data.weather?.[0]?.id) ? 'Partly Cloudy' : 'Cloudy';
      else if (['Rain', 'Drizzle', 'Thunderstorm'].includes(main)) condition = 'Rainy';
      else condition = 'Cloudy';

      return res.json({
        temp: Math.round(Number(data.main?.temp ?? 29)),
        condition,
        location: city,
        isNight: iconCode.endsWith('n')
      });
    } catch {
      const hour = new Date().getHours();
      return res.json({
        temp: 29,
        condition: 'Partly Cloudy',
        location: city,
        isNight: hour >= 19 || hour < 6,
        fallback: true
      });
    }
  });

  // 2. Authenticated Password Change (fixes UI stub in Dashboard & Settings)
  router.put('/profile/password', authenticateToken, async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ message: 'Current password and new password (min 6 chars) are required.' });
    }
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute('SELECT id, password_hash FROM users WHERE id = ?', [req.user.userId]);
      if (rows.length === 0) return res.status(404).json({ message: 'User not found' });

      const match = await bcrypt.compare(currentPassword, rows[0].password_hash);
      if (!match) return res.status(401).json({ message: 'Current password is incorrect' });

      const nextHash = await bcrypt.hash(newPassword, 10);
      await conn.execute('UPDATE users SET password_hash = ? WHERE id = ?', [nextHash, req.user.userId]);
      return res.json({ success: true, message: 'Password updated successfully' });
    } catch (err) {
      console.error('Password change error:', err.message);
      return res.status(500).json({ message: 'Failed to update password' });
    } finally {
      if (conn) conn.release();
    }
  });

  // 3. Atomic Local Business / Partner Onboarding (replaces localStorage-only /vendor/register)
  router.post('/vendors/register', authLimiter, async (req, res) => {
    const {
      ownerName, email, phone, password, businessCategory,
      businessName, location, taluka, village, description,
      priceRange, licenseNumber, capacityOrInventory, ownershipType,
      womenLed, imageUrl, documents
    } = req.body;

    if (!ownerName || !email || !password || !businessName || !location) {
      return res.status(400).json({ message: 'Owner name, email, password, business name, and location are required.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const roleMap = {
      rental: 'rental',
      shack: 'vendor',
      restaurant: 'vendor',
      watersports: 'vendor',
      artisan: 'vendor',
      homestay: 'vendor',
      farmer: 'vendor'
    };
    const assignedRole = roleMap[businessCategory] || 'vendor';
    const typeLabelMap = {
      shack: 'Beach Shack',
      restaurant: 'Restaurant & Dining',
      rental: 'Scooter & Car Rental',
      watersports: 'Water Sports Operator',
      artisan: 'Goan Artisan & Handicrafts',
      homestay: 'Goan Homestay',
      farmer: 'Agro & Spice Farm Experience'
    };
    const listingType = typeLabelMap[businessCategory] || 'Local Goan Business';

    let conn = null;
    try {
      conn = await pool.getConnection();
      const [existing] = await conn.execute('SELECT id, password_hash, role FROM users WHERE LOWER(TRIM(email)) = ?', [cleanEmail]);
      let userId;
      let effectiveRole = assignedRole;

      const cleanOwner = String(ownerName).trim().slice(0, 250);
      const cleanPhone = phone ? String(phone).trim().slice(0, 50) : null;
      const cleanLocation = String(location).trim().slice(0, 100);
      const cleanListingLocation = String(location).trim().slice(0, 250);
      const cleanTaluka = taluka ? String(taluka).trim().slice(0, 100) : null;
      const cleanVillage = village ? String(village).trim().slice(0, 120) : null;
      const cleanPriceRange = priceRange ? String(priceRange).trim().slice(0, 100) : null;
      const cleanLicense = (licenseNumber ? String(licenseNumber).trim() : 'SELF-DECLARED-PENDING').slice(0, 100);
      const cleanCapacity = (capacityOrInventory ? String(capacityOrInventory).trim() : 'Standard Local Operator').slice(0, 100);
      const cleanOwnership = (ownershipType ? String(ownershipType).trim() : 'Independent Local').slice(0, 80);

      if (existing.length > 0) {
        const validPw = await bcrypt.compare(password, existing[0].password_hash);
        if (!validPw) {
          return res.status(409).json({ message: 'Email already registered. Please provide the matching password for this account.' });
        }
        userId = existing[0].id;
        effectiveRole = existing[0].role === 'user' ? assignedRole : existing[0].role;
        if (existing[0].role === 'user') {
          await conn.execute(
            'UPDATE users SET role = ?, phone = COALESCE(phone, ?), location = COALESCE(location, ?) WHERE id = ?',
            [effectiveRole, cleanPhone, cleanLocation, userId]
          );
        }
      } else {
        const passwordHash = await bcrypt.hash(password, 10);
        const [ins] = await conn.execute(
          'INSERT INTO users (full_name, email, password_hash, role, phone, location, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())',
          [cleanOwner, cleanEmail, passwordHash, assignedRole, cleanPhone, cleanLocation]
        );
        userId = ins.insertId;
      }

      const listingId = `v-${Date.now()}`;
      await conn.execute(
        `INSERT INTO vendor_listings
         (id, vendor_user_id, title, type, location, taluka, village, description, price_range, image_url, ownership_type, women_led, owner_name, email, phone, license_number, capacity_inventory, documents_json, status, verification_tier)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Review', 'Pending Verification')`,
        [
          listingId,
          userId,
          String(businessName).trim().slice(0, 250),
          listingType,
          cleanListingLocation,
          cleanTaluka,
          cleanVillage,
          description || null,
          cleanPriceRange,
          imageUrl ? String(imageUrl).trim().slice(0, 500) : null,
          cleanOwnership,
          womenLed ? 1 : 0,
          cleanOwner,
          cleanEmail,
          cleanPhone,
          cleanLicense,
          cleanCapacity,
          JSON.stringify(documents || {})
        ]
      );

      await conn.execute(
        'INSERT INTO consent_logs (user_id, email, consent_type, terms_version) VALUES (?, ?, ?, ?)',
        [userId, cleanEmail, 'partner_onboarding_privacy_terms', '2026-12']
      ).catch(() => {});

      const token = jwt.sign({ userId, email: cleanEmail, role: effectiveRole }, jwtSecret, { expiresIn: '30d' });
      return res.status(201).json({
        success: true,
        token,
        role: effectiveRole,
        listingId,
        message: 'Partner account and listing saved for review.'
      });
    } catch (err) {
      console.error('Vendor onboarding error:', err.message);
      const isDbDown = /ECONNREFUSED|ETIMEDOUT|ENOTFOUND|PROTOCOL_CONNECTION_LOST|secure connection|Access denied/i.test(err.message || '');
      return res.status(500).json({
        message: isDbDown
          ? 'Database connection error on server. Please verify TiDB environment variables and SSL settings.'
          : 'Failed to submit partner registration'
      });
    } finally {
      if (conn) conn.release();
    }
  });

  // 4. Partner Application Status & Vendor Listing Edit/Delete (Scoped by ownership or admin)
  router.get('/vendors/my-applications', authenticateToken, async (req, res) => {
    const role = req.user?.role;
    if (!['vendor', 'rental', 'admin'].includes(role)) {
      return res.status(403).json({ message: 'Partner access required' });
    }
    const userEmail = String(req.user?.email || '').toLowerCase().trim();
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute(
        'SELECT * FROM vendor_listings WHERE vendor_user_id = ? OR LOWER(TRIM(email)) = ? ORDER BY created_at DESC',
        [req.user.userId, userEmail]
      );
      return res.json(rows || []);
    } catch (err) {
      return res.status(500).json({ message: 'Failed to load partner applications' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.put('/vendors/listings/:id', authenticateToken, async (req, res) => {
    const { id } = req.params;
    const role = req.user?.role;
    if (!['vendor', 'rental', 'admin'].includes(role)) {
      return res.status(403).json({ message: 'Partner or Admin access required' });
    }
    const { title, type, location, taluka, village, description, priceRange, capacityOrInventory, imageUrl, ownershipType, womenLed } = req.body;
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute('SELECT vendor_user_id FROM vendor_listings WHERE id = ?', [id]);
      if (rows.length === 0) return res.status(404).json({ message: 'Listing not found' });
      if (role !== 'admin' && rows[0].vendor_user_id !== req.user.userId) {
        return res.status(403).json({ message: 'You can only edit your own listings' });
      }
      await conn.execute(
        `UPDATE vendor_listings
         SET title = COALESCE(?, title),
             type = COALESCE(?, type),
             location = COALESCE(?, location),
             taluka = COALESCE(?, taluka),
             village = COALESCE(?, village),
             description = COALESCE(?, description),
             price_range = COALESCE(?, price_range),
             capacity_inventory = COALESCE(?, capacity_inventory),
             image_url = COALESCE(?, image_url),
             ownership_type = COALESCE(?, ownership_type),
             women_led = COALESCE(?, women_led)
         WHERE id = ?`,
        [
          title || null,
          type || null,
          location || null,
          taluka || null,
          village || null,
          description || null,
          priceRange || null,
          capacityOrInventory || null,
          imageUrl || null,
          ownershipType || null,
          womenLed !== undefined ? (womenLed ? 1 : 0) : null,
          id
        ]
      );
      return res.json({ success: true, message: 'Listing updated successfully' });
    } catch (err) {
      console.error('Update vendor listing error:', err.message);
      return res.status(500).json({ message: 'Failed to update listing' });
    } finally {
      if (conn) conn.release();
    }
  });

  // Resubmit a Rejected (or Pending) listing for Admin review
  router.put('/vendors/listings/:id/resubmit', authenticateToken, async (req, res) => {
    const { id } = req.params;
    const role = req.user?.role;
    if (!['vendor', 'rental', 'admin'].includes(role)) {
      return res.status(403).json({ message: 'Partner or Admin access required' });
    }
    const {
      title, name, type, category, location, taluka, village,
      description, priceRange, price_range, price, capacityOrInventory, imageUrl, image, ownershipType, womenLed
    } = req.body;
    const resolvedTitle = title ?? name ?? null;
    const resolvedType = type ?? category ?? null;
    const resolvedPrice = priceRange ?? price_range ?? (price !== undefined && price !== null && price !== '' ? String(price) : null);
    const resolvedImage = imageUrl ?? image ?? null;
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute('SELECT id, vendor_user_id, status FROM vendor_listings WHERE id = ?', [id]);
      if (rows.length === 0) return res.status(404).json({ message: 'Listing not found' });
      if (role !== 'admin' && rows[0].vendor_user_id !== req.user.userId) {
        return res.status(403).json({ message: 'You can only resubmit your own listings' });
      }
      await conn.execute(
        `UPDATE vendor_listings
         SET title = COALESCE(?, title),
             type = COALESCE(?, type),
             location = COALESCE(?, location),
             taluka = COALESCE(?, taluka),
             village = COALESCE(?, village),
             description = COALESCE(?, description),
             price_range = COALESCE(?, price_range),
             capacity_inventory = COALESCE(?, capacity_inventory),
             image_url = COALESCE(?, image_url),
             ownership_type = COALESCE(?, ownership_type),
             women_led = COALESCE(?, women_led),
             status = 'Pending Review',
             verification_tier = 'Pending Verification',
             rejection_reason = NULL
         WHERE id = ?`,
        [
          resolvedTitle || null,
          resolvedType || null,
          location || null,
          taluka || null,
          village || null,
          description || null,
          resolvedPrice || null,
          capacityOrInventory || null,
          resolvedImage || null,
          ownershipType || null,
          womenLed !== undefined ? (womenLed ? 1 : 0) : null,
          id
        ]
      );
      return res.json({
        success: true,
        status: 'Pending Review',
        message: 'Listing updated and resubmitted for Admin approval.'
      });
    } catch (err) {
      console.error('Resubmit vendor listing error:', err.message);
      return res.status(500).json({ message: 'Failed to resubmit listing' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.delete('/vendors/listings/:id', authenticateToken, async (req, res) => {
    const { id } = req.params;
    const role = req.user?.role;
    if (role !== 'vendor' && role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute('SELECT vendor_user_id FROM vendor_listings WHERE id = ?', [id]);
      if (rows.length === 0) return res.status(404).json({ message: 'Listing not found' });
      if (role !== 'admin' && rows[0].vendor_user_id !== req.user.userId) {
        return res.status(403).json({ message: 'You can only delete your own listings' });
      }
      await conn.execute('DELETE FROM vendor_listings WHERE id = ?', [id]);
      if (role === 'admin') await logAdminAudit(conn, req.user.userId, 'DELETE_VENDOR_LISTING', 'vendor_listing', id, null);
      return res.json({ success: true, id });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to delete listing' });
    } finally {
      if (conn) conn.release();
    }
  });

  // 5. Public Local Guides Discovery (Verified Guides Only, Privacy-Safe)
  router.get('/guides', async (req, res) => {
    const { language, specialty, taluka, search } = req.query;
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute(`
        SELECT g.id, g.name, g.specialty, g.languages, g.experience_years,
               g.bio, g.rating, g.status, g.image_url, g.taluka, u.location,
               (SELECT COUNT(*) FROM guide_portfolio gp WHERE gp.guide_id = g.id) AS portfolio_count
        FROM guides g
        LEFT JOIN users u ON g.user_id = u.id
        WHERE g.is_verified = 1
        ORDER BY g.rating DESC, g.experience_years DESC
      `);

      let filtered = rows || [];
      if (language) {
        const lq = String(language).toLowerCase();
        filtered = filtered.filter(g => String(g.languages || '').toLowerCase().includes(lq));
      }
      if (specialty) {
        const sq = String(specialty).toLowerCase();
        filtered = filtered.filter(g => String(g.specialty || '').toLowerCase().includes(sq));
      }
      if (taluka) {
        const tq = String(taluka).toLowerCase();
        filtered = filtered.filter(g => String(g.taluka || g.location || '').toLowerCase().includes(tq));
      }
      if (search) {
        const q = String(search).toLowerCase();
        filtered = filtered.filter(g =>
          [g.name, g.specialty, g.languages, g.bio, g.taluka, g.location].some(v => String(v || '').toLowerCase().includes(q))
        );
      }
      return res.json(filtered);
    } catch (err) {
      console.error('Public guides error:', err.message);
      return res.status(500).json({ message: 'Failed to load verified guides' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.get('/guides/:id', async (req, res) => {
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute(`
        SELECT g.id, g.name, g.specialty, g.languages, g.experience_years,
               g.bio, g.rating, g.status, g.image_url, g.taluka, u.location
        FROM guides g
        LEFT JOIN users u ON g.user_id = u.id
        WHERE g.id = ? AND g.is_verified = 1
      `, [req.params.id]);
      if (rows.length === 0) return res.status(404).json({ message: 'Verified guide not found' });

      const [portfolio] = await conn.execute('SELECT id, image_url, caption, created_at FROM guide_portfolio WHERE guide_id = ? ORDER BY created_at DESC', [req.params.id]);
      const [reviews] = await conn.execute(
        "SELECT r.id, r.rating, r.comment, r.verified_booking, r.created_at, u.full_name FROM reviews r JOIN users u ON r.user_id = u.id WHERE r.target_type = 'guide' AND r.target_id = ? ORDER BY r.created_at DESC",
        [String(req.params.id)]
      );
      return res.json({ guide: rows[0], portfolio, reviews });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to load guide profile' });
    } finally {
      if (conn) conn.release();
    }
  });

  // 6. Direct Tourist-to-Business Enquiries
  router.post('/enquiries', enquiryLimiter, async (req, res) => {
    const { targetType, targetId, targetName, customerName, customerEmail, customerPhone, preferredDate, guests, message } = req.body;
    if (!targetType || !targetId || !customerName || !customerEmail || !message) {
      return res.status(400).json({ message: 'Business target, customer name, email, and message are required.' });
    }
    const optUser = getOptionalUser(req);
    let conn = null;
    try {
      conn = await pool.getConnection();
      let partnerUserId = null;
      let partnerEmail = null;

      if (targetType === 'guide') {
        const [gRows] = await conn.execute('SELECT user_id, email FROM guides WHERE id = ?', [targetId]);
        if (gRows[0]) { partnerUserId = gRows[0].user_id; partnerEmail = gRows[0].email; }
      } else if (targetType === 'vendor' || targetType === 'shack' || targetType === 'homestay' || targetType === 'experience') {
        const [vRows] = await conn.execute('SELECT vendor_user_id, email FROM vendor_listings WHERE id = ?', [String(targetId)]);
        if (vRows[0]) { partnerUserId = vRows[0].vendor_user_id; partnerEmail = vRows[0].email; }
      } else if (targetType === 'rental') {
        const [rRows] = await conn.execute('SELECT vendor_user_id FROM rental_vehicles WHERE id = ?', [String(targetId)]);
        if (rRows[0]) partnerUserId = rRows[0].vendor_user_id;
      } else if (targetType === 'product' || targetType === 'artisan') {
        const [pRows] = await conn.execute('SELECT vendor_user_id FROM marketplace_products WHERE id = ?', [String(targetId)]);
        if (pRows[0]) partnerUserId = pRows[0].vendor_user_id;
      }

      const [ins] = await conn.execute(
        `INSERT INTO business_enquiries
         (target_type, target_id, target_name, partner_user_id, customer_user_id, customer_name, customer_email, customer_phone, preferred_date, guests, message, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New')`,
        [
          targetType,
          String(targetId),
          targetName || 'Local Goan Partner',
          partnerUserId,
          optUser?.userId || null,
          customerName.trim(),
          customerEmail.trim(),
          customerPhone || null,
          preferredDate || null,
          Number(guests) || 1,
          message.trim()
        ]
      );

      await conn.execute(
        "INSERT INTO analytics_events (event_type, target_type, target_id) VALUES ('enquiry', ?, ?)",
        [targetType, String(targetId)]
      );

      if (partnerEmail && typeof emailService.sendPaymentReceiptEmail === 'function') {
        // Non-blocking notification to partner via contact log/email if SMTP configured
        console.log(`[Enquiry #${ins.insertId}] -> ${partnerEmail} for ${targetName}`);
      }

      return res.status(201).json({
        success: true,
        enquiryId: ins.insertId,
        message: 'Enquiry sent directly to the local host!'
      });
    } catch (err) {
      console.error('Enquiry create error:', err.message);
      return res.status(500).json({ message: 'Failed to submit enquiry' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.get('/enquiries/partner', authenticateToken, async (req, res) => {
    const role = req.user?.role;
    const userId = req.user?.userId;
    let conn = null;
    try {
      conn = await pool.getConnection();
      if (role === 'admin') {
        const [rows] = await conn.execute('SELECT * FROM business_enquiries ORDER BY created_at DESC LIMIT 200');
        return res.json(rows);
      }
      if (role === 'guide') {
        const [gRows] = await conn.execute('SELECT id FROM guides WHERE user_id = ?', [userId]);
        const guideId = gRows[0]?.id ? String(gRows[0].id) : '__none__';
        const [rows] = await conn.execute(
          "SELECT * FROM business_enquiries WHERE partner_user_id = ? OR (target_type = 'guide' AND target_id = ?) ORDER BY created_at DESC",
          [userId, guideId]
        );
        return res.json(rows);
      }
      if (role === 'vendor' || role === 'rental') {
        const [rows] = await conn.execute(
          'SELECT * FROM business_enquiries WHERE partner_user_id = ? ORDER BY created_at DESC',
          [userId]
        );
        return res.json(rows);
      }
      // Regular traveler sees enquiries they sent
      const [rows] = await conn.execute(
        'SELECT * FROM business_enquiries WHERE customer_user_id = ? OR LOWER(customer_email) = LOWER(?) ORDER BY created_at DESC',
        [userId, req.user.email || '']
      );
      return res.json(rows);
    } catch (err) {
      return res.status(500).json({ message: 'Failed to load enquiries' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.put('/enquiries/:id/status', authenticateToken, async (req, res) => {
    const { id } = req.params;
    const { status, partnerReply } = req.body;
    const allowed = ['New', 'Contacted', 'Confirmed', 'Closed'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: 'Invalid enquiry status' });
    }
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute('SELECT * FROM business_enquiries WHERE id = ?', [id]);
      if (rows.length === 0) return res.status(404).json({ message: 'Enquiry not found' });

      if (req.user.role !== 'admin' && rows[0].partner_user_id !== req.user.userId) {
        return res.status(403).json({ message: 'Access denied' });
      }
      await conn.execute(
        'UPDATE business_enquiries SET status = ?, partner_reply = COALESCE(?, partner_reply) WHERE id = ?',
        [status, partnerReply || null, id]
      );
      return res.json({ success: true, id, status });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to update enquiry' });
    } finally {
      if (conn) conn.release();
    }
  });

  // 7. Dynamic Community Marketplace Products
  router.get('/marketplace/products', async (req, res) => {
    const { category, taluka, womenLed, includeAll } = req.query;
    let conn = null;
    try {
      conn = await pool.getConnection();
      const optUser = getOptionalUser(req);
      const canSeeAll = includeAll === 'true' && optUser?.role === 'admin';
      const [rows] = await conn.execute(
        canSeeAll
          ? 'SELECT * FROM marketplace_products ORDER BY created_at DESC'
          : "SELECT * FROM marketplace_products WHERE status = 'Active' ORDER BY created_at DESC"
      );
      let list = rows || [];
      if (category && category !== 'All') {
        list = list.filter(p => p.category === category);
      }
      if (taluka && taluka !== 'All') {
        list = list.filter(p => String(p.taluka || p.location || '').toLowerCase().includes(String(taluka).toLowerCase()));
      }
      if (womenLed === 'true') {
        list = list.filter(p => Boolean(p.women_led));
      }
      return res.json(list);
    } catch (err) {
      return res.json(SEEDED_MARKETPLACE_PRODUCTS);
    } finally {
      if (conn) conn.release();
    }
  });

  router.post('/marketplace/products', authenticateToken, async (req, res) => {
    if (!['vendor', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Local Business Partner or Admin access required' });
    }
    const { title, artisanName, taluka, originVillage, category, price, stock, image, story, womenLed, ecoCertified } = req.body;
    if (!title || !artisanName || !price || Number(price) <= 0) {
      return res.status(400).json({ message: 'Title, artisan/co-op name, and valid price are required.' });
    }
    const id = `prod-${Date.now()}`;
    const isAdmin = req.user.role === 'admin';
    let conn = null;
    try {
      conn = await pool.getConnection();
      if (!isAdmin) {
        const [apps] = await conn.execute(
          'SELECT status FROM vendor_listings WHERE vendor_user_id = ? OR LOWER(TRIM(email)) = ?',
          [req.user.userId, String(req.user.email || '').toLowerCase().trim()]
        );
        if (apps.length > 0 && !apps.some((a) => a.status === 'Active')) {
          return res.status(403).json({ message: 'Pending business partners cannot publish marketplace products until verified by an Administrator.' });
        }
      }
      await conn.execute(
        `INSERT INTO marketplace_products
         (id, vendor_user_id, title, artisan_name, taluka, origin_village, location, category, price, stock, image, story, women_led, eco_certified, status, verification_tier)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          req.user.userId,
          title.trim(),
          artisanName.trim(),
          taluka || 'Tiswadi',
          originVillage || taluka || 'Goa',
          `${originVillage ? originVillage + ', ' : ''}${taluka || 'Goa'}`,
          category || 'Handicrafts',
          Number(price),
          Number(stock) || 10,
          image || 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&q=80&w=800',
          story || 'Locally handcrafted in Goa.',
          womenLed ? 1 : 0,
          ecoCertified ? 1 : 0,
          isAdmin ? 'Active' : 'Pending Review',
          isAdmin ? 'Platform Verified' : 'Pending Verification'
        ]
      );
      return res.status(201).json({ success: true, id, status: isAdmin ? 'Active' : 'Pending Review' });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to save product' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.put('/marketplace/products/:id/status', authenticateToken, verifyAdmin, async (req, res) => {
    const { status } = req.body;
    if (!['Active', 'Rejected', 'Pending Review'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    let conn = null;
    try {
      conn = await pool.getConnection();
      const tier = status === 'Active' ? 'Platform Verified' : 'Pending Verification';
      await conn.execute('UPDATE marketplace_products SET status = ?, verification_tier = ? WHERE id = ?', [status, tier, req.params.id]);
      await logAdminAudit(conn, req.user.userId, `PRODUCT_${status.toUpperCase()}`, 'marketplace_product', req.params.id, null);
      return res.json({ success: true, status });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to update product status' });
    } finally {
      if (conn) conn.release();
    }
  });

  // 8. Generic Verified Reviews Support (tours + guides + vendors)
  router.get('/reviews/:targetType/:targetId', async (req, res) => {
    const { targetType, targetId } = req.params;
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute(
        `SELECT r.*, u.full_name
         FROM reviews r JOIN users u ON r.user_id = u.id
         WHERE (r.target_type = ? AND r.target_id = ?) OR (r.target_type = 'tour' AND r.tour_id = ?)
         ORDER BY r.created_at DESC`,
        [targetType, String(targetId), String(targetId)]
      );
      return res.json(rows);
    } catch {
      return res.json([]);
    } finally {
      if (conn) conn.release();
    }
  });

  // 9. Fraud / Misleading Listing Reports & Admin Resolution
  router.post('/reports/fraud', enquiryLimiter, async (req, res) => {
    const { targetType, targetId, targetName, reporterName, reporterEmail, reason, details } = req.body;
    if (!targetType || !targetId || !reason || !details) {
      return res.status(400).json({ message: 'Target, reason, and details are required.' });
    }
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [ins] = await conn.execute(
        `INSERT INTO fraud_reports (target_type, target_id, target_name, reporter_name, reporter_email, reason, details)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [targetType, String(targetId), targetName || null, reporterName || 'Anonymous Tourist', reporterEmail || null, reason, details]
      );
      return res.status(201).json({ success: true, reportId: ins.insertId, message: 'Report logged for safety moderation review.' });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to submit report' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.get('/admin/fraud-reports', authenticateToken, verifyAdmin, async (req, res) => {
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute('SELECT * FROM fraud_reports ORDER BY created_at DESC');
      return res.json(rows);
    } catch (err) {
      return res.status(500).json({ message: 'Failed to fetch fraud reports' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.put('/admin/fraud-reports/:id', authenticateToken, verifyAdmin, async (req, res) => {
    const { status, adminNotes } = req.body;
    if (!['Open', 'Investigating', 'Resolved', 'Dismissed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    let conn = null;
    try {
      conn = await pool.getConnection();
      await conn.execute('UPDATE fraud_reports SET status = ?, admin_notes = ? WHERE id = ?', [status, adminNotes || null, req.params.id]);
      await logAdminAudit(conn, req.user.userId, `FRAUD_REPORT_${status.toUpperCase()}`, 'fraud_report', req.params.id, adminNotes);
      return res.json({ success: true, status });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to update report' });
    } finally {
      if (conn) conn.release();
    }
  });

  // 10. Impact Analytics Tracking & Honest Admin Summary
  router.post('/analytics/event', async (req, res) => {
    const { eventType, targetType, targetId, taluka, womenLed } = req.body;
    const allowedEvents = ['profile_view', 'contact_click', 'enquiry', 'search_impression'];
    if (!allowedEvents.includes(eventType) || !targetType || !targetId) {
      return res.status(400).json({ message: 'Invalid analytics event' });
    }
    let conn = null;
    try {
      conn = await pool.getConnection();
      await conn.execute(
        'INSERT INTO analytics_events (event_type, target_type, target_id, taluka, women_led) VALUES (?, ?, ?, ?, ?)',
        [eventType, targetType, String(targetId), taluka || null, womenLed ? 1 : 0]
      );
      return res.status(201).json({ success: true });
    } catch {
      return res.status(202).json({ success: false });
    } finally {
      if (conn) conn.release();
    }
  });

  router.get('/admin/impact-summary', authenticateToken, verifyAdmin, async (req, res) => {
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [vendors] = await conn.execute('SELECT status, taluka, location, women_led, verification_tier FROM vendor_listings');
      const [products] = await conn.execute('SELECT status, taluka, women_led FROM marketplace_products');
      const [guides] = await conn.execute('SELECT is_verified, taluka FROM guides');
      const [enquiries] = await conn.execute('SELECT status, created_at FROM business_enquiries');
      const [payments] = await conn.execute("SELECT amount, status FROM payment_transactions WHERE status IN ('Paid', 'PAID', 'confirmed')");
      const [events] = await conn.execute("SELECT event_type, COUNT(*) AS cnt FROM analytics_events GROUP BY event_type");
      const [fraud] = await conn.execute("SELECT COUNT(*) AS cnt FROM fraud_reports WHERE status IN ('Open', 'Investigating')");

      const talukaMap = {};
      const addTaluka = (rawTaluka, rawLoc) => {
        const t = rawTaluka || (Array.from(RURAL_TALUKAS).find(rt => String(rawLoc || '').toLowerCase().includes(rt.toLowerCase()))) || 'Coastal / Other';
        talukaMap[t] = (talukaMap[t] || 0) + 1;
      };

      let ruralBusinesses = 0;
      let womenLedBusinesses = 0;
      for (const v of vendors) {
        addTaluka(v.taluka, v.location);
        const isRural = RURAL_TALUKAS.has(v.taluka) || Array.from(RURAL_TALUKAS).some(rt => String(v.location || '').toLowerCase().includes(rt.toLowerCase()));
        if (isRural) ruralBusinesses++;
        if (v.women_led) womenLedBusinesses++;
      }
      for (const p of products) {
        if (p.women_led) womenLedBusinesses++;
      }

      const eventCounts = {};
      for (const e of events) eventCounts[e.event_type] = Number(e.cnt || 0);

      return res.json({
        participatingBusinesses: vendors.length + guides.length,
        verifiedBusinesses: vendors.filter(v => v.status === 'Active').length + guides.filter(g => g.is_verified).length,
        pendingReviewBusinesses: vendors.filter(v => v.status === 'Pending Review').length + guides.filter(g => !g.is_verified).length,
        activeMarketplaceProducts: products.filter(p => p.status === 'Active').length,
        pendingMarketplaceProducts: products.filter(p => p.status === 'Pending Review').length,
        ruralBusinesses,
        womenLedBusinesses,
        profileViews: eventCounts.profile_view || 0,
        contactClicks: eventCounts.contact_click || 0,
        enquiriesTotal: enquiries.length,
        enquiriesConfirmed: enquiries.filter(e => e.status === 'Confirmed').length,
        verifiedGatewayTransactions: payments.length,
        verifiedGatewayInrTotal: payments.reduce((sum, p) => sum + Number(p.amount || 0), 0),
        openFraudReports: Number(fraud[0]?.cnt || 0),
        talukaBreakdown: Object.entries(talukaMap).map(([taluka, count]) => ({ taluka, count }))
      });
    } catch (err) {
      console.error('Impact summary error:', err.message);
      return res.status(500).json({ message: 'Failed to compute impact summary' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.get('/admin/audit-logs', authenticateToken, verifyAdmin, async (req, res) => {
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute('SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 100');
      return res.json(rows);
    } catch (err) {
      return res.status(500).json({ message: 'Failed to load audit logs' });
    } finally {
      if (conn) conn.release();
    }
  });

  // 11. DPDP Privacy: User Data Export & Self-Serve Account Deletion
  router.get('/profile/export', authenticateToken, async (req, res) => {
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [users] = await conn.execute(
        'SELECT id, full_name, email, role, phone, location, bio, created_at FROM users WHERE id = ?',
        [req.user.userId]
      );
      if (users.length === 0) return res.status(404).json({ message: 'User not found' });
      const user = users[0];
      const [consents] = await conn.execute('SELECT consent_type, terms_version, accepted_at FROM consent_logs WHERE user_id = ? OR LOWER(email) = LOWER(?)', [user.id, user.email]);
      const [enquiries] = await conn.execute('SELECT id, target_type, target_name, preferred_date, guests, message, status, created_at FROM business_enquiries WHERE customer_user_id = ? OR LOWER(customer_email) = LOWER(?)', [user.id, user.email]);
      const [bookings] = await conn.execute('SELECT id, tour_id, booked_tour_title, booking_date, guests, total_price, status, created_at FROM bookings WHERE user_id = ?', [user.id]);
      return res.json({
        exportedAt: new Date().toISOString(),
        account: user,
        consents,
        enquiries,
        bookings
      });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to export user data' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.delete('/profile', authenticateToken, async (req, res) => {
    const { password } = req.body || {};
    if (!password) return res.status(400).json({ message: 'Current password is required to delete your account.' });
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute('SELECT id, email, password_hash, role FROM users WHERE id = ?', [req.user.userId]);
      if (rows.length === 0) return res.status(404).json({ message: 'Account not found' });
      if (rows[0].role === 'admin') return res.status(403).json({ message: 'Admin accounts cannot be self-deleted.' });
      const valid = await bcrypt.compare(password, rows[0].password_hash);
      if (!valid) return res.status(401).json({ message: 'Incorrect password.' });

      await conn.execute('DELETE FROM wishlist WHERE user_id = ?', [req.user.userId]);
      await conn.execute('UPDATE business_enquiries SET customer_user_id = NULL WHERE customer_user_id = ?', [req.user.userId]);
      await conn.execute('DELETE FROM users WHERE id = ?', [req.user.userId]);
      return res.json({ success: true, message: 'Your account and personal profile data have been deleted.' });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to delete account' });
    } finally {
      if (conn) conn.release();
    }
  });

  // 12. Unified Discover Local Goa (with Fair Organic Rotation Ranking)
  router.get('/discover/local', async (req, res) => {
    const { region, taluka, category, ownershipType, womenLed, verifiedOnly, search } = req.query;
    const NORTH_TALUKAS = new Set(['Tiswadi', 'Bardez', 'Pernem', 'Bicholim', 'Sattari', 'Ponda']);
    const SOUTH_TALUKAS = new Set(['Salcete', 'Mormugao', 'Quepem', 'Sanguem', 'Dharbandora', 'Canacona']);
    const daySeed = Math.floor(Date.now() / (1000 * 60 * 60 * 24));

    const fairScore = (item) => {
      let score = 0;
      if (item.description && item.description.length > 20) score += 2;
      if (item.imageUrl) score += 2;
      if (item.priceRange) score += 2;
      if (item.verificationTier === 'Community Vouched') score += 3;
      else if (item.verificationTier === 'Platform Verified') score += 2;
      // Deterministic daily rotation hash (0..4) gives smaller/newer operators equitable top placement
      const idStr = String(item.id || '');
      let hash = daySeed;
      for (let i = 0; i < idStr.length; i++) hash = (hash * 31 + idStr.charCodeAt(i)) % 997;
      return score + (hash % 5);
    };

    let conn = null;
    try {
      conn = await pool.getConnection();
      const [vendors] = await conn.execute(
        "SELECT * FROM vendor_listings WHERE status = 'Active'"
      );
      const [guides] = await conn.execute(
        "SELECT g.id, g.name, g.specialty, g.languages, g.experience_years, g.bio, g.rating, g.image_url, g.taluka, u.location FROM guides g LEFT JOIN users u ON g.user_id = u.id WHERE g.is_verified = 1"
      );
      const [products] = await conn.execute(
        "SELECT * FROM marketplace_products WHERE status = 'Active'"
      );

      const classifyVendorKind = (typeStr) => {
        const t = String(typeStr || '').toLowerCase();
        if (t.includes('homestay') || t.includes('guesthouse')) return 'homestay';
        if (t.includes('artisan') || t.includes('handicraft') || t.includes('shg') || t.includes('potter') || t.includes('weaver') || t.includes('kunbi')) return 'artisan';
        if (t.includes('water') || t.includes('kayak') || t.includes('boat')) return 'watersports';
        if (t.includes('rental') || t.includes('transport') || t.includes('vehicle') || t.includes('scooter') || t.includes('car')) return 'rental';
        if (t.includes('shack')) return 'shack';
        if (t.includes('restaurant') || t.includes('dining') || t.includes('bakery') || t.includes('culinary') || t.includes('cafe') || t.includes('eatery')) return 'dining';
        if (t.includes('farm') || t.includes('village') || t.includes('experience') || t.includes('agro') || t.includes('spice') || t.includes('rural') || t.includes('eco') || t.includes('cultural')) return 'experience';
        return 'business';
      };

      const unified = [
        ...(vendors || []).map((v) => ({
          id: `vendor-${v.id}`,
          sourceId: String(v.id),
          kind: classifyVendorKind(v.type),
          name: v.title,
          category: v.type,
          ownerName: v.owner_name || 'Goan Host',
          taluka: v.taluka || '',
          village: v.village || v.location || '',
          location: v.location || v.taluka || 'Goa',
          description: v.description || `${v.type} located at ${v.location || 'Goa'}.`,
          priceRange: v.price_range || '',
          imageUrl: v.image_url || '',
          operatingHours: v.operating_hours || '9:00 AM - 9:00 PM',
          ownershipType: v.ownership_type || 'Independent Local',
          womenLed: Boolean(v.women_led),
          verificationTier: v.verification_tier || 'Platform Verified',
          phone: v.allow_public_contact ? (v.phone || '') : '',
          rating: Number(v.rating || 4.8)
        })),
        ...(guides || []).map((g) => ({
          id: `guide-${g.id}`,
          sourceId: String(g.id),
          kind: 'guide',
          name: g.name,
          category: 'Independent Local Guide',
          ownerName: g.name,
          taluka: g.taluka || '',
          village: g.location || g.taluka || '',
          location: g.taluka || g.location || 'Goa',
          description: `${g.specialty || 'Heritage & Eco Walks'} • Languages: ${g.languages || 'English, Konkani'} • ${g.experience_years || 3}+ yrs experience`,
          priceRange: 'Enquire for day/half-day rate',
          imageUrl: g.image_url || '',
          operatingHours: 'By Appointment',
          ownershipType: 'Independent Local',
          womenLed: false,
          verificationTier: 'Platform Verified',
          phone: '',
          rating: Number(g.rating || 4.9)
        })),
        ...(products || []).map((p) => ({
          id: `product-${p.id}`,
          sourceId: String(p.id),
          kind: 'artisan',
          name: p.title,
          category: `Artisan: ${p.category}`,
          ownerName: p.artisan_name,
          taluka: p.taluka || '',
          village: p.origin_village || '',
          location: p.location || p.taluka || 'Goa',
          description: p.story || 'Authentic handcrafted Goan product.',
          priceRange: `₹${Number(p.price).toLocaleString('en-IN')}`,
          imageUrl: p.image || '',
          operatingHours: 'Ships / Pickup',
          ownershipType: p.women_led ? 'Women-Led / SHG' : 'Local Artisan',
          womenLed: Boolean(p.women_led),
          verificationTier: p.verification_tier || 'Platform Verified',
          phone: '',
          rating: 4.9
        }))
      ];

      let list = unified;
      if (region && region !== 'All') {
        if (region === 'Hinterland Goa') {
          list = list.filter((i) => RURAL_TALUKAS.has(i.taluka));
        } else if (region === 'North Goa') {
          list = list.filter((i) => NORTH_TALUKAS.has(i.taluka) || String(i.location).toLowerCase().includes('north goa'));
        } else if (region === 'South Goa') {
          list = list.filter((i) => SOUTH_TALUKAS.has(i.taluka) || String(i.location).toLowerCase().includes('south goa'));
        }
      }
      if (taluka && taluka !== 'All') {
        const tq = String(taluka).toLowerCase();
        list = list.filter((i) => String(i.taluka || i.location || '').toLowerCase().includes(tq));
      }
      if (category && category !== 'All') {
        const cq = String(category).toLowerCase();
        if (cq === 'business') {
          list = list.filter((i) => i.kind === 'shack' || i.kind === 'dining' || i.kind === 'business');
        } else {
          list = list.filter((i) => i.kind === cq);
        }
      }
      if (ownershipType && ownershipType !== 'All') {
        const oq = String(ownershipType).toLowerCase();
        list = list.filter((i) => String(i.ownershipType || '').toLowerCase().includes(oq));
      }
      if (womenLed === 'true') list = list.filter((i) => i.womenLed);
      if (verifiedOnly === 'true') list = list.filter((i) => i.verificationTier !== 'Pending Verification');
      if (search) {
        const sq = String(search).toLowerCase();
        list = list.filter((i) =>
          [i.name, i.category, i.ownerName, i.location, i.taluka, i.village, i.description].some((f) => String(f || '').toLowerCase().includes(sq))
        );
      }

      list.sort((a, b) => fairScore(b) - fairScore(a));
      return res.json(list);
    } catch (err) {
      console.error('Discover local error:', err.message);
      return res.status(500).json({ message: 'Failed to load local businesses' });
    } finally {
      if (conn) conn.release();
    }
  });

  // 13. Homestay & Rural Experiences Endpoints
  router.get('/homestays', async (req, res) => {
    const { taluka, search } = req.query;
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute(
        "SELECT * FROM vendor_listings WHERE status = 'Active' AND LOWER(type) LIKE '%homestay%' AND LOWER(type) NOT LIKE '%shack%' AND LOWER(type) NOT LIKE '%farm%' AND LOWER(type) NOT LIKE '%artisan%' ORDER BY created_at DESC"
      );
      let list = rows || [];
      if (taluka && taluka !== 'All') {
        list = list.filter((h) => String(h.taluka || h.location || '').toLowerCase().includes(String(taluka).toLowerCase()));
      }
      if (search) {
        const sq = String(search).toLowerCase();
        list = list.filter((h) => [h.title, h.location, h.taluka, h.village, h.description].some((v) => String(v || '').toLowerCase().includes(sq)));
      }
      return res.json(list);
    } catch (err) {
      return res.status(500).json({ message: 'Failed to fetch homestays' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.get('/experiences', async (req, res) => {
    const { taluka, womenLed, search } = req.query;
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute(
        "SELECT * FROM vendor_listings WHERE status = 'Active' AND (LOWER(type) LIKE '%farm%' OR LOWER(type) LIKE '%village%' OR LOWER(type) LIKE '%agro%' OR LOWER(type) LIKE '%spice%' OR LOWER(type) LIKE '%rural%' OR LOWER(type) LIKE '%eco%' OR LOWER(type) LIKE '%cultural%') AND LOWER(type) NOT LIKE '%homestay%' AND LOWER(type) NOT LIKE '%artisan%' AND LOWER(type) NOT LIKE '%shack%' AND LOWER(type) NOT LIKE '%water%' AND LOWER(type) NOT LIKE '%rental%' AND LOWER(type) NOT LIKE '%restaurant%' ORDER BY created_at DESC"
      );
      let list = rows || [];
      if (taluka && taluka !== 'All') {
        list = list.filter((e) => String(e.taluka || e.location || '').toLowerCase().includes(String(taluka).toLowerCase()));
      }
      if (womenLed === 'true') list = list.filter((e) => Boolean(e.women_led));
      if (search) {
        const sq = String(search).toLowerCase();
        list = list.filter((e) => [e.title, e.type, e.location, e.taluka, e.description].some((v) => String(v || '').toLowerCase().includes(sq)));
      }
      return res.json(list);
    } catch (err) {
      return res.status(500).json({ message: 'Failed to fetch rural experiences' });
    } finally {
      if (conn) conn.release();
    }
  });

  // 14. Artisan Product Editing & Seller Order Fulfillment
  router.put('/marketplace/products/:id', authenticateToken, async (req, res) => {
    if (!['vendor', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Partner or Admin access required' });
    }
    const { title, price, stock, story, category, taluka, originVillage, image } = req.body;
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [rows] = await conn.execute('SELECT vendor_user_id, status FROM marketplace_products WHERE id = ?', [req.params.id]);
      if (rows.length === 0) return res.status(404).json({ message: 'Product not found' });
      if (req.user.role !== 'admin' && rows[0].vendor_user_id !== req.user.userId) {
        return res.status(403).json({ message: 'You can only edit your own craft products' });
      }
      const shouldResubmit = req.user.role !== 'admin' && rows[0].status === 'Rejected';
      await conn.execute(
        `UPDATE marketplace_products
         SET title = COALESCE(?, title),
             price = COALESCE(?, price),
             stock = COALESCE(?, stock),
             story = COALESCE(?, story),
             category = COALESCE(?, category),
             taluka = COALESCE(?, taluka),
             origin_village = COALESCE(?, origin_village),
             image = COALESCE(?, image),
             status = ${shouldResubmit ? "'Pending Review'" : 'status'},
             verification_tier = ${shouldResubmit ? "'Pending Verification'" : 'verification_tier'}
         WHERE id = ?`,
        [
          title || null,
          price !== undefined ? Number(price) : null,
          stock !== undefined ? Number(stock) : null,
          story || null,
          category || null,
          taluka || null,
          originVillage || null,
          image || null,
          req.params.id
        ]
      );
      return res.json({ success: true, message: 'Product updated successfully' });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to update product' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.get('/marketplace/seller-orders', authenticateToken, async (req, res) => {
    if (!['vendor', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Partner or Admin access required' });
    }
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [myProds] = req.user.role === 'admin'
        ? await conn.execute('SELECT id FROM marketplace_products')
        : await conn.execute('SELECT id FROM marketplace_products WHERE vendor_user_id = ?', [req.user.userId]);
      const myProdIds = new Set(myProds.map((p) => String(p.id)));
      const [orders] = await conn.execute('SELECT * FROM marketplace_orders ORDER BY created_at DESC LIMIT 100');

      const scoped = [];
      for (const o of orders) {
        let items = [];
        try { items = JSON.parse(o.items_json || '[]'); } catch {}
        const matchingItems = req.user.role === 'admin' ? items : items.filter((i) => myProdIds.has(String(i.id)));
        if (matchingItems.length > 0) {
          const sellerSubtotal = matchingItems.reduce((s, i) => s + (Number(i.price || 0) * Number(i.quantity || 1)), 0);
          scoped.push({
            order_ref: o.order_ref,
            customer_name: o.customer_name,
            shipping_address: o.shipping_address,
            status: o.status,
            fulfillment_status: o.fulfillment_status || 'Confirmed',
            items: matchingItems,
            seller_subtotal: sellerSubtotal,
            settlement_note: 'Manual bank/UPI settlement via Sushegaad GOA upon delivery confirmation (automated split payout not yet active).',
            created_at: o.created_at
          });
        }
      }
      return res.json(scoped);
    } catch (err) {
      return res.status(500).json({ message: 'Failed to load seller orders' });
    } finally {
      if (conn) conn.release();
    }
  });

  router.put('/marketplace/seller-orders/:orderRef/status', authenticateToken, async (req, res) => {
    if (!['vendor', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    const { fulfillmentStatus } = req.body;
    if (!['Confirmed', 'Processing', 'Shipped', 'Delivered'].includes(fulfillmentStatus)) {
      return res.status(400).json({ message: 'Invalid fulfillment status' });
    }
    let conn = null;
    try {
      conn = await pool.getConnection();
      if (req.user.role !== 'admin') {
        const [myProds] = await conn.execute('SELECT id FROM marketplace_products WHERE vendor_user_id = ?', [req.user.userId]);
        const myProdIds = new Set(myProds.map((p) => String(p.id)));
        const [oRows] = await conn.execute('SELECT items_json FROM marketplace_orders WHERE order_ref = ?', [req.params.orderRef]);
        if (oRows.length === 0) return res.status(404).json({ message: 'Order not found' });
        let items = [];
        try { items = JSON.parse(oRows[0].items_json || '[]'); } catch {}
        if (!items.some((i) => myProdIds.has(String(i.id)))) {
          return res.status(403).json({ message: 'You can only update fulfillment status for orders containing your own products' });
        }
      }
      await conn.execute('UPDATE marketplace_orders SET fulfillment_status = ? WHERE order_ref = ?', [fulfillmentStatus, req.params.orderRef]);
      return res.json({ success: true, fulfillmentStatus });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to update order status' });
    } finally {
      if (conn) conn.release();
    }
  });

  return router;
}

module.exports = {
  ensureCommunitySchema,
  logAdminAudit,
  createCommunityRouter,
  SEEDED_MARKETPLACE_PRODUCTS
};
