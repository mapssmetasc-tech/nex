const express = require('express');
const { body, validationResult } = require('express-validator');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { authenticateToken, requireCompanyAccess } = require('../middleware/auth');

const router = express.Router();
const dbPath = path.join(__dirname, '../database/database.sqlite');
const db = new sqlite3.Database(dbPath);

// Get website templates
router.get('/templates', (req, res) => {
  const { category = '' } = req.query;

  let query = 'SELECT * FROM website_templates WHERE 1=1';
  let params = [];

  if (category) {
    query += ' AND category = ?';
    params.push(category);
  }

  query += ' ORDER BY created_at DESC';

  db.all(query, params, (err, templates) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    res.json(templates.map(template => ({
      ...template,
      templateData: JSON.parse(template.template_data || '{}')
    })));
  });
});

// Get user's websites
router.get('/', authenticateToken, (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    companyId = '',
    published = ''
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

        getWebsites();
      }
    );
  } else {
    getWebsites();
  }

  function getWebsites() {
    let query = `
      SELECT w.*, c.name as company_name, wt.name as template_name
      FROM user_websites w
      JOIN companies c ON w.company_id = c.id
      LEFT JOIN website_templates wt ON w.template_id = wt.id
      WHERE 1=1
    `;
    let params = [];

    if (companyId) {
      query += ` AND w.company_id = ?`;
      params.push(companyId);
    } else {
      // Get websites for all companies user has access to
      query += ` AND w.company_id IN (
        SELECT id FROM companies WHERE owner_id = ?
        UNION
        SELECT company_id FROM employees WHERE user_id = ? AND status = "active"
      )`;
      params.push(req.user.id, req.user.id);
    }

    if (published !== '') {
      query += ` AND w.is_published = ?`;
      params.push(published === 'true');
    }

    query += ` ORDER BY w.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    db.all(query, params, (err, websites) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Get total count
      let countQuery = `
        SELECT COUNT(*) as total 
        FROM user_websites w
        WHERE 1=1
      `;
      let countParams = [];

      if (companyId) {
        countQuery += ` AND w.company_id = ?`;
        countParams.push(companyId);
      } else {
        countQuery += ` AND w.company_id IN (
          SELECT id FROM companies WHERE owner_id = ?
          UNION
          SELECT company_id FROM employees WHERE user_id = ? AND status = "active"
        )`;
        countParams.push(req.user.id, req.user.id);
      }

      if (published !== '') {
        countQuery += ` AND w.is_published = ?`;
        countParams.push(published === 'true');
      }

      db.get(countQuery, countParams, (err, countResult) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        res.json({
          websites: websites.map(website => ({
            ...website,
            content: JSON.parse(website.content || '{}')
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

// Get website by ID
router.get('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  db.get(
    `SELECT w.*, c.name as company_name, wt.name as template_name, wt.template_data
     FROM user_websites w
     JOIN companies c ON w.company_id = c.id
     LEFT JOIN website_templates wt ON w.template_id = wt.id
     WHERE w.id = ?`,
    [id],
    (err, website) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!website) {
        return res.status(404).json({ error: 'Website not found' });
      }

      // Check if user has access to this website's company
      db.get(
        'SELECT id FROM companies WHERE id = ? AND (owner_id = ? OR id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))',
        [website.company_id, req.user.id, req.user.id],
        (err, company) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          if (!company) {
            return res.status(403).json({ error: 'Access denied to this website' });
          }

          res.json({
            ...website,
            content: JSON.parse(website.content || '{}'),
            templateData: website.template_data ? JSON.parse(website.template_data) : null
          });
        }
      );
    }
  );
});

// Create new website
router.post('/', authenticateToken, [
  body('companyId').isInt(),
  body('templateId').optional().isInt(),
  body('title').notEmpty().trim(),
  body('description').optional().trim(),
  body('domain').optional().trim(),
  body('subdomain').optional().trim(),
  body('content').optional().isObject()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const {
    companyId,
    templateId,
    title,
    description,
    domain,
    subdomain,
    content = {}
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

      // Create website
      db.run(
        `INSERT INTO user_websites (company_id, template_id, domain, subdomain, title, description, content) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [companyId, templateId, title, description, domain, subdomain, JSON.stringify(content)],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to create website' });
          }

          res.status(201).json({
            message: 'Website created successfully',
            websiteId: this.lastID
          });
        }
      );
    }
  );
});

// Update website
router.put('/:id', authenticateToken, [
  body('title').optional().notEmpty().trim(),
  body('description').optional().trim(),
  body('domain').optional().trim(),
  body('subdomain').optional().trim(),
  body('content').optional().isObject(),
  body('isPublished').optional().isBoolean()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const updates = req.body;

  // Check if user has access to this website
  db.get(
    `SELECT w.company_id FROM user_websites w
     JOIN companies c ON w.company_id = c.id
     WHERE w.id = ? AND (c.owner_id = ? OR w.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, website) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!website) {
        return res.status(404).json({ error: 'Website not found or access denied' });
      }

      // Build dynamic update query
      const updateFields = [];
      const values = [];

      Object.keys(updates).forEach(key => {
        if (updates[key] !== undefined) {
          if (key === 'content') {
            updateFields.push(`${key} = ?`);
            values.push(JSON.stringify(updates[key]));
          } else if (key === 'isPublished') {
            updateFields.push(`is_published = ?`);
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
        `UPDATE user_websites SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        values,
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to update website' });
          }

          if (this.changes === 0) {
            return res.status(404).json({ error: 'Website not found' });
          }

          res.json({ message: 'Website updated successfully' });
        }
      );
    }
  );
});

// Delete website
router.delete('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user has access to this website
  db.get(
    `SELECT w.company_id FROM user_websites w
     JOIN companies c ON w.company_id = c.id
     WHERE w.id = ? AND (c.owner_id = ? OR w.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, website) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!website) {
        return res.status(404).json({ error: 'Website not found or access denied' });
      }

      db.run('DELETE FROM user_websites WHERE id = ?', [id], function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to delete website' });
        }

        if (this.changes === 0) {
          return res.status(404).json({ error: 'Website not found' });
        }

        res.json({ message: 'Website deleted successfully' });
      });
    }
  );
});

// Publish website
router.post('/:id/publish', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user has access to this website
  db.get(
    `SELECT w.company_id FROM user_websites w
     JOIN companies c ON w.company_id = c.id
     WHERE w.id = ? AND (c.owner_id = ? OR w.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, website) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!website) {
        return res.status(404).json({ error: 'Website not found or access denied' });
      }

      db.run(
        'UPDATE user_websites SET is_published = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [id],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to publish website' });
          }

          if (this.changes === 0) {
            return res.status(404).json({ error: 'Website not found' });
          }

          res.json({ message: 'Website published successfully' });
        }
      );
    }
  );
});

// Unpublish website
router.post('/:id/unpublish', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user has access to this website
  db.get(
    `SELECT w.company_id FROM user_websites w
     JOIN companies c ON w.company_id = c.id
     WHERE w.id = ? AND (c.owner_id = ? OR w.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, website) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!website) {
        return res.status(404).json({ error: 'Website not found or access denied' });
      }

      db.run(
        'UPDATE user_websites SET is_published = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [id],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to unpublish website' });
          }

          if (this.changes === 0) {
            return res.status(404).json({ error: 'Website not found' });
          }

          res.json({ message: 'Website unpublished successfully' });
        }
      );
    }
  );
});

module.exports = router;