const express = require('express');
const { body, validationResult } = require('express-validator');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { authenticateToken, requireCompanyAccess } = require('../middleware/auth');

const router = express.Router();
const dbPath = path.join(__dirname, '../database/database.sqlite');
const db = new sqlite3.Database(dbPath);

// Get invoices
router.get('/', authenticateToken, (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    search = '', 
    status = '', 
    companyId = '',
    contactId = ''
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

        getInvoices();
      }
    );
  } else {
    getInvoices();
  }

  function getInvoices() {
    let query = `
      SELECT i.*, c.name as company_name, cc.name as contact_name, cc.email as contact_email
      FROM invoices i
      JOIN companies c ON i.company_id = c.id
      LEFT JOIN crm_contacts cc ON i.contact_id = cc.id
      WHERE 1=1
    `;
    let params = [];

    if (companyId) {
      query += ` AND i.company_id = ?`;
      params.push(companyId);
    } else {
      // Get invoices for all companies user has access to
      query += ` AND i.company_id IN (
        SELECT id FROM companies WHERE owner_id = ?
        UNION
        SELECT company_id FROM employees WHERE user_id = ? AND status = "active"
      )`;
      params.push(req.user.id, req.user.id);
    }

    if (search) {
      query += ` AND (i.invoice_number LIKE ? OR cc.name LIKE ? OR cc.email LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (status) {
      query += ` AND i.status = ?`;
      params.push(status);
    }

    if (contactId) {
      query += ` AND i.contact_id = ?`;
      params.push(contactId);
    }

    query += ` ORDER BY i.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    db.all(query, params, (err, invoices) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Get total count
      let countQuery = `
        SELECT COUNT(*) as total 
        FROM invoices i
        WHERE 1=1
      `;
      let countParams = [];

      if (companyId) {
        countQuery += ` AND i.company_id = ?`;
        countParams.push(companyId);
      } else {
        countQuery += ` AND i.company_id IN (
          SELECT id FROM companies WHERE owner_id = ?
          UNION
          SELECT company_id FROM employees WHERE user_id = ? AND status = "active"
        )`;
        countParams.push(req.user.id, req.user.id);
      }

      if (search) {
        countQuery += ` AND (i.invoice_number LIKE ? OR cc.name LIKE ? OR cc.email LIKE ?)`;
        countParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }

      if (status) {
        countQuery += ` AND i.status = ?`;
        countParams.push(status);
      }

      if (contactId) {
        countQuery += ` AND i.contact_id = ?`;
        countParams.push(contactId);
      }

      db.get(countQuery, countParams, (err, countResult) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        res.json({
          invoices,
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

// Get invoice by ID
router.get('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  db.get(
    `SELECT i.*, c.name as company_name, cc.name as contact_name, cc.email as contact_email
     FROM invoices i
     JOIN companies c ON i.company_id = c.id
     LEFT JOIN crm_contacts cc ON i.contact_id = cc.id
     WHERE i.id = ?`,
    [id],
    (err, invoice) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!invoice) {
        return res.status(404).json({ error: 'Invoice not found' });
      }

      // Check if user has access to this invoice's company
      db.get(
        'SELECT id FROM companies WHERE id = ? AND (owner_id = ? OR id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))',
        [invoice.company_id, req.user.id, req.user.id],
        (err, company) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          if (!company) {
            return res.status(403).json({ error: 'Access denied to this invoice' });
          }

          // Get invoice items
          db.all(
            'SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY created_at ASC',
            [id],
            (err, items) => {
              if (err) {
                return res.status(500).json({ error: 'Database error' });
              }

              res.json({
                ...invoice,
                items
              });
            }
          );
        }
      );
    }
  );
});

// Create new invoice
router.post('/', authenticateToken, [
  body('companyId').isInt(),
  body('contactId').optional().isInt(),
  body('invoiceNumber').notEmpty().trim(),
  body('amount').isFloat({ min: 0 }),
  body('taxAmount').optional().isFloat({ min: 0 }),
  body('totalAmount').isFloat({ min: 0 }),
  body('status').optional().isIn(['draft', 'sent', 'paid', 'overdue', 'cancelled']),
  body('dueDate').optional().isISO8601(),
  body('notes').optional().trim(),
  body('items').optional().isArray()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const {
    companyId,
    contactId,
    invoiceNumber,
    amount,
    taxAmount = 0,
    totalAmount,
    status = 'draft',
    dueDate,
    notes,
    items = []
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

      // Check if invoice number already exists
      db.get(
        'SELECT id FROM invoices WHERE invoice_number = ?',
        [invoiceNumber],
        (err, existing) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          if (existing) {
            return res.status(400).json({ error: 'Invoice number already exists' });
          }

          // Create invoice
          db.run(
            `INSERT INTO invoices (company_id, contact_id, invoice_number, amount, tax_amount, total_amount, status, due_date, notes) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [companyId, contactId, invoiceNumber, amount, taxAmount, totalAmount, status, dueDate, notes],
            function(err) {
              if (err) {
                return res.status(500).json({ error: 'Failed to create invoice' });
              }

              const invoiceId = this.lastID;

              // Add invoice items if provided
              if (items.length > 0) {
                const itemPromises = items.map(item => {
                  return new Promise((resolve, reject) => {
                    db.run(
                      'INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)',
                      [invoiceId, item.description, item.quantity, item.unitPrice, item.totalPrice],
                      function(err) {
                        if (err) reject(err);
                        else resolve();
                      }
                    );
                  });
                });

                Promise.all(itemPromises)
                  .then(() => {
                    res.status(201).json({
                      message: 'Invoice created successfully',
                      invoiceId
                    });
                  })
                  .catch(err => {
                    res.status(500).json({ error: 'Failed to create invoice items' });
                  });
              } else {
                res.status(201).json({
                  message: 'Invoice created successfully',
                  invoiceId
                });
              }
            }
          );
        }
      );
    }
  );
});

// Update invoice
router.put('/:id', authenticateToken, [
  body('invoiceNumber').optional().notEmpty().trim(),
  body('amount').optional().isFloat({ min: 0 }),
  body('taxAmount').optional().isFloat({ min: 0 }),
  body('totalAmount').optional().isFloat({ min: 0 }),
  body('status').optional().isIn(['draft', 'sent', 'paid', 'overdue', 'cancelled']),
  body('dueDate').optional().isISO8601(),
  body('paidDate').optional().isISO8601(),
  body('notes').optional().trim()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const updates = req.body;

  // Check if user has access to this invoice
  db.get(
    `SELECT i.company_id FROM invoices i
     JOIN companies c ON i.company_id = c.id
     WHERE i.id = ? AND (c.owner_id = ? OR i.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, invoice) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!invoice) {
        return res.status(404).json({ error: 'Invoice not found or access denied' });
      }

      // Build dynamic update query
      const updateFields = [];
      const values = [];

      Object.keys(updates).forEach(key => {
        if (updates[key] !== undefined) {
          if (key === 'dueDate' || key === 'paidDate') {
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
        `UPDATE invoices SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        values,
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to update invoice' });
          }

          if (this.changes === 0) {
            return res.status(404).json({ error: 'Invoice not found' });
          }

          res.json({ message: 'Invoice updated successfully' });
        }
      );
    }
  );
});

// Delete invoice
router.delete('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user has access to this invoice
  db.get(
    `SELECT i.company_id FROM invoices i
     JOIN companies c ON i.company_id = c.id
     WHERE i.id = ? AND (c.owner_id = ? OR i.company_id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))`,
    [id, req.user.id, req.user.id],
    (err, invoice) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!invoice) {
        return res.status(404).json({ error: 'Invoice not found or access denied' });
      }

      // Delete invoice items first
      db.run('DELETE FROM invoice_items WHERE invoice_id = ?', [id], function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to delete invoice items' });
        }

        // Delete invoice
        db.run('DELETE FROM invoices WHERE id = ?', [id], function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to delete invoice' });
          }

          if (this.changes === 0) {
            return res.status(404).json({ error: 'Invoice not found' });
          }

          res.json({ message: 'Invoice deleted successfully' });
        });
      });
    }
  );
});

// Get invoice statistics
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

  // Get total invoices
  db.get(
    `SELECT COUNT(*) as total FROM invoices ${whereClause}`,
    params,
    (err, result) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      stats.totalInvoices = result.total;

      // Get total revenue
      db.get(
        `SELECT COALESCE(SUM(total_amount), 0) as total FROM invoices ${whereClause} AND status = "paid"`,
        params,
        (err, result) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }
          stats.totalRevenue = result.total;

          // Get pending amount
          db.get(
            `SELECT COALESCE(SUM(total_amount), 0) as total FROM invoices ${whereClause} AND status IN ("sent", "overdue")`,
            params,
            (err, result) => {
              if (err) {
                return res.status(500).json({ error: 'Database error' });
              }
              stats.pendingAmount = result.total;

              // Get invoices by status
              db.all(
                `SELECT status, COUNT(*) as count FROM invoices ${whereClause} GROUP BY status`,
                params,
                (err, statusCounts) => {
                  if (err) {
                    return res.status(500).json({ error: 'Database error' });
                  }
                  stats.invoicesByStatus = statusCounts;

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