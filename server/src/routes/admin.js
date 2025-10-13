const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

// All admin routes require super_admin role
router.use(requireRole('super_admin'));

// Get platform overview
router.get('/overview', async (req, res) => {
  try {
    const stats = await Promise.all([
      // User statistics
      db.get(`
        SELECT 
          COUNT(*) as total_users,
          COUNT(CASE WHEN is_active = TRUE THEN 1 END) as active_users,
          COUNT(CASE WHEN created_at >= DATE('now', '-30 days') THEN 1 END) as new_users_30d,
          COUNT(CASE WHEN last_login >= DATE('now', '-7 days') THEN 1 END) as weekly_active_users
        FROM users
      `),

      // Company statistics
      db.get(`
        SELECT 
          COUNT(*) as total_companies,
          COUNT(CASE WHEN is_active = TRUE THEN 1 END) as active_companies,
          COUNT(CASE WHEN created_at >= DATE('now', '-30 days') THEN 1 END) as new_companies_30d,
          COUNT(CASE WHEN is_verified = TRUE THEN 1 END) as verified_companies
        FROM companies
      `),

      // Content statistics
      db.get(`
        SELECT 
          COUNT(*) as total_posts,
          COUNT(CASE WHEN created_at >= DATE('now', '-30 days') THEN 1 END) as new_posts_30d,
          SUM(likes_count) as total_likes,
          SUM(comments_count) as total_comments
        FROM posts WHERE is_active = TRUE
      `),

      // Business listings
      db.get(`
        SELECT 
          COUNT(*) as total_listings,
          COUNT(CASE WHEN is_active = TRUE THEN 1 END) as active_listings,
          COUNT(CASE WHEN is_verified = TRUE THEN 1 END) as verified_listings,
          COUNT(CASE WHEN is_featured = TRUE THEN 1 END) as featured_listings
        FROM business_listings
      `),

      // Revenue statistics (mock - would depend on subscription model)
      db.get(`
        SELECT 
          COUNT(CASE WHEN subscription_plan != 'free' THEN 1 END) as paid_companies,
          COUNT(CASE WHEN subscription_plan = 'premium' THEN 1 END) as premium_companies,
          COUNT(CASE WHEN subscription_plan = 'enterprise' THEN 1 END) as enterprise_companies
        FROM companies WHERE is_active = TRUE
      `)
    ]);

    const [userStats, companyStats, contentStats, listingStats, revenueStats] = stats;

    res.json({
      users: userStats,
      companies: companyStats,
      content: contentStats,
      listings: listingStats,
      revenue: revenueStats
    });

  } catch (error) {
    console.error('Get admin overview error:', error);
    res.status(500).json({ message: 'Failed to get admin overview' });
  }
});

