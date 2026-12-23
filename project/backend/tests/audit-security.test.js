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
    await conn.execute("DELETE FROM vendor_listings WHERE email LIKE 'e2e_cat_%@test.local'");
    await conn.execute("DELETE FROM consent_logs WHERE email LIKE 'e2e_cat_%@test.local'");
    await conn.execute("DELETE FROM users WHERE email LIKE 'e2e_cat_%@test.local'");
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

test('Partner Onboarding Lifecycle: Owner submission -> Pending -> Admin Verify & Approve -> Live Category Sections', async () => {
  const adm = await api('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@sushegaadgoa.com', password: 'admin123' })
  });
  assert.equal(adm.status, 200);
  const admHeaders = { Authorization: `Bearer ${adm.body.token}` };

  const cats = [
    { businessCategory: 'homestay', expectedRole: 'vendor', name: 'E2E Heritage Homestay' },
    { businessCategory: 'artisan', expectedRole: 'vendor', name: 'E2E Kunbi Weavers SHG' },
    { businessCategory: 'farmer', expectedRole: 'vendor', name: 'E2E Sattari Spice Farm' },
    { businessCategory: 'rental', expectedRole: 'rental', name: 'E2E Bardez Scooters' },
    { businessCategory: 'watersports', expectedRole: 'vendor', name: 'E2E Baga Kayaking' }
  ];

  const created = [];
  for (const c of cats) {
    const email = `e2e_cat_${c.businessCategory}@test.local`;
    const reg = await api('/vendors/register', {
      method: 'POST',
      body: JSON.stringify({
        ownerName: 'Test Owner',
        email,
        phone: '9876543210',
        password: 'password123',
        businessCategory: c.businessCategory,
        businessName: c.name,
        location: 'Bardez, Goa',
        taluka: 'Bardez'
      })
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.role, c.expectedRole);
    assert.ok(reg.body.listingId);

    // Owner sees their own submitted Pending Review application
    const myApps = await api('/vendors/my-applications', {
      headers: { Authorization: `Bearer ${reg.body.token}` }
    });
    assert.equal(myApps.status, 200);
    assert.ok(myApps.body.some((a) => a.id === reg.body.listingId && a.status === 'Pending Review'));
    created.push({ ...c, id: reg.body.listingId, token: reg.body.token });
  }

  // Before Admin approval, none of these unverified listings appear on public discovery
  const beforeDiscover = await api('/discover/local');
  assert.equal(beforeDiscover.status, 200);
  for (const item of created) {
    assert.ok(!beforeDiscover.body.some((d) => d.sourceId === item.id));
  }

  // Admin inspects & approves all 5 categories
  const adminList = await api('/vendors/listings', { headers: admHeaders });
  assert.equal(adminList.status, 200);
  for (const item of created) {
    assert.ok(adminList.body.some((v) => v.id === item.id));
    const appRes = await api(`/admin/vendors/listings/${item.id}/approve`, {
      method: 'PUT',
      headers: admHeaders,
      body: JSON.stringify({ verificationTier: 'Platform Verified' })
    });
    assert.equal(appRes.status, 200);
    assert.equal(appRes.body.status, 'Active');
  }

  // Verify approved businesses appear ONLY in their strict dedicated category sections
  const [discoverAfter, homestaysAfter, expAfter, discoverExp, discoverArtisan, discoverWater, activeVendors] = await Promise.all([
    api('/discover/local'),
    api('/homestays'),
    api('/experiences'),
    api('/discover/local?category=experience'),
    api('/discover/local?category=artisan'),
    api('/discover/local?category=watersports'),
    api('/vendors/listings?status=Active')
  ]);

  assert.equal(discoverAfter.status, 200);
  assert.ok(created.every((c) => discoverAfter.body.some((d) => d.sourceId === c.id)));
  const homestayId = created.find((c) => c.businessCategory === 'homestay').id;
  const farmerId = created.find((c) => c.businessCategory === 'farmer').id;
  const artisanId = created.find((c) => c.businessCategory === 'artisan').id;
  const waterId = created.find((c) => c.businessCategory === 'watersports').id;
  const rentalId = created.find((c) => c.businessCategory === 'rental').id;

  // Homestay is strictly in /homestays and NOT in /experiences
  assert.ok(homestaysAfter.body.some((h) => h.id === homestayId));
  assert.equal(homestaysAfter.body.some((h) => h.id === farmerId || h.id === artisanId || h.id === waterId), false);

  // Village & Rural Goan Experiences (/experiences) contains farmer ONLY — never homestay, artisan, or watersports
  assert.ok(expAfter.body.some((e) => e.id === farmerId));
  assert.equal(expAfter.body.some((e) => e.id === homestayId || e.id === artisanId || e.id === waterId || e.id === rentalId), false);

  // Strict category filtering in /discover/local
  assert.ok(discoverExp.body.some((d) => d.sourceId === farmerId));
  assert.equal(discoverExp.body.some((d) => d.sourceId === homestayId || d.sourceId === artisanId || d.sourceId === waterId), false);
  assert.ok(discoverArtisan.body.some((d) => d.sourceId === artisanId));
  assert.equal(discoverArtisan.body.some((d) => d.sourceId === farmerId || d.sourceId === homestayId), false);
  assert.ok(discoverWater.body.some((d) => d.sourceId === waterId));
  assert.equal(discoverWater.body.some((d) => d.sourceId === farmerId || d.sourceId === homestayId), false);

  assert.ok(activeVendors.body.some((v) => v.id === rentalId));
  assert.ok(activeVendors.body.some((v) => v.id === artisanId));

  // Verify Owner dashboard reflects Active & Platform Verified
  const rentalApps = await api('/vendors/my-applications', {
    headers: { Authorization: `Bearer ${created.find((c) => c.businessCategory === 'rental').token}` }
  });
  assert.ok(rentalApps.body.some((a) => a.status === 'Active' && a.verification_tier === 'Platform Verified'));
});

