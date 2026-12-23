const express = require('express');
const fs = require('fs');
const path = require('path');

const ALLOWED_CATEGORIES = ['temple', 'church', 'waterfall', 'culture', 'authentic'];
const SEED_PATH = path.join(__dirname, 'directorySeed.json');

let directorySeedCache = null;
function loadDirectorySeed() {
  if (directorySeedCache) return directorySeedCache;
  if (!fs.existsSync(SEED_PATH)) {
    directorySeedCache = [];
    return directorySeedCache;
  }
  try {
    directorySeedCache = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
  } catch {
    directorySeedCache = [];
  }
  return directorySeedCache;
}

function safeParseJson(str, fallback) {
  if (str === null || str === undefined) return fallback;
  if (typeof str === 'object') return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function formatDirectoryRow(r) {
  const details = safeParseJson(r.details_json, {});
  const images = safeParseJson(r.images_json, []);
  const rawId = r.item_id ?? r.id;
  const parsedId = /^\d+$/.test(String(rawId)) ? Number(rawId) : String(rawId);

  return {
    ...details,
    id: parsedId,
    categoryKey: r.category,
    name: r.name,
    region: r.region || details.region || 'All Goa',
    location: r.location || details.location || 'Goa',
    description: r.description || details.description || '',
    image: r.image_url ?? details.image ?? '',
    images: images.length > 0 ? images : (Array.isArray(details.images) ? details.images : [])
  };
}

let directoryReadyPromise = null;
const directoryMemCache = new Map();

async function batchInsertDirectoryRows(conn, rows, upsert = false) {
  const chunkSize = 50;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, 1)').join(', ');
    const params = [];
    for (const item of chunk) {
      const { category, item_id, name, region, location, description, image_url, images_json, details_json } = item;
      params.push(
        category,
        String(item_id),
        name,
        region || 'All Goa',
        location || 'Goa',
        description || '',
        image_url || '',
        typeof images_json === 'string' ? images_json : JSON.stringify(images_json || []),
        typeof details_json === 'string' ? details_json : JSON.stringify(details_json || {})
      );
    }
    const sql = upsert
      ? `INSERT INTO directory_entries (category, item_id, name, region, location, description, image_url, images_json, details_json, is_published)
         VALUES ${placeholders}
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           region = VALUES(region),
           location = VALUES(location),
           description = VALUES(description),
           image_url = VALUES(image_url),
           images_json = VALUES(images_json),
           details_json = VALUES(details_json)`
      : `INSERT IGNORE INTO directory_entries (category, item_id, name, region, location, description, image_url, images_json, details_json, is_published)
         VALUES ${placeholders}`;
    await conn.execute(sql, params);
  }
}

async function ensureDirectoryTableAndSeed(pool) {
  if (directoryReadyPromise) return directoryReadyPromise;
  directoryReadyPromise = (async () => {
    const seedItems = loadDirectorySeed();
    let conn = null;
    try {
      conn = await pool.getConnection();
      // Fast path check: if table exists and already seeded, finish in 1 query
      try {
        const [cntRows] = await conn.execute('SELECT COUNT(*) AS cnt FROM directory_entries');
        if (cntRows && Number(cntRows[0]?.cnt || 0) >= seedItems.length && seedItems.length > 0) {
          return;
        }
      } catch {
        // Table doesn't exist yet; run migration below
      }

      const migrationPath = path.join(__dirname, 'migrations', '002_directory_entries.sql');
      if (fs.existsSync(migrationPath)) {
        const sql = fs.readFileSync(migrationPath, 'utf8');
        const statements = sql.split(';').map(s => s.trim()).filter(Boolean);
        for (const stmt of statements) {
          await conn.execute(stmt);
        }
      }

      if (seedItems.length > 0) {
        await batchInsertDirectoryRows(conn, seedItems, false);
      }
    } catch (err) {
      console.warn('[Directory Migration/Seed Warning]:', err.message);
      directoryReadyPromise = null;
    } finally {
      if (conn) conn.release();
    }
  })();
  return directoryReadyPromise;
}

function createDirectoryRouter({ pool, authenticateToken, verifyAdmin }) {
  const router = express.Router();

  // Warm schema check in background
  ensureDirectoryTableAndSeed(pool);

  router.get('/directory/:category', async (req, res) => {
    const category = String(req.params.category || '').toLowerCase();
    if (!ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Unsupported directory category' });
    }

    const memHit = directoryMemCache.get(category);
    if (memHit && Date.now() - memHit.ts < 5 * 60 * 1000) {
      return res.json(memHit.data);
    }

    let conn = null;
    try {
      await ensureDirectoryTableAndSeed(pool);
      conn = await pool.getConnection();
      const [rows] = await conn.execute(
        'SELECT * FROM directory_entries WHERE category = ? AND is_published = 1 ORDER BY id ASC',
        [category]
      );
      const formatted = (rows || []).map(formatDirectoryRow);
      directoryMemCache.set(category, { data: formatted, ts: Date.now() });
      return res.json(formatted);
    } catch (err) {
      console.warn(`[GET /directory/${category} fallback]:`, err.message);
      const seedFallback = loadDirectorySeed()
        .filter(item => item.category === category)
        .map(item => formatDirectoryRow(item));
      return res.json(seedFallback);
    } finally {
      if (conn) conn.release();
    }
  });

  router.post('/directory/:category', authenticateToken, verifyAdmin, async (req, res) => {
    const category = String(req.params.category || '').toLowerCase();
    if (!ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Unsupported directory category' });
    }

    const { id, name, region, location, description, image, images, ...restDetails } = req.body || {};
    if (!name || !description) {
      return res.status(400).json({ message: 'Name and description are required' });
    }

    const itemId = String(id || `${category}-${Date.now()}`);
    let conn = null;
    try {
      await ensureDirectoryTableAndSeed(pool);
      conn = await pool.getConnection();
      await batchInsertDirectoryRows(conn, [{
        category,
        item_id: itemId,
        name: String(name).trim(),
        region: region || 'All Goa',
        location: location || 'Goa',
        description: String(description).trim(),
        image_url: image || (Array.isArray(images) && images[0]) || '',
        images_json: Array.isArray(images) ? images : (image ? [image] : []),
        details_json: {
          ...restDetails,
          region: region || 'All Goa',
          location: location || 'Goa',
          image: image || (Array.isArray(images) && images[0]) || '',
          images: Array.isArray(images) ? images : (image ? [image] : [])
        }
      }], true);
      directoryMemCache.delete(category);
      return res.status(201).json({ success: true, id: itemId, category });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to save directory entry', error: err.message });
    } finally {
      if (conn) conn.release();
    }
  });

  return router;
}

module.exports = {
  createDirectoryRouter,
  ensureDirectoryTableAndSeed,
  batchInsertDirectoryRows
};