// Get all users with pagination and filters
router.get('/users', async (req, res) => {
  try {
    const { 
      search, role, isActive, isVerified, 
      limit = 20, offset = 0, sortBy = 'created_at', sortOrder = 'DESC'
    } = req.query;

    let query = `
      SELECT 
        u.id, u.email, u.role, u.first_name, u.last_name,
        u.is_active, u.is_verified, u.email_verified, u.created_at, u.last_login,
        COUNT(DISTINCT c.id) as owned_companies,
        COUNT(DISTINCT e.id) as employee_of_companies
      FROM users u
      LEFT JOIN companies c ON u.id = c.owner_id AND c.is_active = TRUE
      LEFT JOIN employees e ON u.id = e.user_id AND e.is_active = TRUE
      WHERE 1=1
    `;
    
    const params = [];

    if (search) {
      query += ` AND (u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    if (role) {
      query += ` AND u.role = ?`;
      params.push(role);
    }

    if (isActive !== undefined) {
      query += ` AND u.is_active = ?`;
      params.push(isActive === 'true');
    }

    if (isVerified !== undefined) {
      query += ` AND u.is_verified = ?`;
      params.push(isVerified === 'true');
    }

    query += ` GROUP BY u.id`;

    // Validate sort parameters
    const allowedSortFields = ['created_at', 'first_name', 'last_name', 'email', 'last_login'];
    const allowedSortOrders = ['ASC', 'DESC'];
    
    const validSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
    const validSortOrder = allowedSortOrders.includes(sortOrder.toUpperCase()) ? sortOrder.toUpperCase() : 'DESC';

    query += ` ORDER BY u.${validSortBy} ${validSortOrder}`;
    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const users = await db.all(query, params);

    // Get total count for pagination
    let countQuery = `SELECT COUNT(DISTINCT u.id) as total FROM users u WHERE 1=1`;
    const countParams = [];

    if (search) {
      countQuery += ` AND (u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ?)`;
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm);
    }

    if (role) {
      countQuery += ` AND u.role = ?`;
      countParams.push(role);
    }

    if (isActive !== undefined) {
      countQuery += ` AND u.is_active = ?`;
      countParams.push(isActive === 'true');
    }

    if (isVerified !== undefined) {
      countQuery += ` AND u.is_verified = ?`;
      countParams.push(isVerified === 'true');
    }

    const totalResult = await db.get(countQuery, countParams);

    res.json({
      users,
      pagination: {
        total: totalResult.total,
        limit: parseInt(limit),
        offset: parseInt(offset),
        hasMore: totalResult.total > parseInt(offset) + parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Get admin users error:', error);
    res.status(500).json({ message: 'Failed to get users' });
  }
});

// Update user status
router.put('/users/:userId/status', [
  body('isActive').isBoolean().withMessage('isActive must be boolean'),
  body('isVerified').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { userId } = req.params;
    const { isActive, isVerified, reason } = req.body;

    // Don't allow deactivating super admins
    const user = await db.get('SELECT role FROM users WHERE id = ?', [userId]);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.role === 'super_admin' && isActive === false) {
      return res.status(400).json({ message: 'Cannot deactivate super admin users' });
    }

    await db.run(`
      UPDATE users SET
        is_active = ?,
        is_verified = COALESCE(?, is_verified),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [isActive, isVerified, userId]);

    // Log admin action
    await db.run(`
      INSERT INTO notifications (user_id, type, title, message, data)
      VALUES (?, ?, ?, ?, ?)
    `, [
      userId, 'admin_action', 'Account Status Updated',
      `Your account status has been updated by an administrator. ${reason || ''}`,
      JSON.stringify({ action: 'status_update', adminId: req.user.id, reason })
    ]);

    res.json({ message: 'User status updated successfully' });

  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({ message: 'Failed to update user status' });
  }
});

// Get all companies
router.get('/companies', async (req, res) => {
  try {
    const { 
      search, isActive, isVerified, subscriptionPlan,
      limit = 20, offset = 0, sortBy = 'created_at', sortOrder = 'DESC'
    } = req.query;

    let query = `
      SELECT 
        c.*, 
        u.first_name as owner_first_name, u.last_name as owner_last_name,
        u.email as owner_email,
        COUNT(DISTINCT e.id) as employee_count,
        COUNT(DISTINCT bl.id) as business_listings_count
      FROM companies c
      JOIN users u ON c.owner_id = u.id
      LEFT JOIN employees e ON c.id = e.company_id AND e.is_active = TRUE
      LEFT JOIN business_listings bl ON c.id = bl.company_id AND bl.is_active = TRUE
      WHERE 1=1
    `;
    
    const params = [];

    if (search) {
      query += ` AND (c.name LIKE ? OR c.description LIKE ? OR u.email LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    if (isActive !== undefined) {
      query += ` AND c.is_active = ?`;
      params.push(isActive === 'true');
    }

    if (isVerified !== undefined) {
      query += ` AND c.is_verified = ?`;
      params.push(isVerified === 'true');
    }

    if (subscriptionPlan) {
      query += ` AND c.subscription_plan = ?`;
      params.push(subscriptionPlan);
    }

    query += ` GROUP BY c.id`;

    // Validate sort parameters
    const allowedSortFields = ['created_at', 'name', 'subscription_plan'];
    const validSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
    const validSortOrder = ['ASC', 'DESC'].includes(sortOrder.toUpperCase()) ? sortOrder.toUpperCase() : 'DESC';

    query += ` ORDER BY c.${validSortBy} ${validSortOrder}`;
    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const companies = await db.all(query, params);

    res.json({ companies });

  } catch (error) {
    console.error('Get admin companies error:', error);
    res.status(500).json({ message: 'Failed to get companies' });
  }
});

// Update company verification status
router.put('/companies/:companyId/verify', [
  body('isVerified').isBoolean().withMessage('isVerified must be boolean')
], async (req, res) => {
  try {
    const { companyId } = req.params;
    const { isVerified, reason } = req.body;

    await db.run(`
      UPDATE companies SET
        is_verified = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [isVerified, companyId]);

    // Notify company owner
    const company = await db.get('SELECT owner_id, name FROM companies WHERE id = ?', [companyId]);
    if (company) {
      await db.run(`
        INSERT INTO notifications (user_id, type, title, message, data)
        VALUES (?, ?, ?, ?, ?)
      `, [
        company.owner_id, 'company_verification', 
        `Company ${isVerified ? 'Verified' : 'Verification Removed'}`,
        `Your company "${company.name}" has been ${isVerified ? 'verified' : 'unverified'} by an administrator. ${reason || ''}`,
        JSON.stringify({ action: 'verification_update', companyId, adminId: req.user.id, reason })
      ]);
    }

    res.json({ message: 'Company verification status updated successfully' });

  } catch (error) {
    console.error('Update company verification error:', error);
    res.status(500).json({ message: 'Failed to update company verification' });
  }
});

