const express = require('express');
const router = express.Router();
const { db } = require('../config/database');
const { protect, checkCompanyAccess } = require('../middleware/auth');
const { companyValidation, validate } = require('../middleware/validation');
const { generateSlug } = require('../utils/helpers');

// @route   POST /api/companies
// @desc    Create a new company
// @access  Private
router.post('/', protect, companyValidation, validate, (req, res) => {
  try {
    const { name, description, industry, company_size, website, email, phone, location, address, city, state, country, postal_code } = req.body;
    
    const slug = generateSlug(name) + '-' + Date.now();

    const result = db.prepare(`
      INSERT INTO companies (
        owner_id, name, slug, description, industry, company_size,
        website, email, phone, location, address, city, state, country, postal_code
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      req.user.id, name, slug, description, industry, company_size,
      website, email, phone, location, address, city, state, country, postal_code
    );

    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      company: formatCompany(company)
    });
  } catch (error) {
    console.error('Create company error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/companies
// @desc    Get all companies (with filters)
// @access  Public
router.get('/', (req, res) => {
  try {
    const { search, industry, location, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM companies WHERE 1=1';
    const params = [];

    if (search) {
      query += ' AND (name LIKE ? OR description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    if (industry) {
      query += ' AND industry = ?';
      params.push(industry);
    }

    if (location) {
      query += ' AND (location LIKE ? OR city LIKE ?)';
      params.push(`%${location}%`, `%${location}%`);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const companies = db.prepare(query).all(...params);
    const total = db.prepare('SELECT COUNT(*) as count FROM companies').get().count;

    res.json({
      success: true,
      companies: companies.map(formatCompany),
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get companies error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/companies/my
// @desc    Get user's companies
// @access  Private
router.get('/my', protect, (req, res) => {
  try {
    const companies = db.prepare('SELECT * FROM companies WHERE owner_id = ?').all(req.user.id);

    res.json({
      success: true,
      companies: companies.map(formatCompany)
    });
  } catch (error) {
    console.error('Get my companies error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/companies/:id
// @desc    Get company by ID
// @access  Public
router.get('/:id', (req, res) => {
  try {
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(req.params.id);

    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }

    // Get owner info
    const owner = db.prepare('SELECT id, first_name, last_name, avatar_url FROM users WHERE id = ?').get(company.owner_id);

    // Get business listing if exists
    const listing = db.prepare('SELECT * FROM business_listings WHERE company_id = ?').get(company.id);

    // Get recent reviews
    const reviews = db.prepare(`
      SELECT r.*, u.first_name, u.last_name, u.avatar_url
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.company_id = ?
      ORDER BY r.created_at DESC
      LIMIT 5
    `).all(company.id);

    res.json({
      success: true,
      company: {
        ...formatCompany(company),
        owner: owner ? {
          id: owner.id,
          name: `${owner.first_name} ${owner.last_name}`,
          avatar: owner.avatar_url
        } : null,
        listing: listing ? formatListing(listing) : null,
        recentReviews: reviews.map(formatReview)
      }
    });
  } catch (error) {
    console.error('Get company error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/companies/:id
// @desc    Update company
// @access  Private (owner only)
router.put('/:id', protect, (req, res) => {
  try {
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(req.params.id);

    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }

    if (company.owner_id !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to update this company' });
    }

    const {
      name, description, industry, company_size, founded_year, website, email, phone,
      location, address, city, state, country, postal_code
    } = req.body;

    const updates = [];
    const values = [];

    if (name !== undefined) { updates.push('name = ?'); values.push(name); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (industry !== undefined) { updates.push('industry = ?'); values.push(industry); }
    if (company_size !== undefined) { updates.push('company_size = ?'); values.push(company_size); }
    if (founded_year !== undefined) { updates.push('founded_year = ?'); values.push(founded_year); }
    if (website !== undefined) { updates.push('website = ?'); values.push(website); }
    if (email !== undefined) { updates.push('email = ?'); values.push(email); }
    if (phone !== undefined) { updates.push('phone = ?'); values.push(phone); }
    if (location !== undefined) { updates.push('location = ?'); values.push(location); }
    if (address !== undefined) { updates.push('address = ?'); values.push(address); }
    if (city !== undefined) { updates.push('city = ?'); values.push(city); }
    if (state !== undefined) { updates.push('state = ?'); values.push(state); }
    if (country !== undefined) { updates.push('country = ?'); values.push(country); }
    if (postal_code !== undefined) { updates.push('postal_code = ?'); values.push(postal_code); }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updates.push('updated_at = ?');
    values.push(Math.floor(Date.now() / 1000));
    values.push(req.params.id);

    db.prepare(`UPDATE companies SET ${updates.join(', ')} WHERE id = ?`).run(...values);

    const updatedCompany = db.prepare('SELECT * FROM companies WHERE id = ?').get(req.params.id);

    res.json({
      success: true,
      company: formatCompany(updatedCompany)
    });
  } catch (error) {
    console.error('Update company error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/companies/:id
// @desc    Delete company
// @access  Private (owner only)
router.delete('/:id', protect, (req, res) => {
  try {
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(req.params.id);

    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }

    if (company.owner_id !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this company' });
    }

    db.prepare('DELETE FROM companies WHERE id = ?').run(req.params.id);

    res.json({
      success: true,
      message: 'Company deleted successfully'
    });
  } catch (error) {
    console.error('Delete company error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function to format company data
function formatCompany(company) {
  return {
    id: company.id,
    ownerId: company.owner_id,
    name: company.name,
    slug: company.slug,
    description: company.description,
    industry: company.industry,
    companySize: company.company_size,
    foundedYear: company.founded_year,
    website: company.website,
    email: company.email,
    phone: company.phone,
    location: company.location,
    address: company.address,
    city: company.city,
    state: company.state,
    country: company.country,
    postalCode: company.postal_code,
    logo: company.logo_url,
    cover: company.cover_url,
    verified: company.verified === 1,
    rating: company.rating,
    reviewsCount: company.reviews_count,
    employeesCount: company.employees_count,
    createdAt: company.created_at,
    updatedAt: company.updated_at
  };
}

function formatListing(listing) {
  return {
    id: listing.id,
    category: listing.category,
    subcategory: listing.subcategory,
    services: listing.services ? JSON.parse(listing.services) : [],
    products: listing.products ? JSON.parse(listing.products) : [],
    priceRange: listing.price_range,
    businessHours: listing.business_hours ? JSON.parse(listing.business_hours) : {},
    amenities: listing.amenities ? JSON.parse(listing.amenities) : [],
    paymentMethods: listing.payment_methods ? JSON.parse(listing.payment_methods) : [],
    featured: listing.featured === 1,
    viewsCount: listing.views_count
  };
}

function formatReview(review) {
  return {
    id: review.id,
    rating: review.rating,
    title: review.title,
    content: review.content,
    helpfulCount: review.helpful_count,
    user: {
      name: `${review.first_name} ${review.last_name}`,
      avatar: review.avatar_url
    },
    createdAt: review.created_at
  };
}

module.exports = router;
