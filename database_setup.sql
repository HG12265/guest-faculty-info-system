-- ============================================================
-- Guest Faculty Information & Academic Dossier Management System
-- Institution: Periyar University
-- Database Setup & Initial Super Admin Account
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Departments Table
CREATE TABLE IF NOT EXISTS departments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  department_name VARCHAR(150) NOT NULL UNIQUE,
  department_code VARCHAR(20) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Admin Users Table
CREATE TABLE IF NOT EXISTS admin_users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'SUPER_ADMIN',
  token_version INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Guest Faculty Table
CREATE TABLE IF NOT EXISTS guest_faculty (
  id INT AUTO_INCREMENT PRIMARY KEY,
  emp_code VARCHAR(30) UNIQUE,
  first_name VARCHAR(60) NOT NULL,
  last_name VARCHAR(60),
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  dept_id INT NOT NULL,
  designation VARCHAR(100) NOT NULL DEFAULT 'Guest Lecturer',
  dob DATE,
  doj DATE,
  gender VARCHAR(10),
  blood_group VARCHAR(10),
  mobile_1 VARCHAR(15),
  mobile_2 VARCHAR(15),
  personal_email VARCHAR(100),
  address_present TEXT,
  address_permanent TEXT,
  photo_path VARCHAR(255),
  resume_path VARCHAR(255),
  pan_no VARCHAR(20),
  bank_account_no VARCHAR(40),
  bank_name VARCHAR(100),
  ifsc_code VARCHAR(20),
  is_first_login TINYINT NOT NULL DEFAULT 1,
  is_active TINYINT NOT NULL DEFAULT 1,
  public_enabled TINYINT NOT NULL DEFAULT 0,
  token_version INT NOT NULL DEFAULT 0,
  registered_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dept_id) REFERENCES departments(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Qualifications Table
CREATE TABLE IF NOT EXISTS guest_qualifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  qualification VARCHAR(100) NOT NULL,
  institute VARCHAR(200) NOT NULL,
  year_from INT,
  year_upto INT NOT NULL,
  percentage_or_cgpa VARCHAR(20),
  class_division VARCHAR(50),
  arrange_order INT DEFAULT 1,
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Experience Table
CREATE TABLE IF NOT EXISTS guest_experiences (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  institution VARCHAR(200) NOT NULL,
  role VARCHAR(100) NOT NULL,
  exp_type VARCHAR(50) NOT NULL,
  from_date DATE NOT NULL,
  to_date DATE,
  is_current TINYINT NOT NULL DEFAULT 0,
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Publications Table
CREATE TABLE IF NOT EXISTS guest_publications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  p_type VARCHAR(50) NOT NULL,
  title TEXT NOT NULL,
  journal_or_publisher TEXT NOT NULL,
  p_level VARCHAR(30) DEFAULT 'International',
  authors TEXT NOT NULL,
  author_order VARCHAR(30),
  volume INT,
  issue INT,
  page_from INT,
  page_to INT,
  impact_factor DECIMAL(6,3),
  indexing VARCHAR(100),
  p_year INT NOT NULL,
  doi VARCHAR(200),
  webpage TEXT,
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Research Projects & Grants Table
CREATE TABLE IF NOT EXISTS guest_projects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  project_title TEXT NOT NULL,
  funding_agency VARCHAR(150) NOT NULL,
  role VARCHAR(50) NOT NULL,
  sanctioned_amount DECIMAL(12,2),
  sanction_date DATE,
  duration_from DATE,
  duration_to DATE,
  status VARCHAR(30) DEFAULT 'Ongoing',
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Patents Table
CREATE TABLE IF NOT EXISTS guest_patents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  title TEXT NOT NULL,
  patent_number VARCHAR(50) NOT NULL,
  country VARCHAR(50) DEFAULT 'India',
  filing_date DATE,
  status VARCHAR(50) NOT NULL,
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Copyrights Table
CREATE TABLE IF NOT EXISTS guest_copyrights (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  title TEXT NOT NULL,
  reg_number VARCHAR(100) NOT NULL,
  reg_date DATE NOT NULL,
  category VARCHAR(100) NOT NULL,
  status VARCHAR(50) NOT NULL,
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. PhD Produced / Guidance Table
CREATE TABLE IF NOT EXISTS guest_phd_produced (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  scholar_name VARCHAR(150) NOT NULL,
  thesis_title TEXT NOT NULL,
  university VARCHAR(200) NOT NULL,
  reg_year INT NOT NULL,
  awarded_year INT,
  role VARCHAR(50) NOT NULL,
  status VARCHAR(50) NOT NULL,
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Awards & Honours Table
CREATE TABLE IF NOT EXISTS guest_awards (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  award_title TEXT NOT NULL,
  awarding_body VARCHAR(200) NOT NULL,
  award_date DATE NOT NULL,
  level VARCHAR(50) NOT NULL,
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Seminars & Conferences Organized Table
CREATE TABLE IF NOT EXISTS guest_seminars (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  event_type VARCHAR(50) NOT NULL,
  title TEXT NOT NULL,
  role VARCHAR(50) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  level VARCHAR(30) NOT NULL,
  funding_support DECIMAL(10,2),
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Invited Talks & Lectures Table
CREATE TABLE IF NOT EXISTS guest_lectures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  topic TEXT NOT NULL,
  event_title VARCHAR(200) NOT NULL,
  lecture_type VARCHAR(50) NOT NULL,
  host_institution VARCHAR(200) NOT NULL,
  lecture_date DATE NOT NULL,
  mode VARCHAR(20) DEFAULT 'Offline',
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Foreign Visits Table
CREATE TABLE IF NOT EXISTS guest_foreign_visits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  country VARCHAR(100) NOT NULL,
  host_institution VARCHAR(200) NOT NULL,
  purpose TEXT NOT NULL,
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  sponsoring_agency VARCHAR(150),
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Research Interests / Specializations Table
CREATE TABLE IF NOT EXISTS guest_specializations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  subject_area VARCHAR(100) NOT NULL,
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Positions Held Table
CREATE TABLE IF NOT EXISTS guest_positions_held (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  position_title VARCHAR(150) NOT NULL,
  department_or_body VARCHAR(150) NOT NULL,
  from_date DATE NOT NULL,
  to_date DATE,
  responsibilities TEXT,
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Academic Webpages Table
CREATE TABLE IF NOT EXISTS guest_webpages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL UNIQUE,
  google_scholar TEXT,
  scopus_id TEXT,
  vidwan_id TEXT,
  orcid_id VARCHAR(50),
  personal_website TEXT,
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Supporting Evidence Documents Table
CREATE TABLE IF NOT EXISTS guest_evidence (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  module_key VARCHAR(40) NOT NULL,
  record_id INT NOT NULL,
  original_name VARCHAR(200) NOT NULL,
  disk_name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY record_evidence (faculty_id, module_key, record_id),
  FOREIGN KEY (faculty_id) REFERENCES guest_faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- Insert Permanent Super Administrator Account
-- Email: guestfaculty@periyaruniversity.ac.in
-- Password: admin@123 (bcrypt hash below)
-- ============================================================
INSERT INTO admin_users (name, email, password, role, token_version)
VALUES (
  'GF-IMS Administrator',
  'guestfaculty@periyaruniversity.ac.in',
  '$2b$10$ENSCXzA9VU5tXw3OyOLStOOauDI0Gd824xMLwuoGC8fF72RR1Xh5y',
  'SUPER_ADMIN',
  0
)
ON DUPLICATE KEY UPDATE
  password = VALUES(password),
  role = VALUES(role),
  token_version = token_version + 1;
