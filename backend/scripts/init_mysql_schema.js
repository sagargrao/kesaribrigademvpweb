const { query, endDB } = require('../config/db');

(async () => {
  try {
    await require('../config/db')();

    const schema = `
    CREATE DATABASE IF NOT EXISTS kesari_brigade;
    USE kesari_brigade;

    CREATE TABLE IF NOT EXISTS admins (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      phone VARCHAR(20),
      role VARCHAR(50) DEFAULT 'admin',
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_admins_email (email)
    );

    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      email VARCHAR(150),
      phone VARCHAR(20) UNIQUE NOT NULL,
      password VARCHAR(255),
      become_member TINYINT(1) DEFAULT 0,
      member_id VARCHAR(50) UNIQUE,
      role VARCHAR(50) DEFAULT 'user',
      status VARCHAR(50) DEFAULT 'Pending',
      qr_code_url VARCHAR(500),
      photo VARCHAR(500),
      blood_group VARCHAR(10),
      address TEXT,
      occupation VARCHAR(150),
      emergency_contact VARCHAR(50),
      interests TEXT,
      skills TEXT,
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_users_phone (phone),
      INDEX idx_users_member_id (member_id),
      INDEX idx_users_status (status)
    );

    CREATE TABLE IF NOT EXISTS members (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      member_id VARCHAR(50) UNIQUE NOT NULL,
      status VARCHAR(50) DEFAULT 'pending',
      joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      INDEX idx_members_member_id (member_id)
    );

    CREATE TABLE IF NOT EXISTS festivals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      slug VARCHAR(255) UNIQUE,
      short_description TEXT,
      description TEXT,
      image_url VARCHAR(500),
      start_date DATE,
      end_date DATE,
      target_donation DECIMAL(12,2) DEFAULT 0.00,
      schedule_json JSON,
      sponsors_json JSON,
      live_updates_json JSON,
      is_active TINYINT(1) DEFAULT 1,
      is_featured TINYINT(1) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_festivals_active (is_active),
      INDEX idx_festivals_featured (is_featured)
    );

    CREATE TABLE IF NOT EXISTS events (
      id INT AUTO_INCREMENT PRIMARY KEY,
      festival_id INT,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      image_url VARCHAR(500),
      event_date DATE,
      location VARCHAR(255),
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (festival_id) REFERENCES festivals(id) ON DELETE SET NULL,
      INDEX idx_events_festival (festival_id),
      INDEX idx_events_active (is_active)
    );

    CREATE TABLE IF NOT EXISTS gallery_categories (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      slug VARCHAR(150) UNIQUE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS gallery (
      id INT AUTO_INCREMENT PRIMARY KEY,
      category_id INT,
      title VARCHAR(255),
      image_url VARCHAR(500) NOT NULL,
      caption TEXT,
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES gallery_categories(id) ON DELETE SET NULL,
      INDEX idx_gallery_active (is_active),
      INDEX idx_gallery_category (category_id)
    );

    CREATE TABLE IF NOT EXISTS news_categories (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      slug VARCHAR(150) UNIQUE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS news (
      id INT AUTO_INCREMENT PRIMARY KEY,
      category_id INT,
      title VARCHAR(255) NOT NULL,
      content TEXT,
      image_url VARCHAR(500),
      author_name VARCHAR(150),
      is_published TINYINT(1) DEFAULT 1,
      published_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES news_categories(id) ON DELETE SET NULL,
      INDEX idx_news_published (is_published),
      INDEX idx_news_category (category_id)
    );

    CREATE TABLE IF NOT EXISTS donations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      festival_id INT,
      donor_name VARCHAR(150) NOT NULL,
      donor_phone VARCHAR(20),
      donor_email VARCHAR(150),
      amount DECIMAL(10,2) DEFAULT 0.00,
      payment_mode VARCHAR(50),
      transaction_id VARCHAR(150),
      receipt_number VARCHAR(100) UNIQUE,
      status VARCHAR(50) DEFAULT 'Pending',
      remarks TEXT,
      village VARCHAR(150),
      street VARCHAR(150),
      consent_publish TINYINT(1) DEFAULT 1,
      collector_id INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (festival_id) REFERENCES festivals(id) ON DELETE SET NULL,
      FOREIGN KEY (collector_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_donations_status (status),
      INDEX idx_donations_created (created_at)
    );

    CREATE TABLE IF NOT EXISTS donation_receipts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      donation_id INT NOT NULL,
      receipt_number VARCHAR(100) UNIQUE,
      receipt_url VARCHAR(500),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (donation_id) REFERENCES donations(id) ON DELETE CASCADE,
      INDEX idx_receipts_donation (donation_id)
    );

    CREATE TABLE IF NOT EXISTS volunteers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      festival_id INT,
      name VARCHAR(150) NOT NULL,
      phone VARCHAR(20) NOT NULL,
      email VARCHAR(150),
      skills TEXT,
      message TEXT,
      status VARCHAR(50) DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (festival_id) REFERENCES festivals(id) ON DELETE SET NULL,
      INDEX idx_volunteers_status (status),
      INDEX idx_volunteers_phone (phone)
    );

    CREATE TABLE IF NOT EXISTS house_collections (
      id INT AUTO_INCREMENT PRIMARY KEY,
      house_number VARCHAR(100),
      house_owner_name VARCHAR(150) NOT NULL,
      village VARCHAR(150),
      area VARCHAR(150),
      festival VARCHAR(150),
      collection_target DECIMAL(12,2) DEFAULT 0.00,
      amount_paid DECIMAL(12,2) DEFAULT 0.00,
      transaction_id VARCHAR(150),
      balance_amount DECIMAL(12,2) DEFAULT 0.00,
      payment_date DATE,
      collector_name VARCHAR(150),
      remarks TEXT,
      payment_status VARCHAR(50) DEFAULT 'Pending',
      created_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES admins(id) ON DELETE SET NULL,
      INDEX idx_house_collection_status (payment_status),
      INDEX idx_house_collection_village (village),
      INDEX idx_house_collection_collector (collector_name)
    );

    CREATE TABLE IF NOT EXISTS festival_expenses (
      id INT AUTO_INCREMENT PRIMARY KEY,
      expense_title VARCHAR(255) NOT NULL,
      category VARCHAR(100),
      amount DECIMAL(12,2) DEFAULT 0.00,
      expense_date DATE,
      paid_to VARCHAR(150),
      bill_number VARCHAR(100),
      receipt_url VARCHAR(500),
      description TEXT,
      festival VARCHAR(150),
      payment_method VARCHAR(100),
      created_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES admins(id) ON DELETE SET NULL,
      INDEX idx_festival_expense_festival (festival),
      INDEX idx_festival_expense_date (expense_date)
    );

    CREATE TABLE IF NOT EXISTS committee (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      role VARCHAR(150),
      image_url VARCHAR(500),
      phone VARCHAR(20),
      email VARCHAR(150),
      order_position INT DEFAULT 0,
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_committee_active (is_active),
      INDEX idx_committee_order (order_position)
    );

    CREATE TABLE IF NOT EXISTS sponsors (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      image_url VARCHAR(500),
      website VARCHAR(255),
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_sponsors_active (is_active)
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      name VARCHAR(150) NOT NULL,
      phone VARCHAR(20),
      email VARCHAR(150),
      message TEXT NOT NULL,
      rating INT DEFAULT 5,
      status VARCHAR(50) DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_feedback_status (status),
      INDEX idx_feedback_created (created_at)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      type VARCHAR(50) DEFAULT 'info',
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_notifications_active (is_active)
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      key_name VARCHAR(100) UNIQUE NOT NULL,
      value TEXT,
      updated_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (updated_by) REFERENCES admins(id) ON DELETE SET NULL,
      INDEX idx_settings_key (key_name)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      admin_id INT,
      action VARCHAR(255) NOT NULL,
      entity_type VARCHAR(100),
      entity_id INT,
      details TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL,
      INDEX idx_audit_logs_created (created_at)
    );

    CREATE TABLE IF NOT EXISTS login_history (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      admin_id INT,
      login_type VARCHAR(50) NOT NULL,
      ip_address VARCHAR(45),
      user_agent TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL,
      INDEX idx_login_history_created (created_at)
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      admin_id INT,
      token_hash VARCHAR(255) NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE,
      INDEX idx_sessions_expires (expires_at)
    );
    `;

    const statements = schema.split(';').filter(Boolean);
    for (const statement of statements) {
      await query(statement.trim());
    }

    console.log('MySQL schema initialized successfully.');
  } catch (error) {
    console.error('Schema initialization failed:', error.message);
  } finally {
    await endDB();
  }
})();
