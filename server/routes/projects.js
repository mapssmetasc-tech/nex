const express = require('express');
const { body, validationResult } = require('express-validator');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { authenticateToken, requireCompanyAccess } = require('../middleware/auth');

const router = express.Router();
const dbPath = path.join(__dirname, '../database/database.sqlite');
const db = new sqlite3.Database(dbPath);

// Get projects
router.get('/', authenticateToken, (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    search = '', 
    status = '', 
    companyId = '',
    priority = ''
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

        getProjects();
      }
    );
  } else {
    getProjects();
  }

  function getProjects() {
    let query = `
      SELECT p.*, c.name as company_name,
       (SELECT COUNT(*) FROM project_tasks pt WHERE pt.project_id = p.id) as task_count,
       (SELECT COUNT(*) FROM project_tasks pt WHERE pt.project_id = p.id AND pt.status = 'completed') as completed_tasks
      FROM projects p
      JOIN companies c ON p.company_id = c.id
      WHERE 1=1
    `;
    let params = [];

    if (companyId) {
      query += ` AND p.company_id = ?`;
      params.push(companyId);
    } else {
      // Get projects for all companies user has access to
      query += ` AND p.company_id IN (
        SELECT id FROM companies WHERE owner_id = ?
        UNION
        SELECT company_id FROM employees WHERE user_id = ? AND status = "active"
      )`;
      params.push(req.user.id, req.user.id);
    }

    if (search) {
      query += ` AND (p.name LIKE ? OR p.description LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }

    if (status) {
      query += ` AND p.status = ?`;
      params.push(status);
    }

    if (priority) {
      query += ` AND p.priority = ?`;
      params.push(priority);
    }

    query += ` ORDER BY p.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    db.all(query, params, (err, projects) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Get total count
      let countQuery = `
        SELECT COUNT(*) as total 
        FROM projects p
        WHERE 1=1
      `;
      let countParams = [];

      if (companyId) {
        countQuery += ` AND p.company_id = ?`;
        countParams.push(companyId);
      } else {
        countQuery += ` AND p.company_id IN (
          SELECT id FROM companies WHERE owner_id = ?
          UNION
          SELECT company_id FROM employees WHERE user_id = ? AND status = "active"
        )`;
        countParams.push(req.user.id, req.user.id);
      }

      if (search) {
        countQuery += ` AND (p.name LIKE ? OR p.description LIKE ?)`;
        countParams.push(`%${search}%`, `%${search}%`);
      }

      if (status) {
        countQuery += ` AND p.status = ?`;
        countParams.push(status);
      }

      if (priority) {
        countQuery += ` AND p.priority = ?`;
        countParams.push(priority);
      }

      db.get(countQuery, countParams, (err, countResult) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        res.json({
          projects,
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

// Get project by ID
router.get('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  db.get(
    `SELECT p.*, c.name as company_name
     FROM projects p
     JOIN companies c ON p.company_id = c.id
     WHERE p.id = ?`,
    [id],
    (err, project) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!project) {
        return res.status(404).json({ error: 'Project not found' });
      }

      // Check if user has access to this project's company
      db.get(
        'SELECT id FROM companies WHERE id = ? AND (owner_id = ? OR id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))',
        [project.company_id, req.user.id, req.user.id],
        (err, company) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          if (!company) {
            return res.status(403).json({ error: 'Access denied to this project' });
          }

          res.json(project);
        }
      );
    }
  );
});

// Create new project
router.post('/', authenticateToken, [
  body('companyId').isInt(),
  body('name').notEmpty().trim(),
  body('description').optional().trim(),
  body('status').optional().isIn(['planning', 'active', 'on_hold', 'completed', 'cancelled']),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  body('startDate').optional().isISO8601(),
  body('endDate').optional().isISO8601(),
  body('budget').optional().isFloat({ min: 0 }),
  body('progress').optional().isInt({ min: 0, max: 100 })
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const {
    companyId,
    name,
    description,
    status = 'planning',
    priority = 'medium',
    startDate,
    endDate,
    budget,
    progress = 0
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

      // Create project
      db.run(
        `INSERT INTO projects (company_id, name, description, status, priority, start_date, end_date, budget, progress) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [companyId, name, description, status, priority, startDate, endDate, budget, progress],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to create project' });
          }

          res.status(201).json({
            message: 'Project created successfully',
            projectId: this.lastID
          });
        }
      );
    }
  );
});

// Update project
router.put('/:id', authenticateToken, [
  body('name').optional().notEmpty().trim(),
  body('description').optional().trim(),
  body('status').optional().isIn(['planning', 'active', 'on_hold', 'completed', 'cancelled']),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  body('startDate').optional().isISO8601(),
  body('endDate').optional().isISO8601(),
  body('budget').optional().isFloat({ min: 0 }),
  body('progress').optional().isInt({ min: 0, max: 100 })
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const updates = req.body;

  // Check if user has access to this project
  db.get(
    `SELECT p.company_id FROM projects p
     JOIN companies c ON p.company_id = c.id
     WHERE p.id = ? AND (c.owner_id = ? OR p.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, project) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!project) {
        return res.status(404).json({ error: 'Project not found or access denied' });
      }

      // Build dynamic update query
      const updateFields = [];
      const values = [];

      Object.keys(updates).forEach(key => {
        if (updates[key] !== undefined) {
          if (key === 'startDate' || key === 'endDate') {
            updateFields.push(`${key.replace(/([A-Z])/g, '_$1').toLowerCase()} = ?`);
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
        `UPDATE projects SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        values,
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to update project' });
          }

          if (this.changes === 0) {
            return res.status(404).json({ error: 'Project not found' });
          }

          res.json({ message: 'Project updated successfully' });
        }
      );
    }
  );
});

// Delete project
router.delete('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user has access to this project
  db.get(
    `SELECT p.company_id FROM projects p
     JOIN companies c ON p.company_id = c.id
     WHERE p.id = ? AND (c.owner_id = ? OR p.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, project) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!project) {
        return res.status(404).json({ error: 'Project not found or access denied' });
      }

      db.run('DELETE FROM projects WHERE id = ?', [id], function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to delete project' });
        }

        if (this.changes === 0) {
          return res.status(404).json({ error: 'Project not found' });
        }

        res.json({ message: 'Project deleted successfully' });
      });
    }
  );
});

// Get project tasks
router.get('/:id/tasks', authenticateToken, (req, res) => {
  const { id } = req.params;
  const { status = '' } = req.query;

  // Check if user has access to this project
  db.get(
    `SELECT p.company_id FROM projects p
     JOIN companies c ON p.company_id = c.id
     WHERE p.id = ? AND (c.owner_id = ? OR p.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, project) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!project) {
        return res.status(404).json({ error: 'Project not found or access denied' });
      }

      let query = `
        SELECT pt.*, e.name as assigned_to_name, e.email as assigned_to_email
        FROM project_tasks pt
        LEFT JOIN employees e ON pt.assigned_to = e.id
        WHERE pt.project_id = ?
      `;
      let params = [id];

      if (status) {
        query += ` AND pt.status = ?`;
        params.push(status);
      }

      query += ` ORDER BY pt.created_at DESC`;

      db.all(query, params, (err, tasks) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        res.json(tasks);
      });
    }
  );
});

// Create project task
router.post('/:id/tasks', authenticateToken, [
  body('title').notEmpty().trim(),
  body('description').optional().trim(),
  body('assignedTo').optional().isInt(),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  body('dueDate').optional().isISO8601()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { title, description, assignedTo, priority = 'medium', dueDate } = req.body;

  // Check if user has access to this project
  db.get(
    `SELECT p.company_id FROM projects p
     JOIN companies c ON p.company_id = c.id
     WHERE p.id = ? AND (c.owner_id = ? OR p.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, project) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!project) {
        return res.status(404).json({ error: 'Project not found or access denied' });
      }

      // Create task
      db.run(
        `INSERT INTO project_tasks (project_id, assigned_to, title, description, priority, due_date) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, assignedTo, title, description, priority, dueDate],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to create task' });
          }

          res.status(201).json({
            message: 'Task created successfully',
            taskId: this.lastID
          });
        }
      );
    }
  );
});

module.exports = router;