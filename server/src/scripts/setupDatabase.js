require('dotenv').config();
const db = require('../config/database');

const createTables = async () => {
  try {
    console.log('Creating database tables...');

    // Users table
    await db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role ENUM('individual', 'business_owner', 'employee', 'super_admin') DEFAULT 'individual',
        first_name VARCHAR(100),
        last_name VARCHAR(100),
        profile_picture VARCHAR(500),
        headline VARCHAR(200),
        bio TEXT,
        location VARCHAR(200),
        website VARCHAR(500),
        phone VARCHAR(20),
        linkedin_url VARCHAR(500),
        twitter_url VARCHAR(500),
        skills TEXT, -- JSON array of skills
        experience TEXT, -- JSON array of experience objects
        education TEXT, -- JSON array of education objects
        is_verified BOOLEAN DEFAULT FALSE,
        is_active BOOLEAN DEFAULT TRUE,
        email_verified BOOLEAN DEFAULT FALSE,
        email_verification_token VARCHAR(255),
        password_reset_token VARCHAR(255),
        password_reset_expires DATETIME,
        last_login DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Companies table
    await db.run(`
      CREATE TABLE IF NOT EXISTS companies (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        owner_id INTEGER NOT NULL,
        name VARCHAR(200) NOT NULL,
        slug VARCHAR(200) UNIQUE,
        description TEXT,
        industry VARCHAR(100),
        company_size ENUM('1-10', '11-50', '51-200', '201-500', '501-1000', '1000+') DEFAULT '1-10',
        founded_year INTEGER,
        website VARCHAR(500),
        email VARCHAR(255),
        phone VARCHAR(20),
        address TEXT,
        city VARCHAR(100),
        state VARCHAR(100),
        country VARCHAR(100),
        postal_code VARCHAR(20),
        latitude DECIMAL(10, 8),
        longitude DECIMAL(11, 8),
        logo VARCHAR(500),
        cover_image VARCHAR(500),
        is_verified BOOLEAN DEFAULT FALSE,
        is_active BOOLEAN DEFAULT TRUE,
        subscription_plan ENUM('free', 'basic', 'premium', 'enterprise') DEFAULT 'free',
        subscription_expires DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    // Connections table (professional networking)
    await db.run(`
      CREATE TABLE IF NOT EXISTS connections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        requester_id INTEGER NOT NULL,
        receiver_id INTEGER NOT NULL,
        status ENUM('pending', 'accepted', 'declined', 'blocked') DEFAULT 'pending',
        message TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE(requester_id, receiver_id)
      )
    `);

    // Posts table (social feed)
    await db.run(`
      CREATE TABLE IF NOT EXISTS posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        company_id INTEGER,
        content TEXT NOT NULL,
        media_urls TEXT, -- JSON array of media URLs
        post_type ENUM('text', 'image', 'video', 'link', 'job', 'event') DEFAULT 'text',
        visibility ENUM('public', 'connections', 'company') DEFAULT 'public',
        likes_count INTEGER DEFAULT 0,
        comments_count INTEGER DEFAULT 0,
        shares_count INTEGER DEFAULT 0,
        is_active BOOLEAN DEFAULT TRUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL
      )
    `);

    // Post likes table
    await db.run(`
      CREATE TABLE IF NOT EXISTS post_likes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE(post_id, user_id)
      )
    `);

    // Post comments table
    await db.run(`
      CREATE TABLE IF NOT EXISTS post_comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        parent_id INTEGER,
        content TEXT NOT NULL,
        likes_count INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (parent_id) REFERENCES post_comments(id) ON DELETE CASCADE
      )
    `);

    // Business listings table
    await db.run(`
      CREATE TABLE IF NOT EXISTS business_listings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER NOT NULL,
        category VARCHAR(100) NOT NULL,
        subcategory VARCHAR(100),
        services TEXT, -- JSON array of services
        pricing_info TEXT,
        business_hours TEXT, -- JSON object with hours
        contact_person VARCHAR(200),
        contact_email VARCHAR(255),
        contact_phone VARCHAR(20),
        whatsapp_number VARCHAR(20),
        rating DECIMAL(2,1) DEFAULT 0.0,
        reviews_count INTEGER DEFAULT 0,
        views_count INTEGER DEFAULT 0,
        is_featured BOOLEAN DEFAULT FALSE,
        is_verified BOOLEAN DEFAULT FALSE,
        is_active BOOLEAN DEFAULT TRUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
      )
    `);

    // Business reviews table
    await db.run(`
      CREATE TABLE IF NOT EXISTS business_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        business_listing_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
        review_text TEXT,
        photos TEXT, -- JSON array of photo URLs
        is_verified BOOLEAN DEFAULT FALSE,
        helpful_count INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (business_listing_id) REFERENCES business_listings(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE(business_listing_id, user_id)
      )
    `);

    // CRM Contacts table
    await db.run(`
      CREATE TABLE IF NOT EXISTS crm_contacts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER NOT NULL,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100),
        email VARCHAR(255),
        phone VARCHAR(20),
        company_name VARCHAR(200),
        position VARCHAR(100),
        source ENUM('website', 'referral', 'social_media', 'cold_call', 'event', 'other') DEFAULT 'other',
        status ENUM('lead', 'prospect', 'customer', 'lost') DEFAULT 'lead',
        priority ENUM('low', 'medium', 'high') DEFAULT 'medium',
        tags TEXT, -- JSON array of tags
        notes TEXT,
        address TEXT,
        city VARCHAR(100),
        state VARCHAR(100),
        country VARCHAR(100),
        postal_code VARCHAR(20),
        assigned_to INTEGER,
        last_contact_date DATETIME,
        next_follow_up DATETIME,
        deal_value DECIMAL(10,2),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Employees table
    await db.run(`
      CREATE TABLE IF NOT EXISTS employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        employee_id VARCHAR(50),
        position VARCHAR(100),
        department VARCHAR(100),
        employment_type ENUM('full_time', 'part_time', 'contract', 'intern') DEFAULT 'full_time',
        hire_date DATE,
        salary DECIMAL(10,2),
        salary_currency VARCHAR(3) DEFAULT 'USD',
        manager_id INTEGER,
        permissions TEXT, -- JSON array of permissions
        is_active BOOLEAN DEFAULT TRUE,
        termination_date DATE,
        termination_reason TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (manager_id) REFERENCES employees(id) ON DELETE SET NULL,
        UNIQUE(company_id, user_id)
      )
    `);

    // Projects table
    await db.run(`
      CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER NOT NULL,
        name VARCHAR(200) NOT NULL,
        description TEXT,
        status ENUM('planning', 'in_progress', 'on_hold', 'completed', 'cancelled') DEFAULT 'planning',
        priority ENUM('low', 'medium', 'high', 'urgent') DEFAULT 'medium',
        start_date DATE,
        end_date DATE,
        budget DECIMAL(10,2),
        actual_cost DECIMAL(10,2),
        progress_percentage INTEGER DEFAULT 0,
        project_manager_id INTEGER,
        client_id INTEGER,
        tags TEXT, -- JSON array of tags
        attachments TEXT, -- JSON array of file URLs
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (project_manager_id) REFERENCES employees(id) ON DELETE SET NULL,
        FOREIGN KEY (client_id) REFERENCES crm_contacts(id) ON DELETE SET NULL
      )
    `);

    // Project tasks table
    await db.run(`
      CREATE TABLE IF NOT EXISTS project_tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        title VARCHAR(200) NOT NULL,
        description TEXT,
        status ENUM('todo', 'in_progress', 'review', 'completed') DEFAULT 'todo',
        priority ENUM('low', 'medium', 'high') DEFAULT 'medium',
        assigned_to INTEGER,
        due_date DATETIME,
        estimated_hours DECIMAL(5,2),
        actual_hours DECIMAL(5,2),
        parent_task_id INTEGER,
        order_index INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (assigned_to) REFERENCES employees(id) ON DELETE SET NULL,
        FOREIGN KEY (parent_task_id) REFERENCES project_tasks(id) ON DELETE CASCADE
      )
    `);

    // Invoices table
    await db.run(`
      CREATE TABLE IF NOT EXISTS invoices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER NOT NULL,
        contact_id INTEGER,
        invoice_number VARCHAR(50) UNIQUE NOT NULL,
        title VARCHAR(200),
        description TEXT,
        subtotal DECIMAL(10,2) NOT NULL,
        tax_rate DECIMAL(5,2) DEFAULT 0,
        tax_amount DECIMAL(10,2) DEFAULT 0,
        discount_amount DECIMAL(10,2) DEFAULT 0,
        total_amount DECIMAL(10,2) NOT NULL,
        currency VARCHAR(3) DEFAULT 'USD',
        status ENUM('draft', 'sent', 'paid', 'overdue', 'cancelled') DEFAULT 'draft',
        issue_date DATE NOT NULL,
        due_date DATE NOT NULL,
        paid_date DATE,
        payment_method VARCHAR(50),
        payment_reference VARCHAR(100),
        notes TEXT,
        terms_conditions TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (contact_id) REFERENCES crm_contacts(id) ON DELETE SET NULL
      )
    `);

    // Invoice items table
    await db.run(`
      CREATE TABLE IF NOT EXISTS invoice_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_id INTEGER NOT NULL,
        description VARCHAR(500) NOT NULL,
        quantity DECIMAL(10,2) DEFAULT 1,
        unit_price DECIMAL(10,2) NOT NULL,
        total_price DECIMAL(10,2) NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
      )
    `);

    // Inventory items table
    await db.run(`
      CREATE TABLE IF NOT EXISTS inventory_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER NOT NULL,
        name VARCHAR(200) NOT NULL,
        sku VARCHAR(100),
        description TEXT,
        category VARCHAR(100),
        unit_price DECIMAL(10,2),
        cost_price DECIMAL(10,2),
        quantity_in_stock INTEGER DEFAULT 0,
        minimum_stock_level INTEGER DEFAULT 0,
        unit_of_measure VARCHAR(50),
        supplier_info TEXT,
        is_active BOOLEAN DEFAULT TRUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
      )
    `);

    // Notifications table
    await db.run(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        type VARCHAR(50) NOT NULL,
        title VARCHAR(200) NOT NULL,
        message TEXT NOT NULL,
        data TEXT, -- JSON data for the notification
        is_read BOOLEAN DEFAULT FALSE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    // Website templates table
    await db.run(`
      CREATE TABLE IF NOT EXISTS website_templates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name VARCHAR(200) NOT NULL,
        description TEXT,
        category VARCHAR(100),
        preview_image VARCHAR(500),
        template_data TEXT, -- JSON structure of the template
        is_premium BOOLEAN DEFAULT FALSE,
        is_active BOOLEAN DEFAULT TRUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // User websites table
    await db.run(`
      CREATE TABLE IF NOT EXISTS user_websites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER NOT NULL,
        template_id INTEGER,
        domain VARCHAR(200),
        title VARCHAR(200),
        description TEXT,
        content_data TEXT, -- JSON structure of the website content
        is_published BOOLEAN DEFAULT FALSE,
        custom_css TEXT,
        seo_title VARCHAR(200),
        seo_description TEXT,
        seo_keywords TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
        FOREIGN KEY (template_id) REFERENCES website_templates(id) ON DELETE SET NULL
      )
    `);

    // Email campaigns table
    await db.run(`
      CREATE TABLE IF NOT EXISTS email_campaigns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id INTEGER NOT NULL,
        name VARCHAR(200) NOT NULL,
        subject VARCHAR(200) NOT NULL,
        content TEXT NOT NULL,
        sender_name VARCHAR(100),
        sender_email VARCHAR(255),
        status ENUM('draft', 'scheduled', 'sending', 'sent', 'paused') DEFAULT 'draft',
        scheduled_at DATETIME,
        sent_at DATETIME,
        recipients_count INTEGER DEFAULT 0,
        opened_count INTEGER DEFAULT 0,
        clicked_count INTEGER DEFAULT 0,
        bounced_count INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
      )
    `);

    console.log('All tables created successfully!');

    // Create indexes for better performance
    console.log('Creating indexes...');
    
    await db.run('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)');
    await db.run('CREATE INDEX IF NOT EXISTS idx_companies_owner ON companies(owner_id)');
    await db.run('CREATE INDEX IF NOT EXISTS idx_connections_users ON connections(requester_id, receiver_id)');
    await db.run('CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id)');
    await db.run('CREATE INDEX IF NOT EXISTS idx_posts_company ON posts(company_id)');
    await db.run('CREATE INDEX IF NOT EXISTS idx_business_listings_category ON business_listings(category)');
    await db.run('CREATE INDEX IF NOT EXISTS idx_crm_contacts_company ON crm_contacts(company_id)');
    await db.run('CREATE INDEX IF NOT EXISTS idx_employees_company ON employees(company_id)');
    await db.run('CREATE INDEX IF NOT EXISTS idx_projects_company ON projects(company_id)');
    await db.run('CREATE INDEX IF NOT EXISTS idx_invoices_company ON invoices(company_id)');
    await db.run('CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id)');

    console.log('Database setup completed successfully!');

  } catch (error) {
    console.error('Error setting up database:', error);
    process.exit(1);
  }
};

createTables();