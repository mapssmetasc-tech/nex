const express = require('express');
const router = express.Router();
const { db } = require('../config/database');
const { protect, checkCompanyAccess } = require('../middleware/auth');

// @route   POST /api/listings
// @desc    Create business listing
// @access  Private
router.post('/', protect, checkCompanyAccess, (req, res) => {
  try {
    const {
      company_id, category, subcategory, services, products, price_range,
      business_hours, amenities, payment_methods, languages, certifications
    } = req.body;

    // Check if listing already exists for this company
    const existing = db.prepare('SELECT id FROM business_listings WHERE company_id = ?').get(company_id);
    if (existing) {
      return res.status(400).json({ message: 'Listing already exists for this company' });
    }

    const result = db.prepare(`
      INSERT INTO business_listings (
        company_id, category, subcategory, services, products, price_range,
        business_hours, amenities, payment_methods, languages, certifications
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      company_id, category, subcategory || null,
      services ? JSON.stringify(services) : null,
      products ? JSON.stringify(products) : null,
      price_range || null,
      business_hours ? JSON.stringify(business_hours) : null,
      amenities ? JSON.stringify(amenities) : null,
      payment_methods ? JSON.stringify(payment_methods) : null,
      languages ? JSON.stringify(languages) : null,
      certifications ? JSON.stringify(certifications) : null
    );

    const listing = db.prepare('SELECT * FROM business_listings WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      listing: formatListing(listing)
    });
  } catch (error) {
    console.error('Create listing error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/listings
// @desc    Search business listings
// @access  Public
router.get('/', (req, res) => {
  try {
    const { search, category, location, rating, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT bl.*, c.name, c.logo_url, c.location, c.city, c.rating, c.reviews_count
      FROM business_listings bl
      JOIN companies c ON bl.company_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      query += ' AND (c.name LIKE ? OR bl.services LIKE ? OR bl.category LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (category) {
      query += ' AND bl.category = ?';
      params.push(category);
    }

    if (location) {
      query += ' AND (c.location LIKE ? OR c.city LIKE ?)';
      params.push(`%${location}%`, `%${location}%`);
    }

    if (rating) {
      query += ' AND c.rating >= ?';
      params.push(parseFloat(rating));
    }

    query += ' ORDER BY bl.featured DESC, c.rating DESC, bl.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const listings = db.prepare(query).all(...params);

    res.json({
      success: true,
      listings: listings.map(l => ({
        ...formatListing(l),
        company: {
          name: l.name,
          logo: l.logo_url,
          location: l.location,
          city: l.city,
          rating: l.rating,
          reviewsCount: l.reviews_count
        }
      }))
    });
  } catch (error) {
    console.error('Search listings error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/listings/:id
// @desc    Get listing by ID
// @access  Public
router.get('/:id', (req, res) => {
  try {
    const listing = db.prepare(`
      SELECT bl.*, c.id as company_id, c.name, c.description, c.logo_url, 
             c.location, c.address, c.city, c.phone, c.email, c.website,
             c.rating, c.reviews_count
      FROM business_listings bl
      JOIN companies c ON bl.company_id = c.id
      WHERE bl.id = ?
    `).get(req.params.id);

    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    // Increment views
    db.prepare('UPDATE business_listings SET views_count = views_count + 1 WHERE id = ?').run(req.params.id);

    res.json({
      success: true,
      listing: {
        ...formatListing(listing),
        company: {
          id: listing.company_id,
          name: listing.name,
          description: listing.description,
          logo: listing.logo_url,
          location: listing.location,
          address: listing.address,
          city: listing.city,
          phone: listing.phone,
          email: listing.email,
          website: listing.website,
          rating: listing.rating,
          reviewsCount: listing.reviews_count
        }
      }
    });
  } catch (error) {
    console.error('Get listing error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/listings/:id
// @desc    Update listing
// @access  Private (company owner/employee)
router.put('/:id', protect, (req, res) => {
  try {
    const listing = db.prepare('SELECT * FROM business_listings WHERE id = ?').get(req.params.id);

    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    // Check company access
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(listing.company_id);
    if (company.owner_id !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const {
      category, subcategory, services, products, price_range,
      business_hours, amenities, payment_methods, languages, certifications
    } = req.body;

    const updates = [];
    const values = [];

    if (category !== undefined) { updates.push('category = ?'); values.push(category); }
    if (subcategory !== undefined) { updates.push('subcategory = ?'); values.push(subcategory); }
    if (services !== undefined) { updates.push('services = ?'); values.push(JSON.stringify(services)); }
    if (products !== undefined) { updates.push('products = ?'); values.push(JSON.stringify(products)); }
    if (price_range !== undefined) { updates.push('price_range = ?'); values.push(price_range); }
    if (business_hours !== undefined) { updates.push('business_hours = ?'); values.push(JSON.stringify(business_hours)); }
    if (amenities !== undefined) { updates.push('amenities = ?'); values.push(JSON.stringify(amenities)); }
    if (payment_methods !== undefined) { updates.push('payment_methods = ?'); values.push(JSON.stringify(payment_methods)); }
    if (languages !== undefined) { updates.push('languages = ?'); values.push(JSON.stringify(languages)); }
    if (certifications !== undefined) { updates.push('certifications = ?'); values.push(JSON.stringify(certifications)); }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updates.push('updated_at = ?');
    values.push(Math.floor(Date.now() / 1000));
    values.push(req.params.id);

    db.prepare(`UPDATE business_listings SET ${updates.join(', ')} WHERE id = ?`).run(...values);

    const updatedListing = db.prepare('SELECT * FROM business_listings WHERE id = ?').get(req.params.id);

    res.json({
      success: true,
      listing: formatListing(updatedListing)
    });
  } catch (error) {
    console.error('Update listing error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/listings/:id/review
// @desc    Add review to business
// @access  Private
router.post('/:id/review', protect, (req, res) => {
  try {
    const { rating, title, content } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }

    const listing = db.prepare('SELECT company_id FROM business_listings WHERE id = ?').get(req.params.id);

    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    // Check if user already reviewed this company
    const existingReview = db.prepare('SELECT id FROM reviews WHERE company_id = ? AND user_id = ?')
      .get(listing.company_id, req.user.id);

    if (existingReview) {
      return res.status(400).json({ message: 'You have already reviewed this business' });
    }

    const result = db.prepare(`
      INSERT INTO reviews (company_id, user_id, rating, title, content)
      VALUES (?, ?, ?, ?, ?)
    `).run(listing.company_id, req.user.id, rating, title || null, content || null);

    // Update company rating
    const reviews = db.prepare('SELECT AVG(rating) as avg_rating, COUNT(*) as count FROM reviews WHERE company_id = ?')
      .get(listing.company_id);

    db.prepare('UPDATE companies SET rating = ?, reviews_count = ? WHERE id = ?')
      .run(reviews.avg_rating, reviews.count, listing.company_id);

    res.status(201).json({
      success: true,
      review: {
        id: result.lastInsertRowid,
        rating,
        title,
        content
      }
    });
  } catch (error) {
    console.error('Add review error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function
function formatListing(listing) {
  return {
    id: listing.id,
    companyId: listing.company_id,
    category: listing.category,
    subcategory: listing.subcategory,
    services: listing.services ? JSON.parse(listing.services) : [],
    products: listing.products ? JSON.parse(listing.products) : [],
    priceRange: listing.price_range,
    businessHours: listing.business_hours ? JSON.parse(listing.business_hours) : {},
    amenities: listing.amenities ? JSON.parse(listing.amenities) : [],
    paymentMethods: listing.payment_methods ? JSON.parse(listing.payment_methods) : [],
    languages: listing.languages ? JSON.parse(listing.languages) : [],
    certifications: listing.certifications ? JSON.parse(listing.certifications) : [],
    featured: listing.featured === 1,
    viewsCount: listing.views_count,
    createdAt: listing.created_at,
    updatedAt: listing.updated_at
  };
}

module.exports = router;
