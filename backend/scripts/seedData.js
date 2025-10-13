const { db } = require('../config/database');
const { hashPassword, generateSlug } = require('../utils/helpers');
const bcrypt = require('bcryptjs');

async function seedData() {
  console.log('Starting to seed data...');

  try {
    // Create sample users
    const password = await hashPassword('password123');
    
    const users = [
      { email: 'john.doe@example.com', password, first_name: 'John', last_name: 'Doe', role: 'business_owner', headline: 'Founder & CEO', location: 'San Francisco, CA', verified: 1 },
      { email: 'jane.smith@example.com', password, first_name: 'Jane', last_name: 'Smith', role: 'business_owner', headline: 'Marketing Director', location: 'New York, NY', verified: 1 },
      { email: 'mike.johnson@example.com', password, first_name: 'Mike', last_name: 'Johnson', role: 'individual', headline: 'Software Engineer', location: 'Austin, TX', verified: 1 },
      { email: 'sarah.williams@example.com', password, first_name: 'Sarah', last_name: 'Williams', role: 'individual', headline: 'UX Designer', location: 'Seattle, WA', verified: 1 },
      { email: 'david.brown@example.com', password, first_name: 'David', last_name: 'Brown', role: 'business_owner', headline: 'Restaurant Owner', location: 'Los Angeles, CA', verified: 1 }
    ];

    const userIds = [];
    for (const user of users) {
      const result = db.prepare(`
        INSERT INTO users (email, password, first_name, last_name, role, headline, location, verified, email_verified)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
      `).run(user.email, user.password, user.first_name, user.last_name, user.role, user.headline, user.location, user.verified);
      userIds.push(result.lastInsertRowid);
    }

    console.log('Users created:', userIds.length);

    // Create sample companies
    const companies = [
      { owner_id: userIds[0], name: 'TechStart Inc', industry: 'Technology', description: 'Innovative software solutions for modern businesses', city: 'San Francisco', state: 'CA', country: 'USA' },
      { owner_id: userIds[1], name: 'Creative Marketing Agency', industry: 'Marketing', description: 'Full-service digital marketing and branding', city: 'New York', state: 'NY', country: 'USA' },
      { owner_id: userIds[4], name: 'Bella Vista Restaurant', industry: 'Food & Beverage', description: 'Authentic Italian cuisine in the heart of LA', city: 'Los Angeles', state: 'CA', country: 'USA' },
      { owner_id: userIds[0], name: 'CloudScale Solutions', industry: 'Technology', description: 'Cloud infrastructure and DevOps consulting', city: 'Austin', state: 'TX', country: 'USA' }
    ];

    const companyIds = [];
    for (const company of companies) {
      const slug = generateSlug(company.name);
      const result = db.prepare(`
        INSERT INTO companies (owner_id, name, slug, industry, description, city, state, country, verified, rating)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      `).run(company.owner_id, company.name, slug, company.industry, company.description, company.city, company.state, company.country, (Math.random() * 2 + 3).toFixed(1));
      companyIds.push(result.lastInsertRowid);
    }

    console.log('Companies created:', companyIds.length);

    // Create business listings
    const listings = [
      {
        company_id: companyIds[0],
        category: 'Technology',
        subcategory: 'Software Development',
        services: JSON.stringify(['Web Development', 'Mobile Apps', 'Cloud Solutions', 'Consulting']),
        price_range: '$$$',
        business_hours: JSON.stringify({ monday: '9:00 AM - 6:00 PM', tuesday: '9:00 AM - 6:00 PM', wednesday: '9:00 AM - 6:00 PM', thursday: '9:00 AM - 6:00 PM', friday: '9:00 AM - 6:00 PM' })
      },
      {
        company_id: companyIds[1],
        category: 'Marketing',
        subcategory: 'Digital Marketing',
        services: JSON.stringify(['SEO', 'Social Media Marketing', 'Content Creation', 'Brand Strategy']),
        price_range: '$$',
        business_hours: JSON.stringify({ monday: '8:00 AM - 7:00 PM', tuesday: '8:00 AM - 7:00 PM', wednesday: '8:00 AM - 7:00 PM', thursday: '8:00 AM - 7:00 PM', friday: '8:00 AM - 7:00 PM' })
      },
      {
        company_id: companyIds[2],
        category: 'Restaurant',
        subcategory: 'Italian Cuisine',
        services: JSON.stringify(['Dine-in', 'Takeout', 'Catering', 'Private Events']),
        price_range: '$$',
        business_hours: JSON.stringify({ monday: '11:00 AM - 10:00 PM', tuesday: '11:00 AM - 10:00 PM', wednesday: '11:00 AM - 10:00 PM', thursday: '11:00 AM - 10:00 PM', friday: '11:00 AM - 11:00 PM', saturday: '11:00 AM - 11:00 PM', sunday: '11:00 AM - 9:00 PM' })
      }
    ];

    for (const listing of listings) {
      db.prepare(`
        INSERT INTO business_listings (company_id, category, subcategory, services, price_range, business_hours, featured)
        VALUES (?, ?, ?, ?, ?, ?, 1)
      `).run(listing.company_id, listing.category, listing.subcategory, listing.services, listing.price_range, listing.business_hours);
    }

    console.log('Business listings created');

    // Create connections
    const connections = [
      { requester_id: userIds[0], receiver_id: userIds[1], status: 'accepted' },
      { requester_id: userIds[0], receiver_id: userIds[2], status: 'accepted' },
      { requester_id: userIds[1], receiver_id: userIds[3], status: 'accepted' },
      { requester_id: userIds[2], receiver_id: userIds[3], status: 'pending' }
    ];

    for (const conn of connections) {
      db.prepare('INSERT INTO connections (requester_id, receiver_id, status) VALUES (?, ?, ?)')
        .run(conn.requester_id, conn.receiver_id, conn.status);
    }

    console.log('Connections created');

    // Create posts
    const posts = [
      { user_id: userIds[0], company_id: companyIds[0], content: 'Excited to announce our latest product launch! 🚀 Check out our new cloud platform that helps businesses scale effortlessly.', likes_count: 24, comments_count: 5 },
      { user_id: userIds[1], content: 'Just finished an amazing workshop on digital marketing strategies. The future of marketing is here! #Marketing #Digital', likes_count: 18, comments_count: 3 },
      { user_id: userIds[2], content: 'Looking for opportunities in software development. Open to remote positions. Feel free to connect!', likes_count: 12, comments_count: 2 },
      { user_id: userIds[4], company_id: companyIds[2], content: 'Happy to serve you this weekend! Come try our new menu items. 🍝', likes_count: 31, comments_count: 7 }
    ];

    for (const post of posts) {
      db.prepare('INSERT INTO posts (user_id, company_id, content, likes_count, comments_count) VALUES (?, ?, ?, ?, ?)')
        .run(post.user_id, post.company_id || null, post.content, post.likes_count, post.comments_count);
    }

    console.log('Posts created');

    // Create CRM contacts
    const contacts = [
      { company_id: companyIds[0], name: 'Acme Corporation', email: 'contact@acme.com', phone: '555-0100', status: 'qualified', value: 50000 },
      { company_id: companyIds[0], name: 'Global Tech Ltd', email: 'info@globaltech.com', phone: '555-0200', status: 'proposal', value: 75000 },
      { company_id: companyIds[1], name: 'StartUp Ventures', email: 'hello@startup.com', phone: '555-0300', status: 'lead', value: 25000 },
      { company_id: companyIds[1], name: 'Enterprise Solutions', email: 'contact@enterprise.com', phone: '555-0400', status: 'negotiation', value: 100000 }
    ];

    for (const contact of contacts) {
      db.prepare(`
        INSERT INTO crm_contacts (company_id, name, email, phone, status, value, assigned_to)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(contact.company_id, contact.name, contact.email, contact.phone, contact.status, contact.value, userIds[0]);
    }

    console.log('CRM contacts created');

    // Create projects
    const projects = [
      { company_id: companyIds[0], name: 'Website Redesign', description: 'Complete overhaul of company website', status: 'in_progress', priority: 'high', progress: 60, budget: 15000 },
      { company_id: companyIds[0], name: 'Mobile App Development', description: 'iOS and Android app for customers', status: 'planning', priority: 'medium', progress: 20, budget: 50000 },
      { company_id: companyIds[1], name: 'Brand Refresh Campaign', description: 'Update brand identity and marketing materials', status: 'in_progress', priority: 'high', progress: 75, budget: 30000 }
    ];

    const projectIds = [];
    for (const project of projects) {
      const result = db.prepare(`
        INSERT INTO projects (company_id, name, description, status, priority, progress, budget, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(project.company_id, project.name, project.description, project.status, project.priority, project.progress, project.budget, userIds[0]);
      projectIds.push(result.lastInsertRowid);
    }

    console.log('Projects created');

    // Create tasks
    const tasks = [
      { project_id: projectIds[0], title: 'Design mockups', status: 'done', priority: 'high', assigned_to: userIds[3] },
      { project_id: projectIds[0], title: 'Develop homepage', status: 'in_progress', priority: 'high', assigned_to: userIds[2] },
      { project_id: projectIds[0], title: 'Write content', status: 'todo', priority: 'medium', assigned_to: userIds[1] },
      { project_id: projectIds[1], title: 'Requirements gathering', status: 'in_progress', priority: 'high', assigned_to: userIds[0] }
    ];

    for (const task of tasks) {
      db.prepare(`
        INSERT INTO tasks (project_id, title, status, priority, assigned_to)
        VALUES (?, ?, ?, ?, ?)
      `).run(task.project_id, task.title, task.status, task.priority, task.assigned_to);
    }

    console.log('Tasks created');

    // Create invoices
    const invoices = [
      { company_id: companyIds[0], invoice_number: 'INV-001', amount: 5000, tax: 500, total: 5500, status: 'paid' },
      { company_id: companyIds[0], invoice_number: 'INV-002', amount: 7500, tax: 750, total: 8250, status: 'sent' },
      { company_id: companyIds[1], invoice_number: 'INV-003', amount: 3000, tax: 300, total: 3300, status: 'paid' }
    ];

    for (const invoice of invoices) {
      db.prepare(`
        INSERT INTO invoices (company_id, invoice_number, amount, tax, total, status, issue_date)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(invoice.company_id, invoice.invoice_number, invoice.amount, invoice.tax, invoice.total, invoice.status, Math.floor(Date.now() / 1000));
    }

    console.log('Invoices created');

    // Create employees
    const employees = [
      { company_id: companyIds[0], name: 'Alice Cooper', email: 'alice@techstart.com', position: 'Senior Developer', department: 'Engineering', employment_type: 'full-time', salary: 120000 },
      { company_id: companyIds[0], name: 'Bob Martin', email: 'bob@techstart.com', position: 'Product Manager', department: 'Product', employment_type: 'full-time', salary: 110000 },
      { company_id: companyIds[1], name: 'Carol White', email: 'carol@creative.com', position: 'Content Writer', department: 'Marketing', employment_type: 'full-time', salary: 65000 }
    ];

    for (const employee of employees) {
      db.prepare(`
        INSERT INTO employees (company_id, name, email, position, department, employment_type, salary, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'active')
      `).run(employee.company_id, employee.name, employee.email, employee.position, employee.department, employee.employment_type, employee.salary);
    }

    console.log('Employees created');

    // Create reviews
    const reviews = [
      { company_id: companyIds[0], user_id: userIds[1], rating: 5, title: 'Excellent service!', content: 'TechStart delivered beyond our expectations. Highly recommended!' },
      { company_id: companyIds[2], user_id: userIds[2], rating: 5, title: 'Best Italian in LA', content: 'Amazing food and great atmosphere. Will definitely come back!' },
      { company_id: companyIds[1], user_id: userIds[3], rating: 4, title: 'Great marketing team', content: 'Professional and creative. Helped us grow our brand significantly.' }
    ];

    for (const review of reviews) {
      db.prepare(`
        INSERT INTO reviews (company_id, user_id, rating, title, content)
        VALUES (?, ?, ?, ?, ?)
      `).run(review.company_id, review.user_id, review.rating, review.title, review.content);
    }

    // Update company ratings
    for (const companyId of companyIds) {
      const avgRating = db.prepare('SELECT AVG(rating) as avg, COUNT(*) as count FROM reviews WHERE company_id = ?').get(companyId);
      if (avgRating.count > 0) {
        db.prepare('UPDATE companies SET rating = ?, reviews_count = ? WHERE id = ?')
          .run(avgRating.avg, avgRating.count, companyId);
      }
    }

    console.log('Reviews created');

    // Create notifications
    const notifications = [
      { user_id: userIds[0], type: 'connection', title: 'New connection request', message: 'Jane Smith wants to connect with you' },
      { user_id: userIds[1], type: 'post', title: 'New post from connection', message: 'John Doe shared a new post' },
      { user_id: userIds[0], type: 'review', title: 'New review', message: 'Your company received a 5-star review' }
    ];

    for (const notif of notifications) {
      db.prepare(`
        INSERT INTO notifications (user_id, type, title, message, read)
        VALUES (?, ?, ?, ?, 0)
      `).run(notif.user_id, notif.type, notif.title, notif.message);
    }

    console.log('Notifications created');

    console.log('✅ Data seeding completed successfully!');
    console.log('\nTest credentials:');
    console.log('Email: john.doe@example.com');
    console.log('Password: password123');
    console.log('\nYou can also use any other seeded email with the same password.');

  } catch (error) {
    console.error('Error seeding data:', error);
    process.exit(1);
  }
}

seedData();