test('5-Role Login & Strict Cross-Role RBAC Isolation Matrix', async () => {
  const portals = [
    { email: 'demo@goa.com', password: 'password123', expectedRole: 'user', wrongRole: 'vendor' },
    { email: 'vendor@shackgoa.com', password: 'password123', expectedRole: 'vendor', wrongRole: 'guide' },
    { email: 'guide@goa.com', password: 'password123', expectedRole: 'guide', wrongRole: 'rental' },
    { email: 'rental@goa.com', password: 'password123', expectedRole: 'rental', wrongRole: 'user' }
  ];

  const tokens = {};
  for (const p of portals) {
    // Portal mismatch MUST fail (403)
    const badPortal = await api('/login', {
      method: 'POST',
      body: JSON.stringify({ email: p.email, password: p.password, expectedRole: p.wrongRole })
    });
    assert.equal(badPortal.status, 403, `Expected 403 when ${p.email} picks ${p.wrongRole} portal`);
    assert.equal(badPortal.body.token, undefined);

    // Matching portal MUST succeed (200) and return verified role
    const okLogin = await api('/login', {
      method: 'POST',
      body: JSON.stringify({ email: p.email, password: p.password, expectedRole: p.expectedRole })
    });
    assert.equal(okLogin.status, 200);
    assert.equal(okLogin.body.role, p.expectedRole);
    tokens[p.expectedRole] = okLogin.body.token;
  }

  // Admin portal rejection for admin login through public tab + clean /admin/login
  const admWrongPortal = await api('/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@sushegaadgoa.com', password: 'admin123', expectedRole: 'user' })
  });
  assert.equal(admWrongPortal.status, 403);

  const admLogin = await api('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@sushegaadgoa.com', password: 'admin123' })
  });
  assert.equal(admLogin.status, 200);
  assert.equal(admLogin.body.role, 'admin');
  tokens.admin = admLogin.body.token;

  // Cross-role isolation checks
  const crossMatrix = [
    ['user', '/vendors/dashboard-summary'],
    ['user', '/guide/dashboard'],
    ['user', '/rentals/partner-bookings'],
    ['user', '/admin/impact-summary'],
    ['vendor', '/guide/dashboard'],
    ['vendor', '/rentals/partner-bookings'],
    ['vendor', '/admin/impact-summary'],
    ['guide', '/vendors/dashboard-summary'],
    ['guide', '/rentals/partner-bookings'],
    ['guide', '/admin/impact-summary'],
    ['rental', '/vendors/dashboard-summary'],
    ['rental', '/guide/dashboard'],
    ['rental', '/admin/impact-summary']
  ];
  for (const [role, endpoint] of crossMatrix) {
    const res = await api(endpoint, { headers: { Authorization: `Bearer ${tokens[role]}` } });
    assert.equal(res.status, 403, `Role ${role} must get 403 on ${endpoint}`);
  }

  // Own dashboards respond cleanly (200)
  const ownChecks = await Promise.all([
    api('/vendors/dashboard-summary', { headers: { Authorization: `Bearer ${tokens.vendor}` } }),
    api('/guide/dashboard', { headers: { Authorization: `Bearer ${tokens.guide}` } }),
    api('/rentals/partner-bookings', { headers: { Authorization: `Bearer ${tokens.rental}` } }),
    api('/admin/impact-summary', { headers: { Authorization: `Bearer ${tokens.admin}` } })
  ]);
  for (const oc of ownChecks) {
    assert.equal(oc.status, 200);
  }
});

