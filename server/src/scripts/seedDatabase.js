require('dotenv').config();
const db = require('../config/database');
const { hashPassword } = require('../utils/auth');

const seedDatabase = async () => {
  try {
    console.log('Seeding database with sample data...');

    // Create sample users
    const users = [
      {
        email: 'admin@businessnet.com',
        password: await hashPassword('admin123'),
        role: 'super_admin',
        firstName: 'Admin',
        lastName: 'User',
        headline: 'Platform Administrator',
        bio: 'Managing the BusinessNet platform',
        location: 'San Francisco, CA',
        isVerified: true,
        emailVerified: true,
        skills: JSON.stringify(['Administration', 'Management', 'Leadership']),
      },
      {
        email: 'john.doe@example.com',
        password: await hashPassword('password123'),
        role: 'business_owner',
        firstName: 'John',
        lastName: 'Doe',
        headline: 'CEO & Founder at TechStart Inc.',
        bio: 'Passionate entrepreneur building the next generation of software solutions.',
        location: 'New York, NY',
        website: 'https://techstart.com',
        phone: '+1-555-0101',
        isVerified: true,
        emailVerified: true,
        skills: JSON.stringify(['Leadership', 'Strategy', 'Product Management', 'Fundraising']),
        experience: JSON.stringify([
          {
            title: 'CEO & Founder',
            company: 'TechStart Inc.',
            location: 'New York, NY',
            startDate: '2020-01-01',
            current: true,
            description: 'Leading a team of 50+ engineers and designers to build innovative software products.'
          },
          {
            title: 'Senior Product Manager',
            company: 'BigTech Corp',
            location: 'San Francisco, CA',
            startDate: '2018-01-01',
            endDate: '2019-12-31',
            current: false,
            description: 'Managed product roadmap for enterprise software solutions.'
          }
        ]),
        education: JSON.stringify([
          {
            school: 'Stanford University',
            degree: 'MBA',
            field: 'Business Administration',
            startDate: '2016-09-01',
            endDate: '2018-06-01',
            current: false,
            description: 'Focused on entrepreneurship and technology management.'
          }
        ])
      },
      {
        email: 'sarah.johnson@example.com',
        password: await hashPassword('password123'),
        role: 'business_owner',
        firstName: 'Sarah',
        lastName: 'Johnson',
        headline: 'Marketing Director & Business Consultant',
        bio: 'Helping businesses grow through strategic marketing and digital transformation.',
        location: 'Los Angeles, CA',
        website: 'https://sarahconsulting.com',
        phone: '+1-555-0102',
        isVerified: true,
        emailVerified: true,
        skills: JSON.stringify(['Digital Marketing', 'Strategy', 'Consulting', 'Brand Management']),
      },
      {
        email: 'mike.chen@example.com',
        password: await hashPassword('password123'),
        role: 'individual',
        firstName: 'Mike',
        lastName: 'Chen',
        headline: 'Full Stack Developer & Freelancer',
        bio: 'Building modern web applications with React, Node.js, and cloud technologies.',
        location: 'Seattle, WA',
        website: 'https://mikechen.dev',
        phone: '+1-555-0103',
        isVerified: false,
        emailVerified: true,
        skills: JSON.stringify(['React', 'Node.js', 'TypeScript', 'AWS', 'MongoDB']),
      },
      {
        email: 'emily.rodriguez@example.com',
        password: await hashPassword('password123'),
        role: 'business_owner',
        firstName: 'Emily',
        lastName: 'Rodriguez',
        headline: 'Restaurant Owner & Chef',
        bio: 'Passionate about creating amazing dining experiences with fresh, local ingredients.',
        location: 'Austin, TX',
        phone: '+1-555-0104',
        isVerified: true,
        emailVerified: true,
        skills: JSON.stringify(['Culinary Arts', 'Business Management', 'Customer Service']),
      }
    ];

    const userIds = [];
    for (const user of users) {
      const result = await db.run(`
        INSERT INTO users (
          email, password, role, first_name, last_name, headline, bio, location,
          website, phone, is_verified, email_verified, skills, experience, education
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        user.email, user.password, user.role, user.firstName, user.lastName,
        user.headline, user.bio, user.location, user.website, user.phone,
        user.isVerified, user.emailVerified, user.skills, user.experience, user.education
      ]);
      userIds.push(result.id);
    }

    console.log('Created sample users');

    // Create sample companies
    const companies = [
      {
        ownerId: userIds[1], // John Doe
        name: 'TechStart Inc.',
        slug: 'techstart-inc',
        description: 'Innovative software solutions for modern businesses. We build scalable web and mobile applications.',
        industry: 'Technology',
        companySize: '51-200',
        foundedYear: 2020,
        website: 'https://techstart.com',
        email: 'contact@techstart.com',
        phone: '+1-555-0201',
        address: '123 Tech Street',
        city: 'New York',
        state: 'NY',
        country: 'United States',
        postalCode: '10001',
        isVerified: true,
      },
      {
        ownerId: userIds[2], // Sarah Johnson
        name: 'Johnson Marketing Solutions',
        slug: 'johnson-marketing-solutions',
        description: 'Full-service digital marketing agency helping businesses grow their online presence.',
        industry: 'Marketing',
        companySize: '11-50',
        foundedYear: 2019,
        website: 'https://johnsonmarketing.com',
        email: 'hello@johnsonmarketing.com',
        phone: '+1-555-0202',
        address: '456 Marketing Ave',
        city: 'Los Angeles',
        state: 'CA',
        country: 'United States',
        postalCode: '90210',
        isVerified: true,
      },
      {
        ownerId: userIds[4], // Emily Rodriguez
        name: 'Bella Vista Restaurant',
        slug: 'bella-vista-restaurant',
        description: 'Fine dining restaurant featuring contemporary American cuisine with a focus on local ingredients.',
        industry: 'Food & Beverage',
        companySize: '11-50',
        foundedYear: 2018,
        website: 'https://bellavista.com',
        email: 'info@bellavista.com',
        phone: '+1-555-0203',
        address: '789 Culinary Lane',
        city: 'Austin',
        state: 'TX',
        country: 'United States',
        postalCode: '73301',
        isVerified: true,
      }
    ];

    const companyIds = [];
    for (const company of companies) {
      const result = await db.run(`
        INSERT INTO companies (
          owner_id, name, slug, description, industry, company_size, founded_year,
          website, email, phone, address, city, state, country, postal_code, is_verified
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        company.ownerId, company.name, company.slug, company.description, company.industry,
        company.companySize, company.foundedYear, company.website, company.email, company.phone,
        company.address, company.city, company.state, company.country, company.postalCode, company.isVerified
      ]);
      companyIds.push(result.id);
    }

    console.log('Created sample companies');

    // Create sample connections
    const connections = [
      { requesterId: userIds[1], receiverId: userIds[2], status: 'accepted' },
      { requesterId: userIds[1], receiverId: userIds[3], status: 'accepted' },
      { requesterId: userIds[2], receiverId: userIds[3], status: 'accepted' },
      { requesterId: userIds[2], receiverId: userIds[4], status: 'accepted' },
      { requesterId: userIds[3], receiverId: userIds[4], status: 'pending' },
    ];

    for (const connection of connections) {
      await db.run(`
        INSERT INTO connections (requester_id, receiver_id, status)
        VALUES (?, ?, ?)
      `, [connection.requesterId, connection.receiverId, connection.status]);
    }

    console.log('Created sample connections');

    // Create sample posts
    const posts = [
      {
        userId: userIds[1],
        companyId: companyIds[0],
        content: 'Excited to announce that TechStart Inc. has reached 50 employees! 🎉 Looking forward to continuing our mission of building innovative software solutions.',
        postType: 'text',
        visibility: 'public',
        likesCount: 15,
        commentsCount: 3,
      },
      {
        userId: userIds[2],
        content: 'Just wrapped up an amazing workshop on digital marketing strategies. The future of marketing is data-driven and customer-centric! #DigitalMarketing #Strategy',
        postType: 'text',
        visibility: 'public',
        likesCount: 8,
        commentsCount: 2,
      },
      {
        userId: userIds[3],
        content: 'Working on a new React project with TypeScript and loving the developer experience. The type safety really makes a difference in large applications.',
        postType: 'text',
        visibility: 'connections',
        likesCount: 12,
        commentsCount: 5,
      },
      {
        userId: userIds[4],
        companyId: companyIds[2],
        content: 'New seasonal menu is live at Bella Vista! Come try our farm-to-table dishes featuring the best local ingredients. Reservations available online.',
        postType: 'text',
        visibility: 'public',
        likesCount: 25,
        commentsCount: 8,
      }
    ];

    for (const post of posts) {
      await db.run(`
        INSERT INTO posts (user_id, company_id, content, post_type, visibility, likes_count, comments_count)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [post.userId, post.companyId, post.content, post.postType, post.visibility, post.likesCount, post.commentsCount]);
    }

    console.log('Created sample posts');

    // Create sample business listings
    const businessListings = [
      {
        companyId: companyIds[0],
        category: 'Technology',
        subcategory: 'Software Development',
        services: JSON.stringify(['Web Development', 'Mobile Apps', 'Cloud Solutions', 'Consulting']),
        pricingInfo: 'Custom pricing based on project scope',
        businessHours: JSON.stringify({
          monday: { open: '09:00', close: '18:00' },
          tuesday: { open: '09:00', close: '18:00' },
          wednesday: { open: '09:00', close: '18:00' },
          thursday: { open: '09:00', close: '18:00' },
          friday: { open: '09:00', close: '18:00' },
          saturday: { closed: true },
          sunday: { closed: true }
        }),
        contactPerson: 'John Doe',
        contactEmail: 'contact@techstart.com',
        contactPhone: '+1-555-0201',
        rating: 4.8,
        reviewsCount: 12,
        isVerified: true,
      },
      {
        companyId: companyIds[1],
        category: 'Marketing',
        subcategory: 'Digital Marketing',
        services: JSON.stringify(['SEO', 'Social Media Marketing', 'PPC Advertising', 'Content Marketing']),
        pricingInfo: 'Starting from $2,000/month',
        businessHours: JSON.stringify({
          monday: { open: '08:00', close: '17:00' },
          tuesday: { open: '08:00', close: '17:00' },
          wednesday: { open: '08:00', close: '17:00' },
          thursday: { open: '08:00', close: '17:00' },
          friday: { open: '08:00', close: '17:00' },
          saturday: { closed: true },
          sunday: { closed: true }
        }),
        contactPerson: 'Sarah Johnson',
        contactEmail: 'hello@johnsonmarketing.com',
        contactPhone: '+1-555-0202',
        rating: 4.9,
        reviewsCount: 18,
        isVerified: true,
      },
      {
        companyId: companyIds[2],
        category: 'Food & Beverage',
        subcategory: 'Fine Dining',
        services: JSON.stringify(['Dinner', 'Private Events', 'Catering', 'Wine Tasting']),
        pricingInfo: 'Entrees $25-45, Tasting Menu $85',
        businessHours: JSON.stringify({
          monday: { closed: true },
          tuesday: { open: '17:00', close: '22:00' },
          wednesday: { open: '17:00', close: '22:00' },
          thursday: { open: '17:00', close: '22:00' },
          friday: { open: '17:00', close: '23:00' },
          saturday: { open: '17:00', close: '23:00' },
          sunday: { open: '17:00', close: '21:00' }
        }),
        contactPerson: 'Emily Rodriguez',
        contactEmail: 'info@bellavista.com',
        contactPhone: '+1-555-0203',
        whatsappNumber: '+1-555-0203',
        rating: 4.7,
        reviewsCount: 45,
        isVerified: true,
        isFeatured: true,
      }
    ];

    for (const listing of businessListings) {
      await db.run(`
        INSERT INTO business_listings (
          company_id, category, subcategory, services, pricing_info, business_hours,
          contact_person, contact_email, contact_phone, whatsapp_number, rating,
          reviews_count, is_verified, is_featured
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        listing.companyId, listing.category, listing.subcategory, listing.services,
        listing.pricingInfo, listing.businessHours, listing.contactPerson, listing.contactEmail,
        listing.contactPhone, listing.whatsappNumber, listing.rating, listing.reviewsCount,
        listing.isVerified, listing.isFeatured
      ]);
    }

    console.log('Created sample business listings');

    // Create sample CRM contacts
    const crmContacts = [
      {
        companyId: companyIds[0],
        firstName: 'Alice',
        lastName: 'Smith',
        email: 'alice.smith@client.com',
        phone: '+1-555-1001',
        companyName: 'Client Corp',
        position: 'CTO',
        source: 'website',
        status: 'customer',
        priority: 'high',
        dealValue: 50000,
        assignedTo: userIds[1],
      },
      {
        companyId: companyIds[0],
        firstName: 'Bob',
        lastName: 'Wilson',
        email: 'bob.wilson@prospect.com',
        phone: '+1-555-1002',
        companyName: 'Prospect Inc',
        position: 'CEO',
        source: 'referral',
        status: 'prospect',
        priority: 'medium',
        dealValue: 25000,
        assignedTo: userIds[1],
      },
      {
        companyId: companyIds[1],
        firstName: 'Carol',
        lastName: 'Davis',
        email: 'carol.davis@startup.com',
        phone: '+1-555-1003',
        companyName: 'Startup LLC',
        position: 'Marketing Manager',
        source: 'social_media',
        status: 'lead',
        priority: 'medium',
        dealValue: 5000,
        assignedTo: userIds[2],
      }
    ];

    for (const contact of crmContacts) {
      await db.run(`
        INSERT INTO crm_contacts (
          company_id, first_name, last_name, email, phone, company_name, position,
          source, status, priority, deal_value, assigned_to
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        contact.companyId, contact.firstName, contact.lastName, contact.email, contact.phone,
        contact.companyName, contact.position, contact.source, contact.status, contact.priority,
        contact.dealValue, contact.assignedTo
      ]);
    }

    console.log('Created sample CRM contacts');

    // Create sample projects
    const projects = [
      {
        companyId: companyIds[0],
        name: 'E-commerce Platform Redesign',
        description: 'Complete redesign of the client\'s e-commerce platform with modern UI/UX and improved performance.',
        status: 'in_progress',
        priority: 'high',
        startDate: '2024-01-15',
        endDate: '2024-06-30',
        budget: 150000,
        actualCost: 75000,
        progressPercentage: 60,
        clientId: 1, // Alice Smith
      },
      {
        companyId: companyIds[1],
        name: 'Digital Marketing Campaign',
        description: 'Comprehensive digital marketing campaign including SEO, social media, and PPC advertising.',
        status: 'planning',
        priority: 'medium',
        startDate: '2024-02-01',
        endDate: '2024-08-31',
        budget: 25000,
        progressPercentage: 15,
        clientId: 3, // Carol Davis
      }
    ];

    for (const project of projects) {
      await db.run(`
        INSERT INTO projects (
          company_id, name, description, status, priority, start_date, end_date,
          budget, actual_cost, progress_percentage, client_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        project.companyId, project.name, project.description, project.status, project.priority,
        project.startDate, project.endDate, project.budget, project.actualCost,
        project.progressPercentage, project.clientId
      ]);
    }

    console.log('Created sample projects');

    // Create sample invoices
    const invoices = [
      {
        companyId: companyIds[0],
        contactId: 1, // Alice Smith
        invoiceNumber: 'INV-000001',
        title: 'E-commerce Platform Development - Phase 1',
        subtotal: 25000,
        taxRate: 8.5,
        taxAmount: 2125,
        discountAmount: 0,
        totalAmount: 27125,
        status: 'paid',
        issueDate: '2024-01-15',
        dueDate: '2024-02-14',
        paidDate: '2024-02-10',
        paymentMethod: 'Bank Transfer',
      },
      {
        companyId: companyIds[0],
        contactId: 1, // Alice Smith
        invoiceNumber: 'INV-000002',
        title: 'E-commerce Platform Development - Phase 2',
        subtotal: 30000,
        taxRate: 8.5,
        taxAmount: 2550,
        discountAmount: 1000,
        totalAmount: 31550,
        status: 'sent',
        issueDate: '2024-03-01',
        dueDate: '2024-03-31',
      },
      {
        companyId: companyIds[1],
        contactId: 3, // Carol Davis
        invoiceNumber: 'INV-000003',
        title: 'Digital Marketing Setup & Strategy',
        subtotal: 5000,
        taxRate: 8.5,
        taxAmount: 425,
        discountAmount: 0,
        totalAmount: 5425,
        status: 'draft',
        issueDate: '2024-02-15',
        dueDate: '2024-03-15',
      }
    ];

    for (const invoice of invoices) {
      await db.run(`
        INSERT INTO invoices (
          company_id, contact_id, invoice_number, title, subtotal, tax_rate, tax_amount,
          discount_amount, total_amount, status, issue_date, due_date, paid_date, payment_method
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        invoice.companyId, invoice.contactId, invoice.invoiceNumber, invoice.title,
        invoice.subtotal, invoice.taxRate, invoice.taxAmount, invoice.discountAmount,
        invoice.totalAmount, invoice.status, invoice.issueDate, invoice.dueDate,
        invoice.paidDate, invoice.paymentMethod
      ]);
    }

    console.log('Created sample invoices');

    // Create sample website templates
    const templates = [
      {
        name: 'Modern Business',
        description: 'Clean and professional template perfect for service businesses',
        category: 'Business',
        templateData: JSON.stringify({
          sections: ['hero', 'about', 'services', 'testimonials', 'contact'],
          colors: { primary: '#3b82f6', secondary: '#1f2937' },
          fonts: { heading: 'Inter', body: 'Inter' }
        }),
        isPremium: false,
      },
      {
        name: 'Restaurant Elegance',
        description: 'Elegant template designed for restaurants and food businesses',
        category: 'Restaurant',
        templateData: JSON.stringify({
          sections: ['hero', 'menu', 'about', 'gallery', 'reservations', 'contact'],
          colors: { primary: '#dc2626', secondary: '#7c2d12' },
          fonts: { heading: 'Playfair Display', body: 'Inter' }
        }),
        isPremium: true,
      },
      {
        name: 'Tech Startup',
        description: 'Modern template for technology companies and startups',
        category: 'Technology',
        templateData: JSON.stringify({
          sections: ['hero', 'features', 'about', 'team', 'pricing', 'contact'],
          colors: { primary: '#8b5cf6', secondary: '#1e1b4b' },
          fonts: { heading: 'Space Grotesk', body: 'Inter' }
        }),
        isPremium: true,
      }
    ];

    for (const template of templates) {
      await db.run(`
        INSERT INTO website_templates (name, description, category, template_data, is_premium)
        VALUES (?, ?, ?, ?, ?)
      `, [template.name, template.description, template.category, template.templateData, template.isPremium]);
    }

    console.log('Created sample website templates');

    console.log('✅ Database seeded successfully!');
    console.log('\nSample login credentials:');
    console.log('Admin: admin@businessnet.com / admin123');
    console.log('Business Owner: john.doe@example.com / password123');
    console.log('Freelancer: mike.chen@example.com / password123');

  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

seedDatabase();