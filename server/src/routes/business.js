const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { authenticateToken, requireCompanyAccess, requirePermission } = require('../middleware/auth');

const router = express.Router();

// Get business listings (public endpoint with optional auth)
router.get('/listings', async (req, res) => {
  try {
    const { 
      category, location, rating, search, featured,
      limit = 20, offset = 0, sortBy = 'created_at', sortOrder = 'DESC'
    } = req.query;

    let query = `
      SELECT 
        bl.*,
        c.name, c.logo, c.address, c.city, c.state, c.country,
        c.phone as company_phone, c.email as company_email,
        c.website, c.is_verified as company_verified
      FROM business_listings bl
      JOIN companies c ON bl.company_id = c.id
      WHERE bl.is_active = TRUE AND c.is_active = TRUE
    `;
    
    const params = [];

    if (category) {
      query += ` AND bl.category = ?`;
      params.push(category);
    }

    if (location) {
      query += ` AND (c.city LIKE ? OR c.state LIKE ? OR c.country LIKE ?)`;
      const locationTerm = `%${location}%`;
      params.push(locationTerm, locationTerm, locationTerm);
    }

    if (rating) {
      query += ` AND bl.rating >= ?`;
      params.push(parseFloat(rating));
    }

    if (search) {
      query += ` AND (c.name LIKE ? OR bl.services LIKE ? OR c.description LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    if (featured === 'true') {
      query += ` AND bl.is_featured = TRUE`;
    }

    // Validate sort parameters
    const allowedSortFields = ['created_at', 'rating', 'reviews_count', 'views_count', 'name'];
    const allowedSortOrders = ['ASC', 'DESC'];
    
    const validSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
    const validSortOrder = allowedSortOrders.includes(sortOrder.toUpperCase()) ? sortOrder.toUpperCase() : 'DESC';

    if (validSortBy === 'name') {
      query += ` ORDER BY c.${validSortBy} ${validSortOrder}`;
    } else {
      query += ` ORDER BY bl.${validSortBy} ${validSortOrder}`;
    }

    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const listings = await db.all(query, params);

    // Parse JSON fields
    listings.forEach(listing => {
      listing.services = listing.services ? JSON.parse(listing.services) : [];
      listing.business_hours = listing.business_hours ? JSON.parse(listing.business_hours) : {};
    });

    res.json({ listings });

  } catch (error) {
    console.error('Get business listings error:', error);
    res.status(500).json({ message: 'Failed to get business listings' });
  }
});

// Get business categories
router.get('/categories', async (req, res) => {
  try {
    const categories = await db.all(`
      SELECT 
        category,
        COUNT(*) as count
      FROM business_listings bl
      JOIN companies c ON bl.company_id = c.id
      WHERE bl.is_active = TRUE AND c.is_active = TRUE
      GROUP BY category
      ORDER BY count DESC, category ASC
    `);

    res.json({ categories });

  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ message: 'Failed to get categories' });
  }
});

// Get business listing by ID
router.get('/listings/:listingId', async (req, res) => {
  try {
    const { listingId } = req.params;

    const listing = await db.get(`
      SELECT 
        bl.*,
        c.name, c.description, c.logo, c.cover_image, c.address, 
        c.city, c.state, c.country, c.postal_code, c.latitude, c.longitude,
        c.phone as company_phone, c.email as company_email,
        c.website, c.founded_year, c.is_verified as company_verified,
        u.first_name as owner_first_name, u.last_name as owner_last_name
      FROM business_listings bl
      JOIN companies c ON bl.company_id = c.id
      JOIN users u ON c.owner_id = u.id
      WHERE bl.id = ? AND bl.is_active = TRUE AND c.is_active = TRUE
    `, [listingId]);

    if (!listing) {
      return res.status(404).json({ message: 'Business listing not found' });
    }

    // Parse JSON fields
    listing.services = listing.services ? JSON.parse(listing.services) : [];
    listing.business_hours = listing.business_hours ? JSON.parse(listing.business_hours) : {};

    // Increment view count
    await db.run(
      'UPDATE business_listings SET views_count = views_count + 1 WHERE id = ?',
      [listingId]
    );

    res.json({ listing });

  } catch (error) {
    console.error('Get business listing error:', error);
    res.status(500).json({ message: 'Failed to get business listing' });
  }
});

// Create business listing (requires authentication)
router.post('/listings', authenticateToken, requireCompanyAccess, requirePermission('manage_business'), [
  body('category').trim().isLength({ min: 1 }).withMessage('Category is required'),
  body('services').isArray().withMessage('Services must be an array'),
  body('contactEmail').optional().isEmail(),
  body('contactPhone').optional().trim().isLength({ max: 20 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { companyId } = req.params;
    const {
      category, subcategory, services, pricingInfo, businessHours,
      contactPerson, contactEmail, contactPhone, whatsappNumber
    } = req.body;

    // Check if company already has a business listing
    const existingListing = await db.get(
      'SELECT id FROM business_listings WHERE company_id = ?',
      [companyId]
    );

    if (existingListing) {
      return res.status(409).json({ message: 'Company already has a business listing' });
    }

    const result = await db.run(`
      INSERT INTO business_listings (
        company_id, category, subcategory, services, pricing_info,
        business_hours, contact_person, contact_email, contact_phone,
        whatsapp_number
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      companyId, category, subcategory, JSON.stringify(services),
      pricingInfo, JSON.stringify(businessHours), contactPerson,
      contactEmail, contactPhone, whatsappNumber
    ]);

    res.status(201).json({
      message: 'Business listing created successfully',
      listingId: result.id
    });

  } catch (error) {
    console.error('Create business listing error:', error);
    res.status(500).json({ message: 'Failed to create business listing' });
  }
});

