const express = require('express');
const fs = require('fs');
const path = require('path');
const INITIAL_BEACHES_SEED = require('./beachesSeed');

const ALLOWED_TALUKAS = {
  'North Goa': ['Pernem', 'Bardez', 'Tiswadi'],
  'South Goa': ['Mormugao', 'Salcete', 'Quepem', 'Canacona']
};

function slugify(val) {
  return String(val || '')
    .toLowerCase()
    .trim()
    .replace(/beach/gi, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeMatchKey(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/\bbeach\b/gi, '')
    .replace(/[^a-z0-9]/g, '');
}

function safeParseJson(str, fallback) {
  if (Array.isArray(str)) return str;
  if (!str || typeof str !== 'string') return fallback;
  try {
    const parsed = JSON.parse(str);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function formatBeachRow(r) {
  const aliases = safeParseJson(r.aliases_json ?? r.aliases, []);
  const highlights = safeParseJson(r.highlights_json ?? r.highlights, []);
  const activities = safeParseJson(r.activities_json ?? r.activities, []);
  const bestTimeToVisit = safeParseJson(r.best_time_to_visit_json ?? r.bestTimeToVisit, []);
  const facilities = safeParseJson(r.facilities_json ?? r.facilities, []);
  const bestFor = safeParseJson(r.best_for_json ?? r.bestFor, []);
  const nearbyAttractions = safeParseJson(r.nearby_attractions_json ?? r.nearbyAttractions, []);
  const nearbyBeaches = safeParseJson(r.nearby_beaches_json ?? r.nearbyBeaches, []);
  const images = safeParseJson(r.images_json ?? r.images, []);
  const latNum = r.lat !== null && r.lat !== undefined && r.lat !== '' ? Number(r.lat) : (r.coordinates?.lat ?? null);
  const lngNum = r.lng !== null && r.lng !== undefined && r.lng !== '' ? Number(r.lng) : (r.coordinates?.lng ?? null);

  return {
    id: r.id,
    slug: r.slug || slugify(r.id || r.name),
    name: r.name,
    aliases,
    region: r.region,
    taluka: r.taluka,
    village: r.village || '',
    shortIntro: r.short_intro ?? r.shortIntro ?? '',
    description: r.description || '',
    atmosphere: r.atmosphere || '',
    highlights,
    activities,
    bestTimeToVisit,
    bestSeason: r.best_season ?? r.bestSeason ?? '',
    accessibility: r.accessibility || 'Easy',
    transportInfo: r.transport_info ?? r.transportInfo ?? '',
    parkingInfo: r.parking_info ?? r.parkingInfo ?? 'Not verified',
    swimmingSafety: r.swimming_safety ?? r.swimmingSafety ?? r.safety_tips ?? r.safetyTips ?? 'Not verified',
    safetyTips: r.safety_tips ?? r.safetyTips ?? r.swimming_safety ?? '',
    facilities,
    bestFor,
    nearbyAttractions,
    nearbyBeaches,
    responsibleGuidance: r.responsible_guidance ?? r.responsibleGuidance ?? '',
    crowdLevel: r.crowd_level ?? r.crowdLevel ?? 'Moderate',
    distanceFromPanaji: r.distance_from_panaji ?? r.distanceFromPanaji ?? '',
    coordinates: latNum !== null && lngNum !== null ? { lat: latNum, lng: lngNum } : undefined,
    lat: latNum,
    lng: lngNum,
    image: r.image_url ?? r.image ?? '',
    images: images.length > 0 ? images : (r.image_url || r.image ? [r.image_url || r.image] : []),
    imageVerified: Boolean(r.image_verified ?? r.imageVerified),
    isPublished: r.is_published !== undefined ? Boolean(r.is_published) : (r.isPublished !== undefined ? Boolean(r.isPublished) : true),
    verificationStatus: r.verification_status ?? r.verificationStatus ?? 'Verified',
    verificationNotes: r.verification_notes ?? r.verificationNotes ?? ''
  };
}

let beachesSeedReadyPromise = null;

async function ensureBeachesTableAndSeed(pool) {
  if (beachesSeedReadyPromise) return beachesSeedReadyPromise;
  beachesSeedReadyPromise = (async () => {
    let conn = null;
    try {
      conn = await pool.getConnection();
      // Fast path check: if table exists and all seeded beaches are already present, finish in 1 query
      try {
        const [cntRows] = await conn.execute('SELECT COUNT(*) AS cnt FROM beaches');
        if (cntRows && Number(cntRows[0]?.cnt || 0) >= INITIAL_BEACHES_SEED.length) {
          return;
        }
      } catch {
        // Table doesn't exist yet; run migration below
      }

      const migrationPath = path.join(__dirname, 'migrations', '001_beaches_directory.sql');
      if (fs.existsSync(migrationPath)) {
        const sql = fs.readFileSync(migrationPath, 'utf8');
        const statements = sql
          .split(';')
          .map((s) => s.trim())
          .filter(Boolean);
        for (const stmt of statements) {
          await conn.execute(stmt);
        }
      }

      const chunkSize = 25;
      for (let i = 0; i < INITIAL_BEACHES_SEED.length; i += chunkSize) {
        const chunk = INITIAL_BEACHES_SEED.slice(i, i + chunkSize);
        const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
        const params = [];
        for (const b of chunk) {
          params.push(
            b.id,
            b.slug || slugify(b.id),
            b.name,
            JSON.stringify(b.aliases || []),
            b.region,
            b.taluka,
            b.village || null,
            b.shortIntro || null,
            b.description,
            b.atmosphere || null,
            JSON.stringify(b.highlights || []),
            JSON.stringify(b.activities || []),
            JSON.stringify(b.bestTimeToVisit || []),
            b.bestSeason || null,
            b.accessibility || 'Easy',
            b.transportInfo || null,
            b.parkingInfo || 'Not verified',
            b.swimmingSafety || 'Not verified',
            b.swimmingSafety || null,
            JSON.stringify(b.facilities || []),
            JSON.stringify(b.bestFor || []),
            JSON.stringify(b.nearbyAttractions || []),
            JSON.stringify(b.nearbyBeaches || []),
            b.responsibleGuidance || null,
            b.crowdLevel || 'Moderate',
            b.distanceFromPanaji || null,
            b.lat ?? null,
            b.lng ?? null,
            b.image || null,
            JSON.stringify(b.images || (b.image ? [b.image] : [])),
            b.imageVerified ? 1 : 0,
            b.isPublished === false ? 0 : 1,
            b.verificationStatus || 'Verified',
            b.verificationNotes || null
          );
        }
        await conn.execute(
          `INSERT IGNORE INTO beaches
           (id, slug, name, aliases_json, region, taluka, village, short_intro, description, atmosphere,
            highlights_json, activities_json, best_time_to_visit_json, best_season, accessibility, transport_info,
            parking_info, swimming_safety, safety_tips, facilities_json, best_for_json, nearby_attractions_json,
            nearby_beaches_json, responsible_guidance, crowd_level, distance_from_panaji, lat, lng,
            image_url, images_json, image_verified, is_published, verification_status, verification_notes)
           VALUES ${placeholders}`,
          params
        );
      }
    } catch (err) {
      console.warn('[Beaches Migration/Seed Warning]:', err.message);
      beachesSeedReadyPromise = null;
    } finally {
      if (conn) conn.release();
    }
  })();
  return beachesSeedReadyPromise;
}

function matchesBeachQuery(beach, qRaw) {
  const key = normalizeMatchKey(qRaw);
  const rawLower = String(qRaw || '').toLowerCase().trim();
  if (!rawLower) return false;
  if (
    String(beach.id).toLowerCase() === rawLower ||
    String(beach.slug).toLowerCase() === rawLower ||
    normalizeMatchKey(beach.id) === key ||
    normalizeMatchKey(beach.slug) === key ||
    normalizeMatchKey(beach.name) === key
  ) {
    return true;
  }
  return (beach.aliases || []).some((a) => {
    const al = String(a || '').toLowerCase().trim();
    return al === rawLower || slugify(al) === rawLower || normalizeMatchKey(al) === key;
  });
}

function createBeachRouter({ pool, authenticateToken, verifyAdmin, getOptionalUser, logAdminAudit }) {
  const router = express.Router();

  // Trigger safe idempotent migration/seeding in background
  ensureBeachesTableAndSeed(pool);

  // GET /api/beaches — Full Goa Beach Directory (published only for public; all for Admin)
  router.get('/beaches', async (req, res) => {
    const optUser = getOptionalUser(req);
    const isAdmin = optUser?.role === 'admin';
    const includeUnpublished = isAdmin && req.query.includeUnpublished === 'true';
    const { region, taluka, search, verificationStatus } = req.query;

    let conn = null;
    let beaches = [];
    try {
      await ensureBeachesTableAndSeed(pool);
      conn = await pool.getConnection();
      const [rows] = await conn.execute(
        includeUnpublished
          ? 'SELECT * FROM beaches ORDER BY region ASC, taluka ASC, name ASC'
          : 'SELECT * FROM beaches WHERE is_published = 1 ORDER BY region ASC, taluka ASC, name ASC'
      );
      beaches = (rows || []).map(formatBeachRow);
    } catch (err) {
      console.warn('[GET /beaches DB fallback]:', err.message);
      beaches = INITIAL_BEACHES_SEED.map(formatBeachRow);
    } finally {
      if (conn) conn.release();
    }

    if (region && region !== 'all' && region !== 'All') {
      beaches = beaches.filter((b) => b.region.toLowerCase() === String(region).toLowerCase());
    }
    if (taluka && taluka !== 'all' && taluka !== 'All') {
      beaches = beaches.filter((b) => b.taluka.toLowerCase() === String(taluka).toLowerCase());
    }
    if (verificationStatus && verificationStatus !== 'all') {
      beaches = beaches.filter((b) => b.verificationStatus === verificationStatus);
    }
    if (search) {
      const sq = String(search).toLowerCase().trim();
      const sqKey = normalizeMatchKey(sq);
      beaches = beaches.filter((b) =>
        b.name.toLowerCase().includes(sq) ||
        b.taluka.toLowerCase().includes(sq) ||
        b.village.toLowerCase().includes(sq) ||
        b.shortIntro.toLowerCase().includes(sq) ||
        b.description.toLowerCase().includes(sq) ||
        (b.aliases || []).some((a) => String(a).toLowerCase().includes(sq) || (sqKey && normalizeMatchKey(a).includes(sqKey)))
      );
    }

    return res.json(beaches);
  });

  // GET /api/beaches/:slugOrId — Resolve beach by ID, slug, or alias
  router.get('/beaches/:slugOrId', async (req, res) => {
    const optUser = getOptionalUser(req);
    const isAdmin = optUser?.role === 'admin';
    const { slugOrId } = req.params;

    let conn = null;
    let allBeaches = [];
    try {
      await ensureBeachesTableAndSeed(pool);
      conn = await pool.getConnection();
      const [rows] = await conn.execute('SELECT * FROM beaches');
      allBeaches = (rows || []).map(formatBeachRow);
    } catch {
      allBeaches = INITIAL_BEACHES_SEED.map(formatBeachRow);
    } finally {
      if (conn) conn.release();
    }

    const match = allBeaches.find((b) => matchesBeachQuery(b, slugOrId));
    if (!match || (!isAdmin && !match.isPublished)) {
      return res.status(404).json({ message: 'Beach not found' });
    }

    const nearbyDetails = (match.nearbyBeaches || [])
      .map((nid) => allBeaches.find((b) => b.id === nid || b.slug === nid))
      .filter((b) => b && (isAdmin || b.isPublished))
      .map((b) => ({
        id: b.id,
        slug: b.slug,
        name: b.name,
        region: b.region,
        taluka: b.taluka,
        village: b.village,
        image: b.image,
        imageVerified: b.imageVerified
      }));

    return res.json({ ...match, nearbyBeachesDetails: nearbyDetails });
  });

  // GET /api/beaches/:slugOrId/nearby-local — Real approved community businesses near this beach
  router.get('/beaches/:slugOrId/nearby-local', async (req, res) => {
    const { slugOrId } = req.params;
    let conn = null;
    try {
      await ensureBeachesTableAndSeed(pool);
      conn = await pool.getConnection();
      const [beachRows] = await conn.execute('SELECT * FROM beaches');
      const allBeaches = (beachRows || []).map(formatBeachRow);
      const beach = allBeaches.find((b) => matchesBeachQuery(b, slugOrId));
      if (!beach) {
        return res.status(404).json({ message: 'Beach not found' });
      }

      const [vendorRows] = await conn.execute("SELECT * FROM vendor_listings WHERE status = 'Active'");
      const [guideRows] = await conn.execute(
        'SELECT g.id, g.name, g.specialty, g.languages, g.experience_years, g.bio, g.rating, g.image_url, g.taluka FROM guides g WHERE g.is_verified = 1'
      );

      const searchTerms = [
        beach.id,
        beach.slug,
        beach.name.replace(/\s*beach$/i, '').trim(),
        beach.taluka,
        ...(beach.village ? beach.village.split('/').map((s) => s.trim()) : []),
        ...(beach.aliases || []).map((a) => String(a).replace(/\s*beach$/i, '').trim())
      ]
        .map((t) => String(t || '').toLowerCase().trim())
        .filter((t) => t.length >= 3);

      const isNearbyText = (text) => {
        const hay = String(text || '').toLowerCase();
        return searchTerms.some((term) => hay.includes(term));
      };

      const matchedVendors = (vendorRows || []).filter((v) =>
        isNearbyText(`${v.location || ''} ${v.taluka || ''} ${v.village || ''} ${v.title || ''} ${v.description || ''}`)
      );
      const matchedGuides = (guideRows || []).filter((g) =>
        isNearbyText(`${g.taluka || ''} ${g.specialty || ''} ${g.bio || ''}`)
      );

      const sanitizeVendor = (v) => ({
        id: v.id,
        name: v.title,
        type: v.type,
        taluka: v.taluka || beach.taluka,
        village: v.village || '',
        location: v.location,
        description: v.description || '',
        priceRange: v.price_range || '',
        verificationTier: v.verification_tier || 'Platform Verified',
        imageUrl: v.image_url || '',
        phone: v.allow_public_contact ? (v.phone || '') : '',
        operatingHours: v.operating_hours || ''
      });

      const grouped = {
        shacks: [],
        restaurants: [],
        homestays: [],
        watersports: [],
        rentals: [],
        experiences: [],
        guides: matchedGuides.map((g) => ({
          id: String(g.id),
          name: g.name,
          specialty: g.specialty || 'Heritage & Coastal Walks',
          languages: g.languages || 'English, Konkani',
          experienceYears: g.experience_years || 2,
          taluka: g.taluka || beach.taluka,
          rating: Number(g.rating || 4.8),
          imageUrl: g.image_url || ''
        }))
      };

      for (const v of matchedVendors) {
        const t = String(v.type || '').toLowerCase();
        const item = sanitizeVendor(v);
        if (t.includes('homestay') || t.includes('guesthouse')) grouped.homestays.push(item);
        else if (t.includes('water') || t.includes('kayak') || t.includes('boat')) grouped.watersports.push(item);
        else if (t.includes('rental') || t.includes('transport') || t.includes('vehicle')) grouped.rentals.push(item);
        else if (t.includes('shack')) grouped.shacks.push(item);
        else if (t.includes('restaurant') || t.includes('dining') || t.includes('bakery') || t.includes('cafe')) grouped.restaurants.push(item);
        else grouped.experiences.push(item);
      }

      return res.json({
        beachId: beach.id,
        beachName: beach.name,
        taluka: beach.taluka,
        region: beach.region,
        totalPartners:
          grouped.shacks.length +
          grouped.restaurants.length +
          grouped.homestays.length +
          grouped.watersports.length +
          grouped.rentals.length +
          grouped.experiences.length +
          grouped.guides.length,
        ...grouped
      });
    } catch (err) {
      console.error('Nearby local beach query failed:', err.message);
      return res.status(500).json({ message: 'Failed to load nearby local businesses' });
    } finally {
      if (conn) conn.release();
    }
  });

  // POST /api/admin/beaches — Admin creates a new beach entry
  router.post('/admin/beaches', authenticateToken, verifyAdmin, async (req, res) => {
    const {
      name, slug, aliases, region, taluka, village, shortIntro, description,
      atmosphere, highlights, activities, bestTimeToVisit, bestSeason,
      accessibility, transportInfo, parkingInfo, swimmingSafety, facilities,
      bestFor, nearbyAttractions, nearbyBeaches, responsibleGuidance,
      crowdLevel, distanceFromPanaji, lat, lng, image, images,
      imageVerified, isPublished, verificationStatus, verificationNotes
    } = req.body;

    if (!name || !region || !taluka || !description) {
      return res.status(400).json({ message: 'Beach name, region, taluka, and description are required.' });
    }
    if (!ALLOWED_TALUKAS[region]) {
      return res.status(400).json({ message: 'Region must be North Goa or South Goa.' });
    }

    const cleanSlug = slugify(slug || name);
    const id = cleanSlug;
    let conn = null;
    try {
      await ensureBeachesTableAndSeed(pool);
      conn = await pool.getConnection();
      const [existing] = await conn.execute('SELECT id FROM beaches WHERE id = ? OR slug = ?', [id, cleanSlug]);
      if (existing.length > 0) {
        return res.status(409).json({ message: 'A beach with this slug or ID already exists.' });
      }

      const cleanLat = lat !== undefined && lat !== null && lat !== '' ? Number(lat) : null;
      const cleanLng = lng !== undefined && lng !== null && lng !== '' ? Number(lng) : null;
      if ((cleanLat !== null && !Number.isFinite(cleanLat)) || (cleanLng !== null && !Number.isFinite(cleanLng))) {
        return res.status(400).json({ message: 'Latitude and longitude must be valid numbers.' });
      }

      await conn.execute(
        `INSERT INTO beaches
         (id, slug, name, aliases_json, region, taluka, village, short_intro, description, atmosphere,
          highlights_json, activities_json, best_time_to_visit_json, best_season, accessibility, transport_info,
          parking_info, swimming_safety, safety_tips, facilities_json, best_for_json, nearby_attractions_json,
          nearby_beaches_json, responsible_guidance, crowd_level, distance_from_panaji, lat, lng,
          image_url, images_json, image_verified, is_published, verification_status, verification_notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, cleanSlug, String(name).trim(),
          JSON.stringify(Array.isArray(aliases) ? aliases : []),
          region, String(taluka).trim(), village || null,
          shortIntro || null, String(description).trim(), atmosphere || null,
          JSON.stringify(Array.isArray(highlights) ? highlights : []),
          JSON.stringify(Array.isArray(activities) ? activities : []),
          JSON.stringify(Array.isArray(bestTimeToVisit) ? bestTimeToVisit : []),
          bestSeason || null, accessibility || 'Easy', transportInfo || null,
          parkingInfo || 'Not verified', swimmingSafety || 'Not verified', swimmingSafety || null,
          JSON.stringify(Array.isArray(facilities) ? facilities : []),
          JSON.stringify(Array.isArray(bestFor) ? bestFor : []),
          JSON.stringify(Array.isArray(nearbyAttractions) ? nearbyAttractions : []),
          JSON.stringify(Array.isArray(nearbyBeaches) ? nearbyBeaches : []),
          responsibleGuidance || null, crowdLevel || 'Moderate', distanceFromPanaji || null,
          cleanLat, cleanLng,
          image || null,
          JSON.stringify(Array.isArray(images) ? images : (image ? [image] : [])),
          imageVerified ? 1 : 0,
          isPublished === false ? 0 : 1,
          verificationStatus || 'Pending Verification',
          verificationNotes || null
        ]
      );
      if (logAdminAudit) {
        await logAdminAudit(conn, req.user.userId, 'CREATE_BEACH', 'beach', id, `${name} (${region}, ${taluka})`);
      }
      const [created] = await conn.execute('SELECT * FROM beaches WHERE id = ?', [id]);
      return res.status(201).json({ success: true, beach: formatBeachRow(created[0]) });
    } catch (err) {
      console.error('Admin create beach error:', err.message);
      return res.status(500).json({ message: 'Failed to create beach listing' });
    } finally {
      if (conn) conn.release();
    }
  });

  // PUT /api/admin/beaches/:id — Admin updates beach info, coordinates, aliases, photo, publish/verification state
  router.put('/admin/beaches/:id', authenticateToken, verifyAdmin, async (req, res) => {
    const { id } = req.params;
    const body = req.body || {};
    let conn = null;
    try {
      await ensureBeachesTableAndSeed(pool);
      conn = await pool.getConnection();
      const [rows] = await conn.execute('SELECT * FROM beaches WHERE id = ? OR slug = ?', [id, id]);
      if (rows.length === 0) return res.status(404).json({ message: 'Beach not found' });
      const targetId = rows[0].id;

      const cleanLat = body.lat !== undefined ? (body.lat === '' || body.lat === null ? null : Number(body.lat)) : rows[0].lat;
      const cleanLng = body.lng !== undefined ? (body.lng === '' || body.lng === null ? null : Number(body.lng)) : rows[0].lng;

      await conn.execute(
        `UPDATE beaches
         SET name = COALESCE(?, name),
             slug = COALESCE(?, slug),
             aliases_json = COALESCE(?, aliases_json),
             region = COALESCE(?, region),
             taluka = COALESCE(?, taluka),
             village = COALESCE(?, village),
             short_intro = COALESCE(?, short_intro),
             description = COALESCE(?, description),
             atmosphere = COALESCE(?, atmosphere),
             transport_info = COALESCE(?, transport_info),
             parking_info = COALESCE(?, parking_info),
             swimming_safety = COALESCE(?, swimming_safety),
             facilities_json = COALESCE(?, facilities_json),
             responsible_guidance = COALESCE(?, responsible_guidance),
             crowd_level = COALESCE(?, crowd_level),
             distance_from_panaji = COALESCE(?, distance_from_panaji),
             lat = ?,
             lng = ?,
             image_url = COALESCE(?, image_url),
             images_json = COALESCE(?, images_json),
             image_verified = COALESCE(?, image_verified),
             is_published = COALESCE(?, is_published),
             verification_status = COALESCE(?, verification_status),
             verification_notes = COALESCE(?, verification_notes)
         WHERE id = ?`,
        [
          body.name ?? null,
          body.slug ? slugify(body.slug) : null,
          body.aliases !== undefined ? JSON.stringify(body.aliases) : null,
          body.region ?? null,
          body.taluka ?? null,
          body.village ?? null,
          body.shortIntro ?? null,
          body.description ?? null,
          body.atmosphere ?? null,
          body.transportInfo ?? null,
          body.parkingInfo ?? null,
          body.swimmingSafety ?? null,
          body.facilities !== undefined ? JSON.stringify(body.facilities) : null,
          body.responsibleGuidance ?? null,
          body.crowdLevel ?? null,
          body.distanceFromPanaji ?? null,
          cleanLat,
          cleanLng,
          body.image ?? null,
          body.images !== undefined ? JSON.stringify(body.images) : null,
          body.imageVerified !== undefined ? (body.imageVerified ? 1 : 0) : null,
          body.isPublished !== undefined ? (body.isPublished ? 1 : 0) : null,
          body.verificationStatus ?? null,
          body.verificationNotes ?? null,
          targetId
        ]
      );

      if (logAdminAudit) {
        await logAdminAudit(conn, req.user.userId, 'UPDATE_BEACH', 'beach', targetId, `verification=${body.verificationStatus || rows[0].verification_status}`);
      }
      const [updated] = await conn.execute('SELECT * FROM beaches WHERE id = ?', [targetId]);
      return res.json({ success: true, beach: formatBeachRow(updated[0]) });
    } catch (err) {
      console.error('Admin update beach error:', err.message);
      return res.status(500).json({ message: 'Failed to update beach' });
    } finally {
      if (conn) conn.release();
    }
  });

  // DELETE /api/admin/beaches/:id
  router.delete('/admin/beaches/:id', authenticateToken, verifyAdmin, async (req, res) => {
    let conn = null;
    try {
      conn = await pool.getConnection();
      const [resDel] = await conn.execute('DELETE FROM beaches WHERE id = ?', [req.params.id]);
      if (resDel.affectedRows === 0) return res.status(404).json({ message: 'Beach not found' });
      if (logAdminAudit) {
        await logAdminAudit(conn, req.user.userId, 'DELETE_BEACH', 'beach', req.params.id, 'Removed beach record');
      }
      return res.json({ success: true });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to delete beach' });
    } finally {
      if (conn) conn.release();
    }
  });

  return router;
}

module.exports = { createBeachRouter, INITIAL_BEACHES_SEED };
