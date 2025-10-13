const express = require('express');
const db = require('../config/database');
const { requireCompanyAccess, requirePermission, requireRole } = require('../middleware/auth');

const router = express.Router();

// Get company analytics dashboard
router.get('/:companyId/dashboard', requireCompanyAccess, requirePermission('view_analytics'), async (req, res) => {
  try {
    const { companyId } = req.params;
    const { period = '30' } = req.query; // days

    // Key metrics
    const metrics = await Promise.all([
      // Total employees
      db.get(`
        SELECT COUNT(*) as count FROM employees 
        WHERE company_id = ? AND is_active = TRUE
      `, [companyId]),

      // Total projects
      db.get(`
        SELECT 
          COUNT(*) as total,
          COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
          COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as in_progress
        FROM projects WHERE company_id = ?
      `, [companyId]),

      // Total revenue (paid invoices)
      db.get(`
        SELECT 
          COALESCE(SUM(total_amount), 0) as total_revenue,
          COUNT(*) as paid_invoices
        FROM invoices 
        WHERE company_id = ? AND status = 'paid'
      `, [companyId]),

      // CRM contacts
      db.get(`
        SELECT 
          COUNT(*) as total_contacts,
          COUNT(CASE WHEN status = 'customer' THEN 1 END) as customers,
          COUNT(CASE WHEN status = 'lead' THEN 1 END) as leads
        FROM crm_contacts WHERE company_id = ?
      `, [companyId])
    ]);

    const [employeeCount, projectStats, revenueStats, crmStats] = metrics;

    // Recent activity (last 30 days)
    const recentActivity = await db.all(`
      SELECT 
        'project' as type, name as title, created_at, 'created' as action
      FROM projects 
      WHERE company_id = ? AND created_at >= DATE('now', '-${period} days')
      
      UNION ALL
      
      SELECT 
        'invoice' as type, invoice_number as title, created_at, 'created' as action
      FROM invoices 
      WHERE company_id = ? AND created_at >= DATE('now', '-${period} days')
      
      UNION ALL
      
      SELECT 
        'contact' as type, (first_name || ' ' || last_name) as title, created_at, 'added' as action
      FROM crm_contacts 
      WHERE company_id = ? AND created_at >= DATE('now', '-${period} days')
      
      ORDER BY created_at DESC LIMIT 10
    `, [companyId, companyId, companyId]);

    // Revenue trend (last 12 months)
    const revenueTrend = await db.all(`
      SELECT 
        strftime('%Y-%m', paid_date) as month,
        COALESCE(SUM(total_amount), 0) as revenue,
        COUNT(*) as invoice_count
      FROM invoices
      WHERE company_id = ? AND status = 'paid' 
        AND paid_date >= DATE('now', '-12 months')
      GROUP BY strftime('%Y-%m', paid_date)
      ORDER BY month ASC
    `, [companyId]);

    // Project completion rate over time
    const projectTrend = await db.all(`
      SELECT 
        strftime('%Y-%m', created_at) as month,
        COUNT(*) as total_projects,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_projects
      FROM projects
      WHERE company_id = ? AND created_at >= DATE('now', '-12 months')
      GROUP BY strftime('%Y-%m', created_at)
      ORDER BY month ASC
    `, [companyId]);

    res.json({
      metrics: {
        employees: employeeCount.count,
        projects: projectStats,
        revenue: revenueStats,
        crm: crmStats
      },
      recentActivity,
      revenueTrend,
      projectTrend
    });

  } catch (error) {
    console.error('Get analytics dashboard error:', error);
    res.status(500).json({ message: 'Failed to get analytics dashboard' });
  }
});

