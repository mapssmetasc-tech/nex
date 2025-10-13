const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

// Initialize database
const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

// Read and execute schema
const schemaPath = path.join(__dirname, 'schema.sql');
const schema = fs.readFileSync(schemaPath, 'utf8');

db.exec(schema, (err) => {
  if (err) {
    console.error('Error creating database schema:', err);
  } else {
    console.log('Database schema created successfully');
  }
});

// Sample data insertion
const insertSampleData = () => {
  const bcrypt = require('bcryptjs');
  
  // Sample users
  const users = [
    {
      email: 'admin@socialbiz.com',
      password: bcrypt.hashSync('admin123', 10),
      role: 'super_admin',
      profile_data: JSON.stringify({
        firstName: 'Admin',
        lastName: 'User',
        title: 'Platform Administrator',
        bio: 'Platform administrator for Social Business Network',
        skills: ['Management', 'Technology', 'Leadership'],
        experience: [
          {
            company: 'Social Business Network',
            position: 'Platform Administrator',
            startDate: '2023-01-01',
            endDate: null,
            description: 'Managing the entire platform'
          }
        ],
        location: 'San Francisco, CA',
        website: 'https://socialbiz.com',
        phone: '+1-555-0123'
      }),
      email_verified: true
    },
    {
      email: 'john.doe@example.com',
      password: bcrypt.hashSync('password123', 10),
      role: 'business_owner',
      profile_data: JSON.stringify({
        firstName: 'John',
        lastName: 'Doe',
        title: 'CEO & Founder',
        bio: 'Entrepreneur and business leader with 10+ years of experience',
        skills: ['Leadership', 'Strategy', 'Marketing', 'Sales'],
        experience: [
          {
            company: 'TechCorp Solutions',
            position: 'CEO & Founder',
            startDate: '2020-01-01',
            endDate: null,
            description: 'Founded and leading a technology consulting company'
          },
          {
            company: 'Global Enterprises',
            position: 'Senior Manager',
            startDate: '2015-01-01',
            endDate: '2019-12-31',
            description: 'Managed cross-functional teams and strategic initiatives'
          }
        ],
        location: 'New York, NY',
        website: 'https://techcorp.com',
        phone: '+1-555-0124'
      }),
      email_verified: true
    },
    {
      email: 'jane.smith@example.com',
      password: bcrypt.hashSync('password123', 10),
      role: 'individual',
      profile_data: JSON.stringify({
        firstName: 'Jane',
        lastName: 'Smith',
        title: 'Marketing Specialist',
        bio: 'Creative marketing professional with expertise in digital marketing and brand management',
        skills: ['Digital Marketing', 'Brand Management', 'Content Creation', 'Analytics'],
        experience: [
          {
            company: 'Creative Agency Inc',
            position: 'Marketing Specialist',
            startDate: '2021-03-01',
            endDate: null,
            description: 'Developing and executing marketing campaigns for various clients'
          }
        ],
        location: 'Los Angeles, CA',
        website: 'https://janesmith.com',
        phone: '+1-555-0125'
      }),
      email_verified: true
    },
    {
      email: 'mike.johnson@example.com',
      password: bcrypt.hashSync('password123', 10),
      role: 'business_owner',
      profile_data: JSON.stringify({
        firstName: 'Mike',
        lastName: 'Johnson',
        title: 'Restaurant Owner',
        bio: 'Passionate restaurateur with 15+ years in the food industry',
        skills: ['Restaurant Management', 'Culinary Arts', 'Customer Service', 'Business Development'],
        experience: [
          {
            company: 'Bella Vista Restaurant',
            position: 'Owner & Head Chef',
            startDate: '2018-06-01',
            endDate: null,
            description: 'Own and operate a fine dining restaurant'
          }
        ],
        location: 'Chicago, IL',
        website: 'https://bellavista.com',
        phone: '+1-555-0126'
      }),
      email_verified: true
    }
  ];

  // Insert users
  users.forEach(user => {
    db.run(
      `INSERT INTO users (email, password, role, profile_data, email_verified) 
       VALUES (?, ?, ?, ?, ?)`,
      [user.email, user.password, user.role, user.profile_data, user.email_verified],
      function(err) {
        if (err) console.error('Error inserting user:', err);
      }
    );
  });

  // Sample companies
  const companies = [
    {
      owner_id: 2,
      name: 'TechCorp Solutions',
      description: 'Leading technology consulting company specializing in digital transformation and cloud solutions.',
      industry: 'Technology',
      location: 'New York, NY',
      website: 'https://techcorp.com',
      phone: '+1-555-0124',
      email: 'info@techcorp.com',
      verified: true,
      logo_url: '/images/logos/techcorp-logo.png',
      cover_image_url: '/images/covers/techcorp-cover.jpg'
    },
    {
      owner_id: 4,
      name: 'Bella Vista Restaurant',
      description: 'Fine dining restaurant offering authentic Italian cuisine with a modern twist.',
      industry: 'Food & Beverage',
      location: 'Chicago, IL',
      website: 'https://bellavista.com',
      phone: '+1-555-0126',
      email: 'info@bellavista.com',
      verified: true,
      logo_url: '/images/logos/bellavista-logo.png',
      cover_image_url: '/images/covers/bellavista-cover.jpg'
    },
    {
      owner_id: 2,
      name: 'Digital Marketing Pro',
      description: 'Full-service digital marketing agency helping businesses grow their online presence.',
      industry: 'Marketing',
      location: 'San Francisco, CA',
      website: 'https://digitalmarketingpro.com',
      phone: '+1-555-0127',
      email: 'hello@digitalmarketingpro.com',
      verified: true,
      logo_url: '/images/logos/dmp-logo.png',
      cover_image_url: '/images/covers/dmp-cover.jpg'
    }
  ];

  // Insert companies
  companies.forEach(company => {
    db.run(
      `INSERT INTO companies (owner_id, name, description, industry, location, website, phone, email, verified, logo_url, cover_image_url) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [company.owner_id, company.name, company.description, company.industry, company.location, 
       company.website, company.phone, company.email, company.verified, company.logo_url, company.cover_image_url],
      function(err) {
        if (err) console.error('Error inserting company:', err);
      }
    );
  });

  // Sample business listings
  const businessListings = [
    {
      company_id: 1,
      category: 'Technology',
      subcategory: 'Software Development',
      services: JSON.stringify(['Web Development', 'Mobile App Development', 'Cloud Migration', 'Digital Transformation']),
      contact_info: JSON.stringify({
        phone: '+1-555-0124',
        email: 'info@techcorp.com',
        website: 'https://techcorp.com'
      }),
      address: '123 Tech Street, New York, NY 10001',
      latitude: 40.7128,
      longitude: -74.0060,
      rating: 4.8,
      reviews_count: 24,
      price_range: '$$$',
      business_hours: JSON.stringify({
        monday: '9:00 AM - 6:00 PM',
        tuesday: '9:00 AM - 6:00 PM',
        wednesday: '9:00 AM - 6:00 PM',
        thursday: '9:00 AM - 6:00 PM',
        friday: '9:00 AM - 6:00 PM',
        saturday: '10:00 AM - 4:00 PM',
        sunday: 'Closed'
      }),
      verified: true,
      featured: true
    },
    {
      company_id: 2,
      category: 'Food & Beverage',
      subcategory: 'Restaurant',
      services: JSON.stringify(['Fine Dining', 'Private Events', 'Catering', 'Wine Tasting']),
      contact_info: JSON.stringify({
        phone: '+1-555-0126',
        email: 'info@bellavista.com',
        website: 'https://bellavista.com'
      }),
      address: '456 Restaurant Row, Chicago, IL 60601',
      latitude: 41.8781,
      longitude: -87.6298,
      rating: 4.6,
      reviews_count: 18,
      price_range: '$$$$',
      business_hours: JSON.stringify({
        monday: '5:00 PM - 10:00 PM',
        tuesday: '5:00 PM - 10:00 PM',
        wednesday: '5:00 PM - 10:00 PM',
        thursday: '5:00 PM - 10:00 PM',
        friday: '5:00 PM - 11:00 PM',
        saturday: '5:00 PM - 11:00 PM',
        sunday: '5:00 PM - 9:00 PM'
      }),
      verified: true,
      featured: true
    },
    {
      company_id: 3,
      category: 'Marketing',
      subcategory: 'Digital Marketing',
      services: JSON.stringify(['SEO', 'Social Media Marketing', 'PPC Advertising', 'Content Marketing']),
      contact_info: JSON.stringify({
        phone: '+1-555-0127',
        email: 'hello@digitalmarketingpro.com',
        website: 'https://digitalmarketingpro.com'
      }),
      address: '789 Marketing Ave, San Francisco, CA 94102',
      latitude: 37.7749,
      longitude: -122.4194,
      rating: 4.7,
      reviews_count: 31,
      price_range: '$$',
      business_hours: JSON.stringify({
        monday: '9:00 AM - 5:00 PM',
        tuesday: '9:00 AM - 5:00 PM',
        wednesday: '9:00 AM - 5:00 PM',
        thursday: '9:00 AM - 5:00 PM',
        friday: '9:00 AM - 5:00 PM',
        saturday: '10:00 AM - 2:00 PM',
        sunday: 'Closed'
      }),
      verified: true,
      featured: false
    }
  ];

  // Insert business listings
  businessListings.forEach(listing => {
    db.run(
      `INSERT INTO business_listings (company_id, category, subcategory, services, contact_info, address, latitude, longitude, rating, reviews_count, price_range, business_hours, verified, featured) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [listing.company_id, listing.category, listing.subcategory, listing.services, listing.contact_info,
       listing.address, listing.latitude, listing.longitude, listing.rating, listing.reviews_count,
       listing.price_range, listing.business_hours, listing.verified, listing.featured],
      function(err) {
        if (err) console.error('Error inserting business listing:', err);
      }
    );
  });

  // Sample posts
  const posts = [
    {
      user_id: 2,
      company_id: 1,
      content: 'Excited to announce that TechCorp Solutions has been recognized as one of the top 100 technology companies by TechCrunch! This achievement reflects our team\'s dedication to innovation and excellence.',
      media_url: '/images/posts/techcorp-award.jpg',
      media_type: 'image',
      likes_count: 15,
      comments_count: 8,
      shares_count: 3,
      visibility: 'public'
    },
    {
      user_id: 4,
      company_id: 2,
      content: 'Join us this weekend for our special wine tasting event featuring rare Italian wines! Reserve your table now for an unforgettable culinary experience. 🍷🍝',
      media_url: '/images/posts/wine-tasting.jpg',
      media_type: 'image',
      likes_count: 22,
      comments_count: 12,
      shares_count: 7,
      visibility: 'public'
    },
    {
      user_id: 3,
      content: 'Just completed an amazing digital marketing campaign that increased our client\'s website traffic by 300%! The power of strategic content marketing never ceases to amaze me. #DigitalMarketing #Success',
      likes_count: 8,
      comments_count: 4,
      shares_count: 2,
      visibility: 'public'
    }
  ];

  // Insert posts
  posts.forEach(post => {
    db.run(
      `INSERT INTO posts (user_id, company_id, content, media_url, media_type, likes_count, comments_count, shares_count, visibility) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [post.user_id, post.company_id, post.content, post.media_url, post.media_type,
       post.likes_count, post.comments_count, post.shares_count, post.visibility],
      function(err) {
        if (err) console.error('Error inserting post:', err);
      }
    );
  });

  // Sample connections
  const connections = [
    { requester_id: 2, receiver_id: 3, status: 'accepted' },
    { requester_id: 2, receiver_id: 4, status: 'accepted' },
    { requester_id: 3, receiver_id: 4, status: 'pending' }
  ];

  // Insert connections
  connections.forEach(connection => {
    db.run(
      `INSERT INTO connections (requester_id, receiver_id, status) VALUES (?, ?, ?)`,
      [connection.requester_id, connection.receiver_id, connection.status],
      function(err) {
        if (err) console.error('Error inserting connection:', err);
      }
    );
  });

  // Sample CRM contacts
  const crmContacts = [
    {
      company_id: 1,
      name: 'Sarah Wilson',
      email: 'sarah.wilson@bigcorp.com',
      phone: '+1-555-0201',
      company_name: 'BigCorp Industries',
      position: 'CTO',
      status: 'prospect',
      source: 'website',
      notes: 'Interested in cloud migration services. Budget: $50k-100k',
      tags: JSON.stringify(['enterprise', 'cloud', 'high-value']),
      last_contact_date: '2024-01-15'
    },
    {
      company_id: 1,
      name: 'David Chen',
      email: 'david.chen@startup.io',
      phone: '+1-555-0202',
      company_name: 'StartupIO',
      position: 'Founder',
      status: 'lead',
      source: 'referral',
      notes: 'Referred by John Doe. Looking for mobile app development.',
      tags: JSON.stringify(['startup', 'mobile', 'referral']),
      last_contact_date: '2024-01-10'
    },
    {
      company_id: 2,
      name: 'Maria Rodriguez',
      email: 'maria@events.com',
      phone: '+1-555-0203',
      company_name: 'Events Plus',
      position: 'Event Coordinator',
      status: 'customer',
      source: 'website',
      notes: 'Regular customer for corporate events. Very satisfied.',
      tags: JSON.stringify(['corporate', 'regular', 'satisfied']),
      last_contact_date: '2024-01-20'
    }
  ];

  // Insert CRM contacts
  crmContacts.forEach(contact => {
    db.run(
      `INSERT INTO crm_contacts (company_id, name, email, phone, company_name, position, status, source, notes, tags, last_contact_date) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [contact.company_id, contact.name, contact.email, contact.phone, contact.company_name,
       contact.position, contact.status, contact.source, contact.notes, contact.tags, contact.last_contact_date],
      function(err) {
        if (err) console.error('Error inserting CRM contact:', err);
      }
    );
  });

  // Sample projects
  const projects = [
    {
      company_id: 1,
      name: 'E-commerce Platform Development',
      description: 'Building a comprehensive e-commerce platform for a retail client',
      status: 'active',
      priority: 'high',
      start_date: '2024-01-01',
      end_date: '2024-06-30',
      budget: 150000.00,
      progress: 65
    },
    {
      company_id: 1,
      name: 'Cloud Migration Project',
      description: 'Migrating client infrastructure to AWS cloud platform',
      status: 'planning',
      priority: 'medium',
      start_date: '2024-02-01',
      end_date: '2024-08-31',
      budget: 75000.00,
      progress: 15
    },
    {
      company_id: 2,
      name: 'Restaurant Renovation',
      description: 'Complete renovation of dining area and kitchen',
      status: 'active',
      priority: 'high',
      start_date: '2024-01-15',
      end_date: '2024-03-15',
      budget: 50000.00,
      progress: 40
    }
  ];

  // Insert projects
  projects.forEach(project => {
    db.run(
      `INSERT INTO projects (company_id, name, description, status, priority, start_date, end_date, budget, progress) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [project.company_id, project.name, project.description, project.status, project.priority,
       project.start_date, project.end_date, project.budget, project.progress],
      function(err) {
        if (err) console.error('Error inserting project:', err);
      }
    );
  });

  // Sample employees
  const employees = [
    {
      company_id: 1,
      user_id: null,
      name: 'Alice Johnson',
      email: 'alice.johnson@techcorp.com',
      phone: '+1-555-0130',
      position: 'Senior Developer',
      department: 'Engineering',
      hire_date: '2022-03-15',
      salary: 95000.00,
      status: 'active',
      permissions: JSON.stringify(['read_projects', 'update_tasks', 'view_contacts'])
    },
    {
      company_id: 1,
      user_id: null,
      name: 'Bob Smith',
      email: 'bob.smith@techcorp.com',
      phone: '+1-555-0131',
      position: 'Project Manager',
      department: 'Project Management',
      hire_date: '2021-09-01',
      salary: 85000.00,
      status: 'active',
      permissions: JSON.stringify(['manage_projects', 'manage_tasks', 'view_contacts', 'create_invoices'])
    },
    {
      company_id: 2,
      user_id: null,
      name: 'Elena Martinez',
      email: 'elena.martinez@bellavista.com',
      phone: '+1-555-0132',
      position: 'Head Chef',
      department: 'Kitchen',
      hire_date: '2019-05-01',
      salary: 70000.00,
      status: 'active',
      permissions: JSON.stringify(['manage_menu', 'view_inventory', 'manage_schedule'])
    }
  ];

  // Insert employees
  employees.forEach(employee => {
    db.run(
      `INSERT INTO employees (company_id, user_id, name, email, phone, position, department, hire_date, salary, status, permissions) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [employee.company_id, employee.user_id, employee.name, employee.email, employee.phone,
       employee.position, employee.department, employee.hire_date, employee.salary, employee.status, employee.permissions],
      function(err) {
        if (err) console.error('Error inserting employee:', err);
      }
    );
  });

  // Sample invoices
  const invoices = [
    {
      company_id: 1,
      contact_id: 1,
      invoice_number: 'INV-2024-001',
      amount: 25000.00,
      tax_amount: 2500.00,
      total_amount: 27500.00,
      status: 'sent',
      due_date: '2024-02-15',
      notes: 'Q1 2024 consulting services'
    },
    {
      company_id: 1,
      contact_id: 2,
      invoice_number: 'INV-2024-002',
      amount: 15000.00,
      tax_amount: 1500.00,
      total_amount: 16500.00,
      status: 'paid',
      due_date: '2024-01-30',
      paid_date: '2024-01-28',
      notes: 'Mobile app development - Phase 1'
    },
    {
      company_id: 2,
      contact_id: 3,
      invoice_number: 'INV-2024-003',
      amount: 5000.00,
      tax_amount: 500.00,
      total_amount: 5500.00,
      status: 'draft',
      due_date: '2024-02-28',
      notes: 'Corporate event catering - March 2024'
    }
  ];

  // Insert invoices
  invoices.forEach(invoice => {
    db.run(
      `INSERT INTO invoices (company_id, contact_id, invoice_number, amount, tax_amount, total_amount, status, due_date, paid_date, notes) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [invoice.company_id, invoice.contact_id, invoice.invoice_number, invoice.amount, invoice.tax_amount,
       invoice.total_amount, invoice.status, invoice.due_date, invoice.paid_date, invoice.notes],
      function(err) {
        if (err) console.error('Error inserting invoice:', err);
      }
    );
  });

  console.log('Sample data inserted successfully');
};

// Wait a bit for schema to be created, then insert sample data
setTimeout(insertSampleData, 1000);

module.exports = db;