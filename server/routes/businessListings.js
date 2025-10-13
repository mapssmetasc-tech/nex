const express = require('express');
const { body, validationResult } = require('express-validator');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { authenticateToken, requireCompanyAccess } = require('../middleware/auth');

const router = express.Router();
const dbPath = path.join(__dirname, '../database/database.sqlite');
const db = new sqlite3.Database(dbPath);

// Get all business listings (public search)
router.get('/', (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    search = '', 
    category = '', 
    location = '', 
    minRating = 0,
    maxPrice = '',
    verified = ''
  } = req.query;
  const offset = (page - 1) * limit;

  let query = `
    SELECT bl.*, c.name as company_name, c.description as company_description,
     c.website as company_website, c.phone as company_phone, c.email as company_email,
     c.logo_url as company_logo, c.verified as company_verified
    FROM business_listings bl
    JOIN companies c ON bl.company_id = c.id
    WHERE 1=1
  `;
  let params = [];

  if (search) {
    query += ` AND (bl.category LIKE ? OR bl.subcategory LIKE ? OR c.name LIKE ? OR bl.services LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }

  if (category) {
    query += ` AND bl.category = ?`;
    params.push(category);
  }

  if (location) {
    query += ` AND (bl.address LIKE ? OR c.location LIKE ?)`;
    params.push(`%${location}%`, `%${location}%`);
  }

  if (minRating > 0) {
    query += ` AND bl.rating >= ?`;
    params.push(parseFloat(minRating));
  }

  if (maxPrice) {
    query += ` AND bl.price_range = ?`;
    params.push(maxPrice);
  }

  if (verified !== '') {
    query += ` AND bl.verified = ?`;
    params.push(verified === 'true');
  }

  query += ` ORDER BY bl.featured DESC, bl.rating DESC, bl.reviews_count DESC LIMIT ? OFFSET ?`;
  params.push(parseInt(limit), offset);

  db.all(query, params, (err, listings) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    // Get total count
    let countQuery = `
      SELECT COUNT(*) as total 
      FROM business_listings bl
      JOIN companies c ON bl.company_id = c.id
      WHERE 1=1
    `;
    let countParams = [];

    if (search) {
      countQuery += ` AND (bl.category LIKE ? OR bl.subcategory LIKE ? OR c.name LIKE ? OR bl.services LIKE ?)`;
      countParams.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (category) {
      countQuery += ` AND bl.category = ?`;
      countParams.push(category);
    }

    if (location) {
      countQuery += ` AND (bl.address LIKE ? OR c.location LIKE ?)`;
      countParams.push(`%${location}%`, `%${location}%`);
    }

    if (minRating > 0) {
      countQuery += ` AND bl.rating >= ?`;
      countParams.push(parseFloat(minRating));
    }

    if (maxPrice) {
      countQuery += ` AND bl.price_range = ?`;
      countParams.push(maxPrice);
    }

    if (verified !== '') {
      countQuery += ` AND bl.verified = ?`;
      countParams.push(verified === 'true');
    }

    db.get(countQuery, countParams, (err, countResult) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json({
        listings: listings.map(listing => ({
          ...listing,
          services: JSON.parse(listing.services || '[]'),
          contactInfo: JSON.parse(listing.contact_info || '{}'),
          businessHours: JSON.parse(listing.business_hours || '{}')
        })),
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult.total,
          pages: Math.ceil(countResult.total / limit)
        }
      });
    });
  });
});

// Get business listing by ID
router.get('/:id', (req, res) => {
  const { id } = req.params;

  db.get(
    `SELECT bl.*, c.name as company_name, c.description as company_description,
     c.website as company_website, c.phone as company_phone, c.email as company_email,
     c.logo_url as company_logo, c.verified as company_verified
     FROM business_listings bl
     JOIN companies c ON bl.company_id = c.id
     WHERE bl.id = ?`,
    [id],
    (err, listing) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!listing) {
        return res.status(404).json({ error: 'Business listing not found' });
      }

      res.json({
        ...listing,
        services: JSON.parse(listing.services || '[]'),
        contactInfo: JSON.parse(listing.contact_info || '{}'),
        businessHours: JSON.parse(listing.business_hours || '{}')
      });
    }
  );
});

// Create business listing
router.post('/', authenticateToken, [
  body('companyId').isInt(),
  body('category').notEmpty().trim(),
  body('subcategory').optional().trim(),
  body('services').isArray(),
  body('contactInfo').isObject(),
  body('address').notEmpty().trim(),
  body('latitude').isFloat(),
  body('longitude').isFloat(),
  body('priceRange').isIn(['$', '$$', '$$$', '$$$$']),
  body('businessHours').isObject()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const {
    companyId,
    category,
    subcategory,
    services,
    contactInfo,
    address,
    latitude,
    longitude,
    priceRange,
    businessHours
  } = req.body;

  // Verify user has access to the company
  db.get(
    'SELECT id FROM companies WHERE id = ? AND (owner_id = ? OR id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))',
    [companyId, req.user.id, req.user.id],
    (err, company) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!company) {
        return res.status(403).json({ error: 'Access denied to this company' });
      }

      // Create business listing
      db.run(
        `INSERT INTO business_listings (company_id, category, subcategory, services, contact_info, 
         address, latitude, longitude, price_range, business_hours) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          companyId,
          category,
          subcategory || null,
          JSON.stringify(services),
          JSON.stringify(contactInfo),
          address,
          latitude,
          longitude,
          priceRange,
          JSON.stringify(businessHours)
        ],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to create business listing' });
          }

          res.status(201).json({
            message: 'Business listing created successfully',
            listingId: this.lastID
          });
        }
      );
    }
  );
});

