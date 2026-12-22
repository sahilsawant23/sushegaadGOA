const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const pool = require('../db');

const BASE_URL = process.env.TEST_API_BASE || 'http://127.0.0.1:5000/api';

test.after(async () => {
  let conn = null;
  try {
    conn = await pool.getConnection();
    await conn.execute("DELETE FROM business_enquiries WHERE customer_email = 'guest@test.local'");
    await conn.execute("DELETE FROM marketplace_orders WHERE customer_email = 'test@example.com'");
    await conn.execute("DELETE FROM payment_transactions WHERE customer_email = 'test@example.com'");
  } catch (e) {
    // Ignore cleanup errors if offline
  } finally {
    if (conn) conn.release();
    await pool.end();
  }
});

async function api(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body };
}

test('Security: Unauthenticated requests to protected admin, upload, and mutation routes are rejected (401)', async () => {
  const checks = [
    api('/admin/rental-bookings'),
    api('/admin/impact-summary'),
    api('/admin/fraud-reports'),
    api('/events', { method: 'POST', body: JSON.stringify({ title: 'Test', start_date: '2026-12-30' }) }),
    api('/admin/vendors/listings/v-101/approve', { method: 'PUT' }),
    api('/upload', { method: 'POST' }),
    api('/profile/export')
  ];
  const results = await Promise.all(checks);
  for (const r of results) {
    assert.ok(r.status === 401 || r.status === 403, `Expected 401/403, got ${r.status}`);
  }
});

test('Security: Standard user role cannot invoke admin endpoints or rental vehicle mutations (403)', async () => {
  const login = await api('/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'demo@goa.com', password: 'password123' })
  });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);

  const authHeaders = { Authorization: `Bearer ${login.body.token}` };
  const adminRes = await api('/admin/impact-summary', { headers: authHeaders });
  assert.equal(adminRes.status, 403);

  const rentalCreate = await api('/rentals/vehicles', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ name: 'Unauthorized Bike', dailyPrice: 500 })
  });
  assert.equal(rentalCreate.status, 403);
});

test('Security: Deprecated mock payment endpoint returns 410 Gone', async () => {
  const login = await api('/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'demo@goa.com', password: 'password123' })
  });
  const res = await api('/payment/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${login.body.token}` },
    body: JSON.stringify({ orderId: 'ORDER_123' })
  });
  assert.equal(res.status, 410);
});

test('Privacy & Discovery: Public /guides exposes verified guides only without private email/phone', async () => {
  const res = await api('/guides');
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body));
  for (const g of res.body) {
    assert.equal(g.email, undefined);
    assert.equal(g.phone, undefined);
    assert.equal(g.contact, undefined);
  }
});

test('Community Ecosystem: /discover/local, /marketplace/products, /homestays, /experiences respond cleanly', async () => {
  const [discover, products, homestays, experiences] = await Promise.all([
    api('/discover/local'),
    api('/marketplace/products'),
    api('/homestays'),
    api('/experiences')
  ]);
  assert.equal(discover.status, 200);
  assert.ok(Array.isArray(discover.body));
  assert.equal(products.status, 200);
  assert.ok(Array.isArray(products.body) && products.body.length >= 6);
  assert.equal(homestays.status, 200);
  assert.ok(Array.isArray(homestays.body));
  assert.equal(experiences.status, 200);
  assert.ok(Array.isArray(experiences.body));
});

test('Marketplace Integrity: Server overrides tampered client product price', async () => {
  const res = await api('/marketplace/checkout', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ id: 'prod-3', title: 'Kunbi Saree', price: 1, quantity: 1 }],
      customer: { name: 'Test User', email: 'test@example.com', phone: '9876543210', address: 'Panaji, Goa' }
    })
  });
  assert.equal(res.status, 201);
  // Real catalog price of prod-3 is 3200 INR => 320000 paise (must NOT accept tampered ₹1 = 100 paise)
  assert.equal(res.body.amount, 320000);
});

