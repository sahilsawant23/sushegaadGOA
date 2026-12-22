-- SQL Schema for Sushegaad GOA Platform Database
-- Supports: Travelers, Admin Dashboard, Verified Local Guides, Shack & Restaurant Vendors, Vehicle Fleets & Water Sports

CREATE DATABASE IF NOT EXISTS goa_db;
USE goa_db;

-- 1. Users Master Table (Supports: user, admin, guide, vendor)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin', 'guide', 'vendor') DEFAULT 'user',
  phone VARCHAR(50),
  location VARCHAR(100),
  bio TEXT,
  has_premium_access BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Shack, Restaurant & Vendor Listings Table
CREATE TABLE IF NOT EXISTS vendor_listings (
  id VARCHAR(100) PRIMARY KEY,
  vendor_user_id INT,
  title VARCHAR(255) NOT NULL,
  type VARCHAR(100) NOT NULL, -- Beach Shack, Restaurant & Dining, Scooter & Car Rental, Water Sports Operator, Artisan Workshop
  location VARCHAR(255) NOT NULL,
  owner_name VARCHAR(255),
  email VARCHAR(255),
  phone VARCHAR(50),
  license_number VARCHAR(100),
  capacity_inventory VARCHAR(100),
  documents_json TEXT, -- JSON containing Tourism License, FSSAI Cert, Owner ID, Front Photo
  status ENUM('Pending Review', 'Active', 'Rejected') DEFAULT 'Pending Review',
  rating DECIMAL(3, 2) DEFAULT 5.0,
  active_bookings INT DEFAULT 0,
  revenue_this_month DECIMAL(10, 2) DEFAULT 0.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (vendor_user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 3. Scooter & Car Fleet Rental Bookings Table
CREATE TABLE IF NOT EXISTS rental_bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id VARCHAR(100) NOT NULL UNIQUE,
  customer_name VARCHAR(255) NOT NULL,
  customer_email VARCHAR(255) NOT NULL,
  customer_phone VARCHAR(50) NOT NULL,
  driving_license VARCHAR(100) NOT NULL,
  vehicle_name VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL, -- Thar 4x4, Creta, Vespa 125, Activa 6G, Himalayan 450
  daily_price DECIMAL(10, 2) NOT NULL,
  rental_days INT NOT NULL,
  pickup_hub VARCHAR(255) NOT NULL,
  pickup_date DATE,
  dropoff_date DATE,
  total_amount DECIMAL(10, 2) NOT NULL,
  deposit DECIMAL(10, 2) DEFAULT 3000.00,
  payment_id VARCHAR(100),
  payment_status VARCHAR(50) DEFAULT 'Paid',
  status ENUM('Confirmed', 'Vehicle Handed Over', 'Completed', 'Cancelled') DEFAULT 'Confirmed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tour & Guide Bookings Table
CREATE TABLE IF NOT EXISTS tour_bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id VARCHAR(100) UNIQUE,
  user_id INT,
  guide_id INT,
  tour_title VARCHAR(255) NOT NULL,
  booking_date DATE NOT NULL,
  total_price DECIMAL(10, 2) NOT NULL,
  status VARCHAR(50) DEFAULT 'Confirmed',
  guests INT DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 5. Verified Local Guides Table
CREATE TABLE IF NOT EXISTS guides (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE,
  phone VARCHAR(50),
  specialty VARCHAR(255),
  languages VARCHAR(255),
  license_no VARCHAR(100),
  rating DECIMAL(3, 2) DEFAULT 4.9,
  status ENUM('Verified', 'Pending Verification', 'Rejected') DEFAULT 'Verified',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Support & Contact Form Messages Table
CREATE TABLE IF NOT EXISTS contact_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  subject VARCHAR(255),
  message TEXT NOT NULL,
  status ENUM('Unread', 'In Progress', 'Resolved') DEFAULT 'Unread',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Wishlist / Saved Itineraries Table
CREATE TABLE IF NOT EXISTS wishlist (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  item_id VARCHAR(100) NOT NULL,
  item_type VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 8. Destinations & Hidden Gems Table
CREATE TABLE IF NOT EXISTS destinations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  region VARCHAR(100), -- North, South, Central, Old Goa
  description TEXT,
  category VARCHAR(100),
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  image_url VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 9. Community Enquiries, Artisan Products, Trust & Impact Tables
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
  status ENUM('New', 'Contacted', 'Confirmed', 'Closed') DEFAULT 'New',
  partner_reply TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS marketplace_products (
  id VARCHAR(100) PRIMARY KEY,
  vendor_user_id INT NULL,
  title VARCHAR(255) NOT NULL,
  artisan_name VARCHAR(255) NOT NULL,
  taluka VARCHAR(100) DEFAULT 'Tiswadi',
  origin_village VARCHAR(120) NULL,
  location VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  stock INT DEFAULT 10,
  image VARCHAR(500) NULL,
  story TEXT NULL,
  women_led BOOLEAN DEFAULT FALSE,
  eco_certified BOOLEAN DEFAULT FALSE,
  status ENUM('Pending Review', 'Active', 'Rejected') DEFAULT 'Pending Review',
  verification_tier VARCHAR(50) DEFAULT 'Pending Verification',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS fraud_reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  target_type VARCHAR(50) NOT NULL,
  target_id VARCHAR(100) NOT NULL,
  target_name VARCHAR(255) NULL,
  reporter_name VARCHAR(255) NULL,
  reporter_email VARCHAR(255) NULL,
  reason VARCHAR(150) NOT NULL,
  details TEXT NOT NULL,
  status ENUM('Open', 'Investigating', 'Resolved', 'Dismissed') DEFAULT 'Open',
  admin_notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_type VARCHAR(50) NOT NULL,
  target_type VARCHAR(50) NOT NULL,
  target_id VARCHAR(100) NOT NULL,
  taluka VARCHAR(100) NULL,
  women_led BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_user_id INT NULL,
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(60) NOT NULL,
  target_id VARCHAR(100) NOT NULL,
  details TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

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
);

CREATE TABLE IF NOT EXISTS consent_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  email VARCHAR(255) NOT NULL,
  consent_type VARCHAR(80) NOT NULL,
  terms_version VARCHAR(40) DEFAULT '2026-12',
  accepted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS group_trips (
  code VARCHAR(40) PRIMARY KEY,
  data_json LONGTEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);