// Get content moderation queue
router.get('/moderation/posts', async (req, res) => {
  try {
    const { limit = 20, offset = 0 } = req.query;

    // Get posts that might need moderation (reported, high engagement, etc.)
    const posts = await db.all(`
      SELECT 
        p.*,
        u.first_name, u.last_name, u.email, u.profile_picture,
        c.name as company_name
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN companies c ON p.company_id = c.id
      WHERE p.is_active = TRUE
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?
    `, [parseInt(limit), parseInt(offset)]);

    // Parse media URLs
    posts.forEach(post => {
      post.media_urls = post.media_urls ? JSON.parse(post.media_urls) : [];
    });

    res.json({ posts });

  } catch (error) {
    console.error('Get moderation posts error:', error);
    res.status(500).json({ message: 'Failed to get posts for moderation' });
  }
});

// Moderate post
router.put('/moderation/posts/:postId', [
  body('action').isIn(['approve', 'remove', 'flag']).withMessage('Invalid action')
], async (req, res) => {
  try {
    const { postId } = req.params;
    const { action, reason } = req.body;

    const post = await db.get('SELECT user_id FROM posts WHERE id = ?', [postId]);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    if (action === 'remove') {
      await db.run(
        'UPDATE posts SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [postId]
      );

      // Notify user
      await db.run(`
        INSERT INTO notifications (user_id, type, title, message, data)
        VALUES (?, ?, ?, ?, ?)
      `, [
        post.user_id, 'post_moderated', 'Post Removed',
        `Your post has been removed by a moderator. ${reason || ''}`,
        JSON.stringify({ action: 'post_removed', postId, adminId: req.user.id, reason })
      ]);
    }

    res.json({ message: `Post ${action}d successfully` });

  } catch (error) {
    console.error('Moderate post error:', error);
    res.status(500).json({ message: 'Failed to moderate post' });
  }
});

// Get business listings for moderation
router.get('/moderation/listings', async (req, res) => {
  try {
    const { limit = 20, offset = 0 } = req.query;

    const listings = await db.all(`
      SELECT 
        bl.*,
        c.name, c.owner_id,
        u.first_name as owner_first_name, u.last_name as owner_last_name,
        u.email as owner_email
      FROM business_listings bl
      JOIN companies c ON bl.company_id = c.id
      JOIN users u ON c.owner_id = u.id
      WHERE bl.is_active = TRUE
      ORDER BY bl.created_at DESC
      LIMIT ? OFFSET ?
    `, [parseInt(limit), parseInt(offset)]);

    // Parse JSON fields
    listings.forEach(listing => {
      listing.services = listing.services ? JSON.parse(listing.services) : [];
      listing.business_hours = listing.business_hours ? JSON.parse(listing.business_hours) : {};
    });

    res.json({ listings });

  } catch (error) {
    console.error('Get moderation listings error:', error);
    res.status(500).json({ message: 'Failed to get listings for moderation' });
  }
});