// Update business listing
router.put('/listings/:listingId', authenticateToken, async (req, res) => {
  try {
    const { listingId } = req.params;
    const {
      category, subcategory, services, pricingInfo, businessHours,
      contactPerson, contactEmail, contactPhone, whatsappNumber
    } = req.body;

    // Check if user has access to this listing
    const listing = await db.get(`
      SELECT bl.company_id, c.owner_id
      FROM business_listings bl
      JOIN companies c ON bl.company_id = c.id
      WHERE bl.id = ?
    `, [listingId]);

    if (!listing) {
      return res.status(404).json({ message: 'Business listing not found' });
    }

    // Check if user is company owner or has permission
    const hasAccess = listing.owner_id === req.user.id || await db.get(`
      SELECT id FROM employees 
      WHERE company_id = ? AND user_id = ? AND is_active = TRUE
      AND JSON_EXTRACT(permissions, '$') LIKE '%manage_business%'
    `, [listing.company_id, req.user.id]);

    if (!hasAccess) {
      return res.status(403).json({ message: 'Access denied' });
    }

    await db.run(`
      UPDATE business_listings SET
        category = COALESCE(?, category),
        subcategory = COALESCE(?, subcategory),
        services = COALESCE(?, services),
        pricing_info = COALESCE(?, pricing_info),
        business_hours = COALESCE(?, business_hours),
        contact_person = COALESCE(?, contact_person),
        contact_email = COALESCE(?, contact_email),
        contact_phone = COALESCE(?, contact_phone),
        whatsapp_number = COALESCE(?, whatsapp_number),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      category, subcategory, services ? JSON.stringify(services) : null,
      pricingInfo, businessHours ? JSON.stringify(businessHours) : null,
      contactPerson, contactEmail, contactPhone, whatsappNumber, listingId
    ]);

    res.json({ message: 'Business listing updated successfully' });

  } catch (error) {
    console.error('Update business listing error:', error);
    res.status(500).json({ message: 'Failed to update business listing' });
  }
});

// Get business reviews
router.get('/listings/:listingId/reviews', async (req, res) => {
  try {
    const { listingId } = req.params;
    const { limit = 20, offset = 0, sortBy = 'created_at' } = req.query;

    const reviews = await db.all(`
      SELECT 
        br.*,
        u.first_name, u.last_name, u.profile_picture
      FROM business_reviews br
      JOIN users u ON br.user_id = u.id
      WHERE br.business_listing_id = ?
      ORDER BY ${sortBy === 'helpful' ? 'br.helpful_count DESC, ' : ''}br.created_at DESC
      LIMIT ? OFFSET ?
    `, [listingId, parseInt(limit), parseInt(offset)]);

    // Parse photos
    reviews.forEach(review => {
      review.photos = review.photos ? JSON.parse(review.photos) : [];
    });

    res.json({ reviews });

  } catch (error) {
    console.error('Get reviews error:', error);
    res.status(500).json({ message: 'Failed to get reviews' });
  }
});

// Add business review (requires authentication)
router.post('/listings/:listingId/reviews', authenticateToken, [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('reviewText').optional().trim().isLength({ max: 1000 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { listingId } = req.params;
    const { rating, reviewText, photos = [] } = req.body;

    // Check if listing exists
    const listing = await db.get(
      'SELECT id FROM business_listings WHERE id = ? AND is_active = TRUE',
      [listingId]
    );

    if (!listing) {
      return res.status(404).json({ message: 'Business listing not found' });
    }

    // Check if user already reviewed this business
    const existingReview = await db.get(
      'SELECT id FROM business_reviews WHERE business_listing_id = ? AND user_id = ?',
      [listingId, req.user.id]
    );

    if (existingReview) {
      return res.status(409).json({ message: 'You have already reviewed this business' });
    }

    // Create review
    const result = await db.run(`
      INSERT INTO business_reviews (
        business_listing_id, user_id, rating, review_text, photos
      ) VALUES (?, ?, ?, ?, ?)
    `, [listingId, req.user.id, rating, reviewText, JSON.stringify(photos)]);

    // Update business listing rating and review count
    const ratingStats = await db.get(`
      SELECT AVG(rating) as avg_rating, COUNT(*) as total_reviews
      FROM business_reviews
      WHERE business_listing_id = ?
    `, [listingId]);

    await db.run(`
      UPDATE business_listings SET
        rating = ?,
        reviews_count = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      Math.round(ratingStats.avg_rating * 10) / 10,
      ratingStats.total_reviews,
      listingId
    ]);

    res.status(201).json({
      message: 'Review added successfully',
      reviewId: result.id
    });

  } catch (error) {
    console.error('Add review error:', error);
    res.status(500).json({ message: 'Failed to add review' });
  }
});

