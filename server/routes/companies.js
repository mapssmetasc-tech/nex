const express = require('express');
const { body, validationResult } = require('express-validator');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { authenticateToken, requireRole, requireCompanyAccess } = require('../middleware/auth');

const router = express.Router();
const dbPath = path.join(__dirname, '../database/database.sqlite');
const db = new sqlite3.Database(dbPath);

// Get all companies (with pagination and search)
router.get('/', authenticateToken, (req, res) => {
  const { page = 1, limit = 20, search = '', industry = '', verified = '' } = req.query;
  const offset = (page - 1) * limit;

  let query = `
    SELECT c.*, u.email as owner_email, u.profile_data as owner_profile,
     (SELECT COUNT(*) FROM employees e WHERE e.company_id = c.id) as employee_count
    FROM companies c
    JOIN users u ON c.owner_id = u.id
    WHERE 1=1
  `;
  let params = [];

  if (search) {
    query += ` AND (c.name LIKE ? OR c.description LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`);
  }

  if (industry) {
    query += ` AND c.industry = ?`;
    params.push(industry);
  }

  if (verified !== '') {
    query += ` AND c.verified = ?`;
    params.push(verified === 'true');
  }

  query += ` ORDER BY c.created_at DESC LIMIT ? OFFSET ?`;
  params.push(parseInt(limit), offset);

  db.all(query, params, (err, companies) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM companies c WHERE 1=1';
    let countParams = [];

    if (search) {
      countQuery += ` AND (c.name LIKE ? OR c.description LIKE ?)`;
      countParams.push(`%${search}%`, `%${search}%`);
    }

    if (industry) {
      countQuery += ` AND c.industry = ?`;
      countParams.push(industry);
    }

    if (verified !== '') {
      countQuery += ` AND c.verified = ?`;
      countParams.push(verified === 'true');
    }

    db.get(countQuery, countParams, (err, countResult) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json({
        companies: companies.map(company => ({
          ...company,
          ownerProfile: JSON.parse(company.owner_profile || '{}')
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

// Get company by ID
router.get('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  db.get(
    `SELECT c.*, u.email as owner_email, u.profile_data as owner_profile,
     (SELECT COUNT(*) FROM employees e WHERE e.company_id = c.id) as employee_count
     FROM companies c
     JOIN users u ON c.owner_id = u.id
     WHERE c.id = ?`,
    [id],
    (err, company) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!company) {
        return res.status(404).json({ error: 'Company not found' });
      }

      res.json({
        ...company,
        ownerProfile: JSON.parse(company.owner_profile || '{}')
      });
    }
  );
});

// Create new company
router.post('/', authenticateToken, [
  body('name').notEmpty().trim(),
  body('description').optional().trim(),
  body('industry').optional().trim(),
  body('location').optional().trim(),
  body('website').optional().isURL(),
  body('phone').optional().trim(),
  body('email').optional().isEmail()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { name, description, industry, location, website, phone, email } = req.body;

  db.run(
    `INSERT INTO companies (owner_id, name, description, industry, location, website, phone, email) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.user.id, name, description, industry, location, website, phone, email],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to create company' });
      }

      res.status(201).json({
        message: 'Company created successfully',
        company: {
          id: this.lastID,
          owner_id: req.user.id,
          name,
          description,
          industry,
          location,
          website,
          phone,
          email,
          verified: false,
          created_at: new Date().toISOString()
        }
      });
    }
  );
});

// Update company
router.put('/:id', authenticateToken, requireCompanyAccess, [
  body('name').optional().notEmpty().trim(),
  body('description').optional().trim(),
  body('industry').optional().trim(),
  body('location').optional().trim(),
  body('website').optional().isURL(),
  body('phone').optional().trim(),
  body('email').optional().isEmail()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const updates = req.body;

  // Build dynamic update query
  const updateFields = [];
  const values = [];

  Object.keys(updates).forEach(key => {
    if (updates[key] !== undefined) {
      updateFields.push(`${key} = ?`);
      values.push(updates[key]);
    }
  });

  if (updateFields.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  values.push(id);

  db.run(
    `UPDATE companies SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    values,
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to update company' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Company not found' });
      }

      res.json({ message: 'Company updated successfully' });
    }
  );
});

// Delete company
router.delete('/:id', authenticateToken, requireCompanyAccess, (req, res) => {
  const { id } = req.params;

  db.run('DELETE FROM companies WHERE id = ?', [id], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Failed to delete company' });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: 'Company not found' });
    }

    res.json({ message: 'Company deleted successfully' });
  });
});

// Verify company (super admin only)
router.post('/:id/verify', authenticateToken, requireRole(['super_admin']), (req, res) => {
  const { id } = req.params;

  db.run(
    'UPDATE companies SET verified = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to verify company' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Company not found' });
      }

      res.json({ message: 'Company verified successfully' });
    }
  );
});

// Get company employees
router.get('/:id/employees', authenticateToken, requireCompanyAccess, (req, res) => {
  const { id } = req.params;

  db.all(
    `SELECT e.*, u.email as user_email, u.profile_data as user_profile
     FROM employees e
     LEFT JOIN users u ON e.user_id = u.id
     WHERE e.company_id = ?
     ORDER BY e.created_at DESC`,
    [id],
    (err, employees) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json(employees.map(employee => ({
        ...employee,
        userProfile: employee.user_profile ? JSON.parse(employee.user_profile) : null
      })));
    }
  );
});

// Get company projects
router.get('/:id/projects', authenticateToken, requireCompanyAccess, (req, res) => {
  const { id } = req.params;
  const { status = '' } = req.query;

  let query = `
    SELECT p.*, 
     (SELECT COUNT(*) FROM project_tasks pt WHERE pt.project_id = p.id) as task_count,
     (SELECT COUNT(*) FROM project_tasks pt WHERE pt.project_id = p.id AND pt.status = 'completed') as completed_tasks
    FROM projects p
    WHERE p.company_id = ?
  `;
  let params = [id];

  if (status) {
    query += ` AND p.status = ?`;
    params.push(status);
  }

  query += ` ORDER BY p.created_at DESC`;

  db.all(query, params, (err, projects) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    res.json(projects);
  });
});

// Get company statistics
router.get('/:id/stats', authenticateToken, requireCompanyAccess, (req, res) => {
  const { id } = req.params;

  const stats = {};

  // Get employee count
  db.get(
    'SELECT COUNT(*) as count FROM employees WHERE company_id = ? AND status = "active"',
    [id],
    (err, result) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      stats.employees = result.count;

      // Get projects count
      db.get(
        'SELECT COUNT(*) as count FROM projects WHERE company_id = ?',
        [id],
        (err, result) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }
          stats.projects = result.count;

          // Get active projects count
          db.get(
            'SELECT COUNT(*) as count FROM projects WHERE company_id = ? AND status = "active"',
            [id],
            (err, result) => {
              if (err) {
                return res.status(500).json({ error: 'Database error' });
              }
              stats.activeProjects = result.count;

              // Get total revenue
              db.get(
                'SELECT COALESCE(SUM(total_amount), 0) as total FROM invoices WHERE company_id = ? AND status = "paid"',
                [id],
                (err, result) => {
                  if (err) {
                    return res.status(500).json({ error: 'Database error' });
                  }
                  stats.totalRevenue = result.total;

                  res.json(stats);
                }
              );
            }
          );
        }
      );
    }
  );
});

module.exports = router;