// Get social network analytics
router.get('/social/:userId?', async (req, res) => {
  try {
    const userId = req.params.userId || req.user.id;

    // Verify user can access these analytics
    if (userId != req.user.id && req.user.role !== 'super_admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Post analytics
    const postAnalytics = await db.all(`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as post_count,
        SUM(likes_count) as total_likes,
        SUM(comments_count) as total_comments,
        SUM(shares_count) as total_shares
      FROM posts
      WHERE user_id = ? AND created_at >= DATE('now', '-30 days')
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `, [userId]);

    // Connection growth
    const connectionGrowth = await db.all(`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as new_connections
      FROM connections
      WHERE (requester_id = ? OR receiver_id = ?) 
        AND status = 'accepted'
        AND created_at >= DATE('now', '-30 days')
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `, [userId, userId]);

    // Profile views (mock data - would need actual tracking)
    const profileViews = await db.get(`
      SELECT COUNT(*) * 3 as views FROM connections 
      WHERE (requester_id = ? OR receiver_id = ?) AND status = 'accepted'
    `, [userId, userId]);

    // Top performing posts
    const topPosts = await db.all(`
      SELECT 
        id, content, likes_count, comments_count, shares_count, created_at,
        (likes_count + comments_count * 2 + shares_count * 3) as engagement_score
      FROM posts
      WHERE user_id = ? AND created_at >= DATE('now', '-30 days')
      ORDER BY engagement_score DESC
      LIMIT 5
    `, [userId]);

    res.json({
      postAnalytics,
      connectionGrowth,
      profileViews: profileViews.views,
      topPosts
    });

  } catch (error) {
    console.error('Get social analytics error:', error);
    res.status(500).json({ message: 'Failed to get social analytics' });
  }
});

// Get business listing analytics
router.get('/business/:listingId', async (req, res) => {
  try {
    const { listingId } = req.params;

    // Verify user has access to this listing
    const listing = await db.get(`
      SELECT bl.id, c.owner_id, c.id as company_id
      FROM business_listings bl
      JOIN companies c ON bl.company_id = c.id
      WHERE bl.id = ?
    `, [listingId]);

    if (!listing) {
      return res.status(404).json({ message: 'Business listing not found' });
    }

    // Check access
    const hasAccess = listing.owner_id === req.user.id || await db.get(`
      SELECT id FROM employees 
      WHERE company_id = ? AND user_id = ? AND is_active = TRUE
    `, [listing.company_id, req.user.id]);

    if (!hasAccess && req.user.role !== 'super_admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Views over time (mock data - would need actual tracking)
    const viewsOverTime = await db.all(`
      SELECT 
        DATE('now', '-' || (ROW_NUMBER() OVER (ORDER BY id) - 1) || ' days') as date,
        CAST(RANDOM() * 50 + 10 AS INTEGER) as views
      FROM (SELECT 1 as id UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5 
            UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9 UNION SELECT 10
            UNION SELECT 11 UNION SELECT 12 UNION SELECT 13 UNION SELECT 14 UNION SELECT 15
            UNION SELECT 16 UNION SELECT 17 UNION SELECT 18 UNION SELECT 19 UNION SELECT 20
            UNION SELECT 21 UNION SELECT 22 UNION SELECT 23 UNION SELECT 24 UNION SELECT 25
            UNION SELECT 26 UNION SELECT 27 UNION SELECT 28 UNION SELECT 29 UNION SELECT 30)
      ORDER BY date ASC
    `);

    // Review analytics
    const reviewAnalytics = await db.all(`
      SELECT 
        rating,
        COUNT(*) as count
      FROM business_reviews
      WHERE business_listing_id = ?
      GROUP BY rating
      ORDER BY rating ASC
    `, [listingId]);

    // Recent reviews
    const recentReviews = await db.all(`
      SELECT 
        br.rating, br.review_text, br.created_at,
        u.first_name, u.last_name
      FROM business_reviews br
      JOIN users u ON br.user_id = u.id
      WHERE br.business_listing_id = ?
      ORDER BY br.created_at DESC
      LIMIT 5
    `, [listingId]);

    res.json({
      viewsOverTime,
      reviewAnalytics,
      recentReviews
    });

  } catch (error) {
    console.error('Get business analytics error:', error);
    res.status(500).json({ message: 'Failed to get business analytics' });
  }
});

// Get platform-wide analytics (admin only)
router.get('/platform', requireRole('super_admin'), async (req, res) => {
  try {
    // User growth
    const userGrowth = await db.all(`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as new_users
      FROM users
      WHERE created_at >= DATE('now', '-30 days')
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `);

    // Company growth
    const companyGrowth = await db.all(`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as new_companies
      FROM companies
      WHERE created_at >= DATE('now', '-30 days')
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `);

    // Activity metrics
    const activityMetrics = await Promise.all([
      db.get('SELECT COUNT(*) as count FROM posts WHERE created_at >= DATE("now", "-7 days")'),
      db.get('SELECT COUNT(*) as count FROM connections WHERE created_at >= DATE("now", "-7 days")'),
      db.get('SELECT COUNT(*) as count FROM business_reviews WHERE created_at >= DATE("now", "-7 days")'),
      db.get('SELECT COUNT(*) as count FROM crm_contacts WHERE created_at >= DATE("now", "-7 days")')
    ]);

    const [weeklyPosts, weeklyConnections, weeklyReviews, weeklyContacts] = activityMetrics;

    // Top companies by activity
    const topCompanies = await db.all(`
      SELECT 
        c.name, c.logo,
        COUNT(DISTINCT e.id) as employee_count,
        COUNT(DISTINCT p.id) as project_count,
        COUNT(DISTINCT i.id) as invoice_count
      FROM companies c
      LEFT JOIN employees e ON c.id = e.company_id AND e.is_active = TRUE
      LEFT JOIN projects p ON c.id = p.company_id
      LEFT JOIN invoices i ON c.id = i.company_id
      WHERE c.is_active = TRUE
      GROUP BY c.id, c.name, c.logo
      ORDER BY (employee_count + project_count + invoice_count) DESC
      LIMIT 10
    `);

    // User engagement
    const userEngagement = await db.all(`
      SELECT 
        u.role,
        COUNT(*) as user_count,
        AVG(CASE WHEN u.last_login >= DATE('now', '-7 days') THEN 1 ELSE 0 END) as weekly_active_rate
      FROM users u
      WHERE u.is_active = TRUE
      GROUP BY u.role
    `);

    res.json({
      userGrowth,
      companyGrowth,
      weeklyActivity: {
        posts: weeklyPosts.count,
        connections: weeklyConnections.count,
        reviews: weeklyReviews.count,
        contacts: weeklyContacts.count
      },
      topCompanies,
      userEngagement
    });

  } catch (error) {
    console.error('Get platform analytics error:', error);
    res.status(500).json({ message: 'Failed to get platform analytics' });
  }
});

// Export analytics data
router.get('/:companyId/export', requireCompanyAccess, requirePermission('view_analytics'), async (req, res) => {
  try {
    const { companyId } = req.params;
    const { type = 'summary', format = 'json' } = req.query;

    let data = {};

    switch (type) {
      case 'projects':
        data = await db.all(`
          SELECT 
            p.name, p.status, p.priority, p.start_date, p.end_date,
            p.budget, p.actual_cost, p.progress_percentage,
            pm.first_name as pm_first_name, pm.last_name as pm_last_name
          FROM projects p
          LEFT JOIN employees e ON p.project_manager_id = e.id
          LEFT JOIN users pm ON e.user_id = pm.id
          WHERE p.company_id = ?
          ORDER BY p.created_at DESC
        `, [companyId]);
        break;

      case 'revenue':
        data = await db.all(`
          SELECT 
            i.invoice_number, i.total_amount, i.status, i.issue_date, i.paid_date,
            cc.first_name, cc.last_name, cc.company_name
          FROM invoices i
          LEFT JOIN crm_contacts cc ON i.contact_id = cc.id
          WHERE i.company_id = ?
          ORDER BY i.issue_date DESC
        `, [companyId]);
        break;

      case 'crm':
        data = await db.all(`
          SELECT 
            cc.first_name, cc.last_name, cc.email, cc.phone, cc.company_name,
            cc.status, cc.source, cc.priority, cc.deal_value, cc.created_at
          FROM crm_contacts cc
          WHERE cc.company_id = ?
          ORDER BY cc.created_at DESC
        `, [companyId]);
        break;

      default:
        // Summary report
        const [projects, revenue, contacts, employees] = await Promise.all([
          db.get(`
            SELECT 
              COUNT(*) as total,
              COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
              COALESCE(SUM(budget), 0) as total_budget,
              COALESCE(SUM(actual_cost), 0) as total_cost
            FROM projects WHERE company_id = ?
          `, [companyId]),
          
          db.get(`
            SELECT 
              COUNT(*) as total_invoices,
              COALESCE(SUM(total_amount), 0) as total_revenue,
              COALESCE(SUM(CASE WHEN status = 'paid' THEN total_amount END), 0) as paid_revenue
            FROM invoices WHERE company_id = ?
          `, [companyId]),
          
          db.get(`
            SELECT 
              COUNT(*) as total_contacts,
              COUNT(CASE WHEN status = 'customer' THEN 1 END) as customers
            FROM crm_contacts WHERE company_id = ?
          `, [companyId]),
          
          db.get(`
            SELECT COUNT(*) as total_employees
            FROM employees WHERE company_id = ? AND is_active = TRUE
          `, [companyId])
        ]);

        data = {
          summary: {
            projects,
            revenue,
            contacts,
            employees
          },
          generated_at: new Date().toISOString()
        };
    }

    if (format === 'csv' && Array.isArray(data)) {
      // Convert to CSV
      if (data.length === 0) {
        return res.send('No data available');
      }

      const headers = Object.keys(data[0]).join(',');
      const rows = data.map(row => 
        Object.values(row).map(value => 
          typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value
        ).join(',')
      );

      const csv = [headers, ...rows].join('\n');
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="analytics-${type}-${Date.now()}.csv"`);
      res.send(csv);
    } else {
      res.json(data);
    }

  } catch (error) {
    console.error('Export analytics error:', error);
    res.status(500).json({ message: 'Failed to export analytics data' });
  }
});

module.exports = router;