// Update review
router.put('/reviews/:reviewId', authenticateToken, [
  body('rating').optional().isInt({ min: 1, max: 5 }),
  body('reviewText').optional().trim().isLength({ max: 1000 })
], async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { rating, reviewText, photos } = req.body;

    // Check if user owns the review
    const review = await db.get(
      'SELECT user_id, business_listing_id FROM business_reviews WHERE id = ?',
      [reviewId]
    );

    if (!review || review.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    await db.run(`
      UPDATE business_reviews SET
        rating = COALESCE(?, rating),
        review_text = COALESCE(?, review_text),
        photos = COALESCE(?, photos),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [rating, reviewText, photos ? JSON.stringify(photos) : null, reviewId]);

    // Recalculate business rating if rating was updated
    if (rating) {
      const ratingStats = await db.get(`
        SELECT AVG(rating) as avg_rating, COUNT(*) as total_reviews
        FROM business_reviews
        WHERE business_listing_id = ?
      `, [review.business_listing_id]);

      await db.run(`
        UPDATE business_listings SET
          rating = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [
        Math.round(ratingStats.avg_rating * 10) / 10,
        review.business_listing_id
      ]);
    }

    res.json({ message: 'Review updated successfully' });

  } catch (error) {
    console.error('Update review error:', error);
    res.status(500).json({ message: 'Failed to update review' });
  }
});