test('Pending Partner Restriction: Unapproved newly registered vendor/rental cannot perform active partner mutations (403)', async () => {
  const pendingVendorEmail = `e2e_cat_pendv_${Date.now()}@test.local`;
  const pendingRentalEmail = `e2e_cat_pendr_${Date.now()}@test.local`;

  const [pv, pr] = await Promise.all([
    api('/vendors/register', {
      method: 'POST',
      body: JSON.stringify({
        ownerName: 'Pending Artisan',
        email: pendingVendorEmail,
        phone: '9876500001',
        password: 'password123',
        businessCategory: 'artisan',
        businessName: 'Pending Craft Co-op',
        location: 'Mapusa, Goa',
        taluka: 'Bardez'
      })
    }),
    api('/vendors/register', {
      method: 'POST',
      body: JSON.stringify({
        ownerName: 'Pending Rental',
        email: pendingRentalEmail,
        phone: '9876500002',
        password: 'password123',
        businessCategory: 'rental',
        businessName: 'Pending Scooters',
        location: 'Calangute, Goa',
        taluka: 'Bardez'
      })
    })
  ]);
  assert.equal(pv.status, 201);
  assert.equal(pr.status, 201);

  const [statusToggle, prodAttempt, fleetAttempt] = await Promise.all([
    api(`/vendors/listings/${pv.body.listingId}/status`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${pv.body.token}` },
      body: JSON.stringify({ status: 'Active' })
    }),
    api('/marketplace/products', {
      method: 'POST',
      headers: { Authorization: `Bearer ${pv.body.token}` },
      body: JSON.stringify({ title: 'Blocked Craft', artisanName: 'Pending', price: 500 })
    }),
    api('/rentals/vehicles', {
      method: 'POST',
      headers: { Authorization: `Bearer ${pr.body.token}` },
      body: JSON.stringify({ name: 'Blocked Scooter', dailyPrice: 500 })
    })
  ]);

  assert.equal(statusToggle.status, 403);
  assert.equal(prodAttempt.status, 403);
  assert.equal(fleetAttempt.status, 403);
});

test('Listing lifecycle: Admin reject with reason -> owner fix & resubmit -> Admin approve makes public', async () => {
  const unique = Date.now();
  const partnerEmail = `lifecycle-${unique}@testgoa.com`;

  // 1. Register new local business (Pending Review)
  const reg = await api('/vendors/register', {
    method: 'POST',
    body: JSON.stringify({
      ownerName: 'Goan Spice Weaver',
      email: partnerEmail,
      phone: '9876511122',
      password: 'password123',
      businessCategory: 'artisan',
      businessName: `Kunbi Weave Studio ${unique}`,
      location: 'Quepem, Goa',
      taluka: 'Quepem',
      description: 'Handwoven organic cotton Kunbi sarees.'
    })
  });
  assert.equal(reg.status, 201);
  const listingId = reg.body.listingId;
  const partnerToken = reg.body.token;
  assert.ok(listingId && partnerToken);

  // 2. Login as Admin
  const adminRes = await api('/admin/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'admin@sushegaadgoa.com',
      password: 'admin123'
    })
  });
  assert.equal(adminRes.status, 200);
  const adminToken = adminRes.body.token;

  // 3. Admin sees Pending Review listing in /vendors/listings when authenticated
  const adminListings = await api('/vendors/listings', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(adminListings.status, 200);
  const pendingRow = adminListings.body.find((r) => r.id === listingId);
  assert.ok(pendingRow);
  assert.equal(pendingRow.status, 'Pending Review');

  // 4. Admin rejects with feedback reason
  const rejectReason = 'Please add clearer pricing range and workshop hours.';
  const rejectRes = await api(`/admin/vendors/listings/${listingId}/reject`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ rejectionReason: rejectReason })
  });
  assert.equal(rejectRes.status, 200);
  assert.equal(rejectRes.body.status, 'Rejected');

  // 5. Partner sees Rejected status + feedback in my-applications, and listing is NOT public
  const myAppsRejected = await api('/vendors/my-applications', {
    headers: { Authorization: `Bearer ${partnerToken}` }
  });
  assert.equal(myAppsRejected.status, 200);
  const rejectedApp = myAppsRejected.body.find((r) => r.id === listingId);
  assert.equal(rejectedApp.status, 'Rejected');
  assert.equal(rejectedApp.rejection_reason, rejectReason);

  const publicWhileRejected = await api('/discover/local');
  assert.equal(publicWhileRejected.status, 200);
  assert.equal(publicWhileRejected.body.some((r) => r.sourceId === listingId || r.id === listingId), false);

  // 6. Owner fixes details and resubmits -> status returns to Pending Review & rejection_reason clears
  const resubmitRes = await api(`/vendors/listings/${listingId}/resubmit`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${partnerToken}` },
    body: JSON.stringify({
      priceRange: '₹1,200 - ₹3,500',
      description: 'Handwoven Kunbi sarees. Open Mon-Sat 10am-6pm.'
    })
  });
  assert.equal(resubmitRes.status, 200);
  assert.equal(resubmitRes.body.status, 'Pending Review');

  const myAppsPending = await api('/vendors/my-applications', {
    headers: { Authorization: `Bearer ${partnerToken}` }
  });
  const resubmittedApp = myAppsPending.body.find((r) => r.id === listingId);
  assert.equal(resubmittedApp.status, 'Pending Review');
  assert.equal(resubmittedApp.rejection_reason, null);

  // 7. Admin approves -> becomes Active & appears on public discovery
  const approveRes = await api(`/admin/vendors/listings/${listingId}/approve`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ verificationTier: 'Platform Verified' })
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.body.status, 'Active');

  const [publicAfterApprove, activeAfterApprove] = await Promise.all([
    api('/discover/local'),
    api('/vendors/listings?status=Active')
  ]);
  assert.equal(publicAfterApprove.status, 200);
  assert.equal(publicAfterApprove.body.some((r) => r.sourceId === listingId), true);
  assert.equal(activeAfterApprove.status, 200);
  assert.equal(activeAfterApprove.body.some((r) => r.id === listingId && r.status === 'Active'), true);
});