// Moderate business listing
router.put('/moderation/listings/:listingId', [
  body('action').isIn(['verify', 'feature', 'remove']).withMessage('Invalid action')
], async (req, res) => {
  try {
    const { listingId } = req.params;
    const { action, reason } = req.body;

    const listing = await db.get(`
      SELECT bl.company_id, c.owner_id 
      FROM business_listings bl
      JOIN companies c ON bl.company_id = c.id
      WHERE bl.id = ?
    `, [listingId]);

    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    let updateQuery = '';
    let notificationMessage = '';

    switch (action) {
      case 'verify':
        updateQuery = 'UPDATE business_listings SET is_verified = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = ?';
        notificationMessage = `Your business listing has been verified by an administrator. ${reason || ''}`;
        break;
      case 'feature':
        updateQuery = 'UPDATE business_listings SET is_featured = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = ?';
        notificationMessage = `Your business listing has been featured by an administrator. ${reason || ''}`;
        break;
      case 'remove':
        updateQuery = 'UPDATE business_listings SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = ?';
        notificationMessage = `Your business listing has been removed by an administrator. ${reason || ''}`;
        break;
    }

    await db.run(updateQuery, [listingId]);

    // Notify business owner
    await db.run(`
      INSERT INTO notifications (user_id, type, title, message, data)
      VALUES (?, ?, ?, ?, ?)
    `, [
      listing.owner_id, 'listing_moderated', `Business Listing ${action}d`,
      notificationMessage,
      JSON.stringify({ action: `listing_${action}d`, listingId, adminId: req.user.id, reason })
    ]);

    res.json({ message: `Listing ${action}d successfully` });

  } catch (error) {
    console.error('Moderate listing error:', error);
    res.status(500).json({ message: 'Failed to moderate listing' });
  }
});

// Get system statistics
router.get('/stats', async (req, res) => {
  try {
    const { period = '30' } = req.query; // days

    const stats = await Promise.all([
      // Growth metrics
      db.all(`
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as new_users
        FROM users
        WHERE created_at >= DATE('now', '-${period} days')
        GROUP BY DATE(created_at)
        ORDER BY date ASC
      `),

      db.all(`
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as new_companies
        FROM companies
        WHERE created_at >= DATE('now', '-${period} days')
        GROUP BY DATE(created_at)
        ORDER BY date ASC
      `),

      // Activity metrics
      db.all(`
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as new_posts
        FROM posts
        WHERE created_at >= DATE('now', '-${period} days')
        GROUP BY DATE(created_at)
        ORDER BY date ASC
      `),

      // Engagement metrics
      db.all(`
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as new_connections
        FROM connections
        WHERE status = 'accepted' AND created_at >= DATE('now', '-${period} days')
        GROUP BY DATE(created_at)
        ORDER BY date ASC
      `)
    ]);

    const [userGrowth, companyGrowth, postActivity, connectionActivity] = stats;

    res.json({
      userGrowth,
      companyGrowth,
      postActivity,
      connectionActivity
    });

  } catch (error) {
    console.error('Get admin stats error:', error);
    res.status(500).json({ message: 'Failed to get admin statistics' });
  }
});

// Send system-wide announcement
router.post('/announcements', [
  body('title').trim().isLength({ min: 1, max: 200 }).withMessage('Title is required'),
  body('message').trim().isLength({ min: 1, max: 1000 }).withMessage('Message is required'),
  body('targetRole').optional().isIn(['individual', 'business_owner', 'employee', 'all'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { title, message, targetRole = 'all' } = req.body;

    // Get target users
    let userQuery = 'SELECT id FROM users WHERE is_active = TRUE';
    const params = [];

    if (targetRole !== 'all') {
      userQuery += ' AND role = ?';
      params.push(targetRole);
    }

    const users = await db.all(userQuery, params);

    // Send notification to all target users
    for (const user of users) {
      await db.run(`
        INSERT INTO notifications (user_id, type, title, message, data)
        VALUES (?, ?, ?, ?, ?)
      `, [
        user.id, 'system_announcement', title, message,
        JSON.stringify({ adminId: req.user.id, targetRole })
      ]);
    }

    res.json({ 
      message: 'Announcement sent successfully',
      recipientCount: users.length 
    });

  } catch (error) {
    console.error('Send announcement error:', error);
    res.status(500).json({ message: 'Failed to send announcement' });
  }
});

module.exports = router;