// Delete review
router.delete('/reviews/:reviewId', authenticateToken, async (req, res) => {
  try {
    const { reviewId } = req.params;

    // Check if user owns the review
    const review = await db.get(
      'SELECT user_id, business_listing_id FROM business_reviews WHERE id = ?',
      [reviewId]
    );

    if (!review || review.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Delete review
    await db.run('DELETE FROM business_reviews WHERE id = ?', [reviewId]);

    // Update business listing rating and review count
    const ratingStats = await db.get(`
      SELECT AVG(rating) as avg_rating, COUNT(*) as total_reviews
      FROM business_reviews
      WHERE business_listing_id = ?
    `, [review.business_listing_id]);

    await db.run(`
      UPDATE business_listings SET
        rating = COALESCE(?, 0),
        reviews_count = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      ratingStats.avg_rating ? Math.round(ratingStats.avg_rating * 10) / 10 : 0,
      ratingStats.total_reviews,
      review.business_listing_id
    ]);

    res.json({ message: 'Review deleted successfully' });

  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({ message: 'Failed to delete review' });
  }
});

// Mark review as helpful
router.post('/reviews/:reviewId/helpful', authenticateToken, async (req, res) => {
  try {
    const { reviewId } = req.params;

    // Check if review exists
    const review = await db.get('SELECT id FROM business_reviews WHERE id = ?', [reviewId]);
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    // For simplicity, just increment helpful count
    // In a real app, you'd track which users marked it helpful
    await db.run(
      'UPDATE business_reviews SET helpful_count = helpful_count + 1 WHERE id = ?',
      [reviewId]
    );

    res.json({ message: 'Review marked as helpful' });

  } catch (error) {
    console.error('Mark helpful error:', error);
    res.status(500).json({ message: 'Failed to mark review as helpful' });
  }
});

// Search businesses with advanced filters
router.get('/search', async (req, res) => {
  try {
    const { 
      q, category, location, rating, priceRange, verified,
      openNow, limit = 20, offset = 0 
    } = req.query;

    let query = `
      SELECT 
        bl.*,
        c.name, c.logo, c.address, c.city, c.state, c.country,
        c.phone as company_phone, c.email as company_email,
        c.website, c.is_verified as company_verified,
        (c.latitude || ',' || c.longitude) as coordinates
      FROM business_listings bl
      JOIN companies c ON bl.company_id = c.id
      WHERE bl.is_active = TRUE AND c.is_active = TRUE
    `;
    
    const params = [];

    if (q) {
      query += ` AND (c.name LIKE ? OR bl.services LIKE ? OR c.description LIKE ? OR bl.category LIKE ?)`;
      const searchTerm = `%${q}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    if (category) {
      query += ` AND bl.category = ?`;
      params.push(category);
    }

    if (location) {
      query += ` AND (c.city LIKE ? OR c.state LIKE ? OR c.address LIKE ?)`;
      const locationTerm = `%${location}%`;
      params.push(locationTerm, locationTerm, locationTerm);
    }

    if (rating) {
      query += ` AND bl.rating >= ?`;
      params.push(parseFloat(rating));
    }

    if (verified === 'true') {
      query += ` AND (c.is_verified = TRUE OR bl.is_verified = TRUE)`;
    }

    query += ` ORDER BY bl.is_featured DESC, bl.rating DESC, bl.reviews_count DESC`;
    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const results = await db.all(query, params);

    // Parse JSON fields
    results.forEach(result => {
      result.services = result.services ? JSON.parse(result.services) : [];
      result.business_hours = result.business_hours ? JSON.parse(result.business_hours) : {};
    });

    res.json({ results });

  } catch (error) {
    console.error('Search businesses error:', error);
    res.status(500).json({ message: 'Failed to search businesses' });
  }
});

module.exports = router;