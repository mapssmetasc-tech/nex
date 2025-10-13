const express = require('express');
const { body, validationResult } = require('express-validator');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { authenticateToken, requireCompanyAccess } = require('../middleware/auth');

const router = express.Router();
const dbPath = path.join(__dirname, '../database/database.sqlite');
const db = new sqlite3.Database(dbPath);

// Get CRM contacts
router.get('/contacts', authenticateToken, (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    search = '', 
    status = '', 
    companyId = '',
    source = ''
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

        getContacts();
      }
    );
  } else {
    getContacts();
  }

  function getContacts() {
    let query = `
      SELECT c.*, comp.name as company_name
      FROM crm_contacts c
      LEFT JOIN companies comp ON c.company_id = comp.id
      WHERE 1=1
    `;
    let params = [];

    if (companyId) {
      query += ` AND c.company_id = ?`;
      params.push(companyId);
    } else {
      // Get contacts for all companies user has access to
      query += ` AND c.company_id IN (
        SELECT id FROM companies WHERE owner_id = ?
        UNION
        SELECT company_id FROM employees WHERE user_id = ? AND status = "active"
      )`;
      params.push(req.user.id, req.user.id);
    }

    if (search) {
      query += ` AND (c.name LIKE ? OR c.email LIKE ? OR c.company_name LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (status) {
      query += ` AND c.status = ?`;
      params.push(status);
    }

    if (source) {
      query += ` AND c.source = ?`;
      params.push(source);
    }

    query += ` ORDER BY c.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    db.all(query, params, (err, contacts) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Get total count
      let countQuery = `
        SELECT COUNT(*) as total 
        FROM crm_contacts c
        WHERE 1=1
      `;
      let countParams = [];

      if (companyId) {
        countQuery += ` AND c.company_id = ?`;
        countParams.push(companyId);
      } else {
        countQuery += ` AND c.company_id IN (
          SELECT id FROM companies WHERE owner_id = ?
          UNION
          SELECT company_id FROM employees WHERE user_id = ? AND status = "active"
        )`;
        countParams.push(req.user.id, req.user.id);
      }

      if (search) {
        countQuery += ` AND (c.name LIKE ? OR c.email LIKE ? OR c.company_name LIKE ?)`;
        countParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }

      if (status) {
        countQuery += ` AND c.status = ?`;
        countParams.push(status);
      }

      if (source) {
        countQuery += ` AND c.source = ?`;
        countParams.push(source);
      }

      db.get(countQuery, countParams, (err, countResult) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        res.json({
          contacts: contacts.map(contact => ({
            ...contact,
            tags: JSON.parse(contact.tags || '[]')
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

// Get contact by ID
router.get('/contacts/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  db.get(
    `SELECT c.*, comp.name as company_name
     FROM crm_contacts c
     LEFT JOIN companies comp ON c.company_id = comp.id
     WHERE c.id = ?`,
    [id],
    (err, contact) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!contact) {
        return res.status(404).json({ error: 'Contact not found' });
      }

      // Check if user has access to this contact's company
      db.get(
        'SELECT id FROM companies WHERE id = ? AND (owner_id = ? OR id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))',
        [contact.company_id, req.user.id, req.user.id],
        (err, company) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          if (!company) {
            return res.status(403).json({ error: 'Access denied to this contact' });
          }

          res.json({
            ...contact,
            tags: JSON.parse(contact.tags || '[]')
          });
        }
      );
    }
  );
});

// Create new contact
router.post('/contacts', authenticateToken, [
  body('companyId').isInt(),
  body('name').notEmpty().trim(),
  body('email').optional().isEmail(),
  body('phone').optional().trim(),
  body('companyName').optional().trim(),
  body('position').optional().trim(),
  body('status').optional().isIn(['lead', 'prospect', 'customer', 'inactive']),
  body('source').optional().trim(),
  body('notes').optional().trim(),
  body('tags').optional().isArray()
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
    companyName,
    position,
    status = 'lead',
    source,
    notes,
    tags = []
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

      // Create contact
      db.run(
        `INSERT INTO crm_contacts (company_id, name, email, phone, company_name, position, status, source, notes, tags) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [companyId, name, email, phone, companyName, position, status, source, notes, JSON.stringify(tags)],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to create contact' });
          }

          res.status(201).json({
            message: 'Contact created successfully',
            contactId: this.lastID
          });
        }
      );
    }
  );
});

// Update contact
router.put('/contacts/:id', authenticateToken, [
  body('name').optional().notEmpty().trim(),
  body('email').optional().isEmail(),
  body('phone').optional().trim(),
  body('companyName').optional().trim(),
  body('position').optional().trim(),
  body('status').optional().isIn(['lead', 'prospect', 'customer', 'inactive']),
  body('source').optional().trim(),
  body('notes').optional().trim(),
  body('tags').optional().isArray()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const updates = req.body;

  // Check if user has access to this contact
  db.get(
    `SELECT c.company_id FROM crm_contacts c
     JOIN companies comp ON c.company_id = comp.id
     WHERE c.id = ? AND (comp.owner_id = ? OR c.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, contact) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!contact) {
        return res.status(404).json({ error: 'Contact not found or access denied' });
      }

      // Build dynamic update query
      const updateFields = [];
      const values = [];

      Object.keys(updates).forEach(key => {
        if (updates[key] !== undefined) {
          if (key === 'tags') {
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
        `UPDATE crm_contacts SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        values,
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to update contact' });
          }

          if (this.changes === 0) {
            return res.status(404).json({ error: 'Contact not found' });
          }

          res.json({ message: 'Contact updated successfully' });
        }
      );
    }
  );
});

// Delete contact
router.delete('/contacts/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user has access to this contact
  db.get(
    `SELECT c.company_id FROM crm_contacts c
     JOIN companies comp ON c.company_id = comp.id
     WHERE c.id = ? AND (comp.owner_id = ? OR c.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, contact) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!contact) {
        return res.status(404).json({ error: 'Contact not found or access denied' });
      }

      db.run('DELETE FROM crm_contacts WHERE id = ?', [id], function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to delete contact' });
        }

        if (this.changes === 0) {
          return res.status(404).json({ error: 'Contact not found' });
        }

        res.json({ message: 'Contact deleted successfully' });
      });
    }
  );
});

// Get CRM statistics
router.get('/stats', authenticateToken, (req, res) => {
  const { companyId } = req.query;

  let whereClause = '';
  let params = [];

  if (companyId) {
    whereClause = 'WHERE company_id = ?';
    params = [companyId];
  } else {
    whereClause = `WHERE company_id IN (
      SELECT id FROM companies WHERE owner_id = ?
      UNION
      SELECT company_id FROM employees WHERE user_id = ? AND status = "active"
    )`;
    params = [req.user.id, req.user.id];
  }

  const stats = {};

  // Get total contacts
  db.get(
    `SELECT COUNT(*) as total FROM crm_contacts ${whereClause}`,
    params,
    (err, result) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      stats.totalContacts = result.total;

      // Get contacts by status
      db.all(
        `SELECT status, COUNT(*) as count FROM crm_contacts ${whereClause} GROUP BY status`,
        params,
        (err, statusCounts) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }
          stats.contactsByStatus = statusCounts;

          // Get contacts by source
          db.all(
            `SELECT source, COUNT(*) as count FROM crm_contacts ${whereClause} GROUP BY source`,
            params,
            (err, sourceCounts) => {
              if (err) {
                return res.status(500).json({ error: 'Database error' });
              }
              stats.contactsBySource = sourceCounts;

              res.json(stats);
            }
          );
        }
      );
    }
  );
});

module.exports = router;