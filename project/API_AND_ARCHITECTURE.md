# SUSHEGAAD GOA — API, Database & Deployment Architecture

## 1. Environment Variables Required (`project/backend/.env`)
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL=true`
- `JWT_SECRET` (required strong random secret; never deploy with fallback secret)
- `JWT_EXPIRES_IN=30d`
- `CORS_ORIGIN=https://sushegaadgoa.pages.dev,http://localhost:5173`
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
- `OPENWEATHER_API_KEY` (server-side proxy `/api/weather`)
- `FRONTEND_URL=https://sushegaadgoa.pages.dev`
- Optional SMTP/Email (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`)

## 2. Database Schema & Startup Reconciliation
Canonical DDL lives in `project/backend/sql-schema.sql`, reconciled safely at startup by `ensureCommunitySchema(conn)` in `project/backend/communityRoutes.js`:
- **Core Auth & Users:** `users` (`user`, `admin`, `guide`, `vendor`, `rental`, `artisan`, `homestay`), `consent_logs`
- **Local Business Ecosystem:** `vendor_listings` (with `taluka`, `village`, `ownership_type`, `women_led`, `price_range`, `image_url`, `verification_tier`), `guides`, `guide_documents`, `guide_portfolio`
- **Artisan Marketplace:** `marketplace_products`, `marketplace_orders` (with `fulfillment_status`)
- **Enquiries & Trust:** `business_enquiries`, `reviews` (multi-target + `verified_booking`), `fraud_reports`, `admin_audit_logs`
- **Bookings, Rentals & Impact:** `bookings`, `rental_vehicles`, `rental_bookings`, `payment_transactions`, `analytics_events`, `group_trips`

## 3. Core API Surface (`/api`)
- **Auth & DPDP Privacy:** `POST /register`, `POST /login`, `POST /admin/login`, `PUT /profile/password`, `GET /profile/export`, `DELETE /profile`
- **Community Discovery:** `GET /discover/local`, `GET /guides`, `GET /guides/:id`, `GET /homestays`, `GET /experiences`, `GET /marketplace/products`
- **Partner Onboarding & Management:** `POST /vendors/register`, `POST /vendors/listings`, `PUT/DELETE /vendors/listings/:id`, `PUT /vendors/listings/:id/status`, `POST/PUT /marketplace/products`, `GET /marketplace/seller-orders`, `PUT /marketplace/seller-orders/:orderRef/status`
- **Direct Enquiries:** `POST /enquiries`, `GET /enquiries/partner`, `PUT /enquiries/:id/status`
- **Trust & Admin Impact:** `POST /reports/fraud`, `POST /analytics/event`, `GET /admin/impact-summary`, `GET/PUT /admin/fraud-reports*`, `PUT /admin/vendors/listings/:id/approve|reject`, `PUT /admin/guides/:id/verify`, `GET /admin/audit-logs`

## 4. Verification Tier Policy
- `Pending Verification`: Self-listed by partner; awaiting document moderation.
- `Platform Verified`: Reviewed by Sushegaad GOA moderators (never displays unauthorized government seals).
- `Community Vouched`: Endorsed by a verified local cooperative, SHG federation, or institution.