// Update business listing
router.put('/:id', authenticateToken, [
  body('category').optional().notEmpty().trim(),
  body('subcategory').optional().trim(),
  body('services').optional().isArray(),
  body('contactInfo').optional().isObject(),
  body('address').optional().notEmpty().trim(),
  body('latitude').optional().isFloat(),
  body('longitude').optional().isFloat(),
  body('priceRange').optional().isIn(['$', '$$', '$$$', '$$$$']),
  body('businessHours').optional().isObject()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const updates = req.body;

  // Check if user has access to this listing
  db.get(
    `SELECT bl.company_id FROM business_listings bl
     JOIN companies c ON bl.company_id = c.id
     WHERE bl.id = ? AND (c.owner_id = ? OR bl.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, listing) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!listing) {
        return res.status(404).json({ error: 'Business listing not found or access denied' });
      }

      // Build dynamic update query
      const updateFields = [];
      const values = [];

      Object.keys(updates).forEach(key => {
        if (updates[key] !== undefined) {
          if (key === 'services' || key === 'contactInfo' || key === 'businessHours') {
            updateFields.push(`${key} = ?`);
            values.push(JSON.stringify(updates[key]));
          } else {
            updateFields.push(`${key} = ?`);
            values.push(updates[key]);
          }
        }
      });

      if (updateFields.length === 0) {
        return res.status(400).json({ error: 'No fields to update' });
      }

      values.push(id);

      db.run(
        `UPDATE business_listings SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        values,
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to update business listing' });
          }

          if (this.changes === 0) {
            return res.status(404).json({ error: 'Business listing not found' });
          }

          res.json({ message: 'Business listing updated successfully' });
        }
      );
    }
  );
});

// Delete business listing
router.delete('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user has access to this listing
  db.get(
    `SELECT bl.company_id FROM business_listings bl
     JOIN companies c ON bl.company_id = c.id
     WHERE bl.id = ? AND (c.owner_id = ? OR bl.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, listing) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!listing) {
        return res.status(404).json({ error: 'Business listing not found or access denied' });
      }

      db.run('DELETE FROM business_listings WHERE id = ?', [id], function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to delete business listing' });
        }

        if (this.changes === 0) {
          return res.status(404).json({ error: 'Business listing not found' });
        }

        res.json({ message: 'Business listing deleted successfully' });
      });
    }
  );
});

// Get reviews for business listing
router.get('/:id/reviews', (req, res) => {
  const { id } = req.params;
  const { page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  db.all(
    `SELECT r.*, u.email as user_email, u.profile_data as user_profile
     FROM reviews r
     JOIN users u ON r.user_id = u.id
     WHERE r.business_listing_id = ?
     ORDER BY r.created_at DESC
     LIMIT ? OFFSET ?`,
    [id, parseInt(limit), offset],
    (err, reviews) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Get total count
      db.get(
        'SELECT COUNT(*) as total FROM reviews WHERE business_listing_id = ?',
        [id],
        (err, countResult) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          res.json({
            reviews: reviews.map(review => ({
              ...review,
              userProfile: JSON.parse(review.user_profile || '{}')
            })),
            pagination: {
              page: parseInt(page),
              limit: parseInt(limit),
              total: countResult.total,
              pages: Math.ceil(countResult.total / limit)
            }
          });
        }
      );
    }
  );
});

// Add review to business listing
router.post('/:id/reviews', authenticateToken, [
  body('rating').isInt({ min: 1, max: 5 }),
  body('content').optional().trim()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { rating, content } = req.body;

  // Check if business listing exists
  db.get('SELECT id FROM business_listings WHERE id = ?', [id], (err, listing) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!listing) {
      return res.status(404).json({ error: 'Business listing not found' });
    }

    // Check if user already reviewed this listing
    db.get(
      'SELECT id FROM reviews WHERE business_listing_id = ? AND user_id = ?',
      [id, req.user.id],
      (err, existing) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        if (existing) {
          return res.status(400).json({ error: 'You have already reviewed this business' });
        }

        // Add review
        db.run(
          'INSERT INTO reviews (business_listing_id, user_id, rating, content) VALUES (?, ?, ?, ?)',
          [id, req.user.id, rating, content || null],
          function(err) {
            if (err) {
              return res.status(500).json({ error: 'Failed to add review' });
            }

            // Update business listing rating and review count
            db.run(
              `UPDATE business_listings 
               SET rating = (SELECT AVG(rating) FROM reviews WHERE business_listing_id = ?),
                   reviews_count = (SELECT COUNT(*) FROM reviews WHERE business_listing_id = ?)
               WHERE id = ?`,
              [id, id, id],
              function(err) {
                if (err) {
                  return res.status(500).json({ error: 'Failed to update business rating' });
                }

                res.status(201).json({
                  message: 'Review added successfully',
                  reviewId: this.lastID
                });
              }
            );
          }
        );
      }
    );
  });
});

// Get categories
router.get('/categories/list', (req, res) => {
  db.all(
    'SELECT DISTINCT category, subcategory FROM business_listings ORDER BY category, subcategory',
    (err, categories) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      const categoryMap = {};
      categories.forEach(item => {
        if (!categoryMap[item.category]) {
          categoryMap[item.category] = [];
        }
        if (item.subcategory && !categoryMap[item.category].includes(item.subcategory)) {
          categoryMap[item.category].push(item.subcategory);
        }
      });

      res.json(categoryMap);
    }
  );
});

module.exports = router;