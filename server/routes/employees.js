const express = require('express');
const { body, validationResult } = require('express-validator');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { authenticateToken, requireCompanyAccess } = require('../middleware/auth');

const router = express.Router();
const dbPath = path.join(__dirname, '../database/database.sqlite');
const db = new sqlite3.Database(dbPath);

// Get employees
router.get('/', authenticateToken, (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    search = '', 
    status = 'active', 
    companyId = '',
    department = ''
  } = req.query;
  const offset = (page - 1) * limit;

  // If companyId is provided, verify access
  if (companyId) {
    // Check if user has access to this company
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

        getEmployees();
      }
    );
  } else {
    getEmployees();
  }

  function getEmployees() {
    let query = `
      SELECT e.*, c.name as company_name, u.email as user_email, u.profile_data as user_profile
      FROM employees e
      JOIN companies c ON e.company_id = c.id
      LEFT JOIN users u ON e.user_id = u.id
      WHERE 1=1
    `;
    let params = [];

    if (companyId) {
      query += ` AND e.company_id = ?`;
      params.push(companyId);
    } else {
      // Get employees for all companies user has access to
      query += ` AND e.company_id IN (
        SELECT id FROM companies WHERE owner_id = ?
        UNION
        SELECT company_id FROM employees WHERE user_id = ? AND status = "active"
      )`;
      params.push(req.user.id, req.user.id);
    }

    if (search) {
      query += ` AND (e.name LIKE ? OR e.email LIKE ? OR e.position LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (status) {
      query += ` AND e.status = ?`;
      params.push(status);
    }

    if (department) {
      query += ` AND e.department = ?`;
      params.push(department);
    }

    query += ` ORDER BY e.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    db.all(query, params, (err, employees) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Get total count
      let countQuery = `
        SELECT COUNT(*) as total 
        FROM employees e
        WHERE 1=1
      `;
      let countParams = [];

      if (companyId) {
        countQuery += ` AND e.company_id = ?`;
        countParams.push(companyId);
      } else {
        countQuery += ` AND e.company_id IN (
          SELECT id FROM companies WHERE owner_id = ?
          UNION
          SELECT company_id FROM employees WHERE user_id = ? AND status = "active"
        )`;
        countParams.push(req.user.id, req.user.id);
      }

      if (search) {
        countQuery += ` AND (e.name LIKE ? OR e.email LIKE ? OR e.position LIKE ?)`;
        countParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }

      if (status) {
        countQuery += ` AND e.status = ?`;
        countParams.push(status);
      }

      if (department) {
        countQuery += ` AND e.department = ?`;
        countParams.push(department);
      }

      db.get(countQuery, countParams, (err, countResult) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        res.json({
          employees: employees.map(employee => ({
            ...employee,
            userProfile: employee.user_profile ? JSON.parse(employee.user_profile) : null,
            permissions: JSON.parse(employee.permissions || '[]')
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
  }
});

// Get employee by ID
router.get('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  db.get(
    `SELECT e.*, c.name as company_name, u.email as user_email, u.profile_data as user_profile
     FROM employees e
     JOIN companies c ON e.company_id = c.id
     LEFT JOIN users u ON e.user_id = u.id
     WHERE e.id = ?`,
    [id],
    (err, employee) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!employee) {
        return res.status(404).json({ error: 'Employee not found' });
      }

      // Check if user has access to this employee's company
      db.get(
        'SELECT id FROM companies WHERE id = ? AND (owner_id = ? OR id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))',
        [employee.company_id, req.user.id, req.user.id],
        (err, company) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          if (!company) {
            return res.status(403).json({ error: 'Access denied to this employee' });
          }

          res.json({
            ...employee,
            userProfile: employee.user_profile ? JSON.parse(employee.user_profile) : null,
            permissions: JSON.parse(employee.permissions || '[]')
          });
        }
      );
    }
  );
});

// Create new employee
router.post('/', authenticateToken, [
  body('companyId').isInt(),
  body('name').notEmpty().trim(),
  body('email').optional().isEmail(),
  body('phone').optional().trim(),
  body('position').notEmpty().trim(),
  body('department').optional().trim(),
  body('hireDate').optional().isISO8601(),
  body('salary').optional().isFloat({ min: 0 }),
  body('status').optional().isIn(['active', 'inactive', 'terminated']),
  body('permissions').optional().isArray(),
  body('userId').optional().isInt()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const {
    companyId,
    name,
    email,
    phone,
    position,
    department,
    hireDate,
    salary,
    status = 'active',
    permissions = [],
    userId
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

      // Create employee
      db.run(
        `INSERT INTO employees (company_id, user_id, name, email, phone, position, department, hire_date, salary, status, permissions) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [companyId, userId, name, email, phone, position, department, hireDate, salary, status, JSON.stringify(permissions)],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to create employee' });
          }

          res.status(201).json({
            message: 'Employee created successfully',
            employeeId: this.lastID
          });
        }
      );
    }
  );
});

// Update employee
router.put('/:id', authenticateToken, [
  body('name').optional().notEmpty().trim(),
  body('email').optional().isEmail(),
  body('phone').optional().trim(),
  body('position').optional().notEmpty().trim(),
  body('department').optional().trim(),
  body('hireDate').optional().isISO8601(),
  body('salary').optional().isFloat({ min: 0 }),
  body('status').optional().isIn(['active', 'inactive', 'terminated']),
  body('permissions').optional().isArray()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const updates = req.body;

  // Check if user has access to this employee
  db.get(
    `SELECT e.company_id FROM employees e
     JOIN companies c ON e.company_id = c.id
     WHERE e.id = ? AND (c.owner_id = ? OR e.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, employee) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!employee) {
        return res.status(404).json({ error: 'Employee not found or access denied' });
      }

      // Build dynamic update query
      const updateFields = [];
      const values = [];

      Object.keys(updates).forEach(key => {
        if (updates[key] !== undefined) {
          if (key === 'permissions') {
            updateFields.push(`${key} = ?`);
            values.push(JSON.stringify(updates[key]));
          } else if (key === 'hireDate') {
            updateFields.push(`hire_date = ?`);
            values.push(updates[key]);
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
        `UPDATE employees SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        values,
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to update employee' });
          }

          if (this.changes === 0) {
            return res.status(404).json({ error: 'Employee not found' });
          }

          res.json({ message: 'Employee updated successfully' });
        }
      );
    }
  );
});

// Delete employee
router.delete('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user has access to this employee
  db.get(
    `SELECT e.company_id FROM employees e
     JOIN companies c ON e.company_id = c.id
     WHERE e.id = ? AND (c.owner_id = ? OR e.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, employee) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!employee) {
        return res.status(404).json({ error: 'Employee not found or access denied' });
      }

      db.run('DELETE FROM employees WHERE id = ?', [id], function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to delete employee' });
        }

        if (this.changes === 0) {
          return res.status(404).json({ error: 'Employee not found' });
        }

        res.json({ message: 'Employee deleted successfully' });
      });
    }
  );
});

module.exports = router;