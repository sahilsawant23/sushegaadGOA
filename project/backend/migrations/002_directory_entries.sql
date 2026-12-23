-- Migration 002: Complete Goa Directory Entries Table (Temples, Churches, Waterfalls, Culture, Authentic)
-- Safe & non-destructive migration for MySQL 8 / TiDB Cloud

CREATE TABLE IF NOT EXISTS directory_entries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category ENUM('temple', 'church', 'waterfall', 'culture', 'authentic') NOT NULL,
  item_id VARCHAR(120) NOT NULL,
  name VARCHAR(255) NOT NULL,
  region VARCHAR(100) DEFAULT 'All Goa',
  location VARCHAR(255) DEFAULT 'Goa',
  description TEXT NOT NULL,
  image_url VARCHAR(600) NULL,
  images_json TEXT NULL,
  details_json LONGTEXT NOT NULL,
  is_published BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_directory_category_item (category, item_id),
  INDEX idx_directory_category_published (category, is_published),
  INDEX idx_directory_region (region)
);