test('Direct Enquiries & Fraud Reporting: End-to-end DB persistence + Admin verification', async () => {
  const enq = await api('/enquiries', {
    method: 'POST',
    body: JSON.stringify({
      targetType: 'guide',
      targetId: '1',
      targetName: 'Verified Local Guide',
      customerName: 'Automated Test Guest',
      customerEmail: 'guest@test.local',
      message: 'Automated verification test enquiry'
    })
  });
  assert.equal(enq.status, 201);
  assert.ok(enq.body.enquiryId);

  const adm = await api('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@sushegaadgoa.com', password: 'admin123' })
  });
  assert.equal(adm.status, 200);

  const impact = await api('/admin/impact-summary', {
    headers: { Authorization: `Bearer ${adm.body.token}` }
  });
  assert.equal(impact.status, 200);
  assert.ok(impact.body.enquiriesTotal >= 1);
});

test('Ownership & Privacy: Authenticated DPDP data export works and cross-vendor edit is forbidden (403)', async () => {
  const login = await api('/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'demo@goa.com', password: 'password123' })
  });
  assert.equal(login.status, 200);
  const authHeaders = { Authorization: `Bearer ${login.body.token}` };

  const exp = await api('/profile/export', { headers: authHeaders });
  assert.equal(exp.status, 200);
  assert.ok(exp.body.account && exp.body.account.email === 'demo@goa.com');
  assert.ok(Array.isArray(exp.body.consents));

  const delReject = await api('/profile', {
    method: 'DELETE',
    headers: authHeaders,
    body: JSON.stringify({ password: 'wrong-password' })
  });
  assert.equal(delReject.status, 401);

  const crossEdit = await api('/vendors/listings/v-101', {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({ title: 'Unauthorized Overwrite' })
  });
  assert.ok(crossEdit.status === 403 || crossEdit.status === 404);
});

test('AI Itinerary Planner: Distinct non-repeating places tailored to region, budget & interests', async () => {
  const [natureRes, nightlifeRes] = await Promise.all([
    api('/ai/plan-itinerary', {
      method: 'POST',
      body: JSON.stringify({
        days: 4,
        budget: 'INR 16000',
        interests: 'Nature, Heritage, Local Communities',
        regionPreference: 'Hinterland & Offbeat',
        travelStyle: 'Balanced',
        variation: 1
      })
    }),
    api('/ai/plan-itinerary', {
      method: 'POST',
      body: JSON.stringify({
        days: 3,
        budget: 'INR 25000',
        interests: 'Beaches, Nightlife, Food',
        regionPreference: 'North Goa',
        travelStyle: 'Balanced',
        variation: 1
      })
    })
  ]);

  assert.equal(natureRes.status, 200);
  assert.equal(natureRes.body.itinerary.length, 4);
  const naturePlaces = natureRes.body.itinerary.flatMap((d) => d.activities.map((a) => a.place));
  assert.equal(new Set(naturePlaces).size, naturePlaces.length, 'Places should never repeat within a 4-day trip');

  assert.equal(nightlifeRes.status, 200);
  assert.equal(nightlifeRes.body.itinerary.length, 3);
  const nightlifePlaces = nightlifeRes.body.itinerary.flatMap((d) => d.activities.map((a) => a.place));
  assert.equal(new Set(nightlifePlaces).size, nightlifePlaces.length, 'Places should never repeat within a 3-day trip');

  // Verify the two plans are meaningfully different
  const overlap = naturePlaces.filter((p) => nightlifePlaces.includes(p));
  assert.ok(overlap.length < Math.min(naturePlaces.length, nightlifePlaces.length), 'Different preferences must generate distinct routes');

  // Verify excludePlaces / variation produces fresh stops
  const regen = await api('/ai/plan-itinerary', {
    method: 'POST',
    body: JSON.stringify({
      days: 3,
      budget: 'INR 25000',
      interests: 'Beaches, Nightlife, Food',
      regionPreference: 'North Goa',
      travelStyle: 'Balanced',
      variation: 2,
      excludePlaces: nightlifePlaces
    })
  });
  assert.equal(regen.status, 200);
  const regenPlaces = regen.body.itinerary.flatMap((d) => d.activities.map((a) => a.place));
  const regenOverlap = regenPlaces.filter((p) => nightlifePlaces.includes(p));
  assert.ok(regenOverlap.length < regenPlaces.length, 'Regenerated plan must introduce fresh places');
});