test('Goa Beach Directory: 54 unique beaches, zero business leaks, alias resolution & taluka filters', async () => {
  const [allRes, tiswadiRes, keriSearch, hollantSearch, lvSearch, querimDetail, keriDetail, ozranDetail, lvDetail, hollantDetail, missingRes, nearbyRes] = await Promise.all([
    api('/beaches'),
    api('/beaches?region=North%20Goa&taluka=Tiswadi'),
    api('/beaches?search=Keri'),
    api('/beaches?search=Hollant'),
    api('/beaches?search=Little%20Vagator'),
    api('/beaches/querim'),
    api('/beaches/keri'),
    api('/beaches/ozran'),
    api('/beaches/little-vagator'),
    api('/beaches/hollant'),
    api('/beaches/non-existent-beach-xyz'),
    api('/beaches/arambol/nearby-local')
  ]);

  assert.equal(allRes.status, 200);
  assert.ok(Array.isArray(allRes.body));
  assert.ok(allRes.body.length >= 54, `Expected >= 54 beaches, got ${allRes.body.length}`);

  // No duplicates by id or slug, and Curlies shack is never listed as a beach
  const ids = new Set(allRes.body.map((b) => b.id));
  const slugs = new Set(allRes.body.map((b) => b.slug));
  assert.equal(ids.size, allRes.body.length);
  assert.equal(slugs.size, allRes.body.length);
  assert.equal(allRes.body.some((b) => b.name.toLowerCase().includes('curlies')), false);

  // Required new & preserved beaches check
  const requiredSlugs = [
    'querim', 'kalacha', 'arambol', 'mandrem', 'ashvem', 'morjim',
    'chapora', 'ozran', 'sinquerim', 'coco', 'kegdole',
    'miramar', 'caranzalem', 'dona-paula', 'vaiguinim', 'bambolim', 'siridao',
    'bogmalo', 'baina', 'hansa', 'majorda', 'dharvalem',
    'polem', 'calangute', 'palolem', 'anjuna', 'vagator'
  ];
  for (const s of requiredSlugs) {
    assert.ok(ids.has(s) || slugs.has(s), `Missing expected beach: ${s}`);
  }

  // Taluka filter check (Tiswadi = 6 beaches)
  assert.equal(tiswadiRes.status, 200);
  assert.equal(tiswadiRes.body.length, 6);

  // Alias search checks
  assert.ok(keriSearch.body.some((b) => b.id === 'querim'));
  assert.ok(hollantSearch.body.some((b) => b.id === 'holland-issorsim'));
  assert.ok(lvSearch.body.some((b) => b.id === 'ozran'));

  // Alias detail resolution -> canonical single entries
  assert.equal(querimDetail.status, 200);
  assert.equal(keriDetail.status, 200);
  assert.equal(querimDetail.body.id, keriDetail.body.id);

  assert.equal(ozranDetail.status, 200);
  assert.equal(lvDetail.status, 200);
  assert.equal(ozranDetail.body.id, lvDetail.body.id);

  assert.equal(hollantDetail.status, 200);
  assert.equal(hollantDetail.body.id, 'holland-issorsim');

  assert.equal(missingRes.status, 404);
  assert.equal(nearbyRes.status, 200);
  assert.ok(Array.isArray(nearbyRes.body.shacks));
  assert.ok(Array.isArray(nearbyRes.body.guides));

  // Verify /realtime/places?category=beaches and /realtime/places/:id never return cafes/shacks as beaches
  const [rtBeaches, rtMissing] = await Promise.all([
    api('/realtime/places?category=beaches'),
    api('/realtime/places/non-existent-beach-id-999')
  ]);
  assert.equal(rtBeaches.status, 200);
  assert.ok(Array.isArray(rtBeaches.body));
  assert.equal(
    rtBeaches.body.some((p) => {
      const t = String(p.type || '').toLowerCase();
      return t.includes('cafe') || t.includes('club') || t.includes('restaurant') || t.includes('hotel') || String(p.name || '').includes('Artjuna');
    }),
    false
  );
  assert.equal(rtMissing.status, 404);
});

test('Goa Beach Admin RBAC: Tourists & Vendors blocked (401/403); Admin CRUD & publish toggle works', async () => {
  const unauth = await api('/admin/beaches', {
    method: 'POST',
    body: JSON.stringify({ name: 'Unauthorized Beach', region: 'North Goa', taluka: 'Bardez', description: 'Blocked' })
  });
  assert.equal(unauth.status, 401);

  const touristLogin = await api('/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'demo@goa.com', password: 'password123', expectedRole: 'user' })
  });
  assert.equal(touristLogin.status, 200);
  const forbiddenCreate = await api('/admin/beaches', {
    method: 'POST',
    headers: { Authorization: `Bearer ${touristLogin.body.token}` },
    body: JSON.stringify({ name: 'Forbidden Beach', region: 'North Goa', taluka: 'Bardez', description: 'Blocked' })
  });
  assert.equal(forbiddenCreate.status, 403);

  const admLogin = await api('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@sushegaadgoa.com', password: 'admin123' })
  });
  assert.equal(admLogin.status, 200);
  const admHeaders = { Authorization: `Bearer ${admLogin.body.token}` };

  const slugName = `Audit Cove ${Date.now()}`;
  const createRes = await api('/admin/beaches', {
    method: 'POST',
    headers: admHeaders,
    body: JSON.stringify({
      name: slugName,
      aliases: ['Audit Cove Alias'],
      region: 'South Goa',
      taluka: 'Canacona',
      village: 'Audit Test',
      description: 'Temporary test beach verifying admin CRUD.',
      lat: 15.0501,
      lng: 73.9801,
      isPublished: false,
      verificationStatus: 'Pending Verification'
    })
  });
  assert.equal(createRes.status, 201);
  const createdId = createRes.body.beach.id;

  // Unpublished beach must be hidden from public /beaches
  const pubHidden = await api(`/beaches/${createdId}`);
  assert.equal(pubHidden.status, 404);

  // Admin publishes and verifies
  const updRes = await api(`/admin/beaches/${createdId}`, {
    method: 'PUT',
    headers: admHeaders,
    body: JSON.stringify({ isPublished: true, verificationStatus: 'Verified' })
  });
  assert.equal(updRes.status, 200);
  assert.equal(updRes.body.beach.isPublished, true);

  const pubVisible = await api(`/beaches/${createdId}`);
  assert.equal(pubVisible.status, 200);

  // Cleanup test beach
  const delRes = await api(`/admin/beaches/${createdId}`, {
    method: 'DELETE',
    headers: admHeaders
  });
  assert.equal(delRes.status, 200);
});
