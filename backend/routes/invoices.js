const express = require('express');
const router = express.Router();
const { db } = require('../config/database');
const { protect, checkCompanyAccess } = require('../middleware/auth');
const { generateInvoiceNumber } = require('../utils/helpers');

// @route   POST /api/invoices
// @desc    Create invoice
// @access  Private
router.post('/', protect, checkCompanyAccess, (req, res) => {
  try {
    const {
      company_id, contact_id, amount, tax, discount, items, issue_date, due_date, notes
    } = req.body;

    const invoiceNumber = generateInvoiceNumber();
    const total = amount + (tax || 0) - (discount || 0);

    const result = db.prepare(`
      INSERT INTO invoices (
        company_id, contact_id, invoice_number, amount, tax, discount, total,
        issue_date, due_date, notes, items
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      company_id, contact_id || null, invoiceNumber, amount, tax || 0, discount || 0, total,
      issue_date || Math.floor(Date.now() / 1000), due_date || null, notes || null,
      items ? JSON.stringify(items) : null
    );

    const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      invoice: formatInvoice(invoice)
    });
  } catch (error) {
    console.error('Create invoice error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/invoices
// @desc    Get invoices for company
// @access  Private
router.get('/', protect, (req, res) => {
  try {
    const { company_id, status } = req.query;

    if (!company_id) {
      return res.status(400).json({ message: 'Company ID is required' });
    }

    // Check company access
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(company_id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }

    if (company.owner_id !== req.user.id) {
      const employee = db.prepare('SELECT * FROM employees WHERE company_id = ? AND user_id = ?')
        .get(company_id, req.user.id);
      if (!employee) {
        return res.status(403).json({ message: 'Not authorized' });
      }
    }

    let query = `
      SELECT i.*, c.name as contact_name
      FROM invoices i
      LEFT JOIN crm_contacts c ON i.contact_id = c.id
      WHERE i.company_id = ?
    `;
    const params = [company_id];

    if (status) {
      query += ' AND i.status = ?';
      params.push(status);
    }

    query += ' ORDER BY i.created_at DESC';

    const invoices = db.prepare(query).all(...params);

    res.json({
      success: true,
      invoices: invoices.map(i => ({
        ...formatInvoice(i),
        contactName: i.contact_name
      }))
    });
  } catch (error) {
    console.error('Get invoices error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/invoices/:id
// @desc    Get invoice by ID
// @access  Private
router.get('/:id', protect, (req, res) => {
  try {
    const invoice = db.prepare(`
      SELECT i.*, c.name as contact_name, c.email as contact_email,
             co.name as company_name, co.address, co.city, co.state, co.postal_code
      FROM invoices i
      LEFT JOIN crm_contacts c ON i.contact_id = c.id
      JOIN companies co ON i.company_id = co.id
      WHERE i.id = ?
    `).get(req.params.id);

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Check company access
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(invoice.company_id);
    if (company.owner_id !== req.user.id) {
      const employee = db.prepare('SELECT * FROM employees WHERE company_id = ? AND user_id = ?')
        .get(invoice.company_id, req.user.id);
      if (!employee) {
        return res.status(403).json({ message: 'Not authorized' });
      }
    }

    res.json({
      success: true,
      invoice: {
        ...formatInvoice(invoice),
        contact: {
          name: invoice.contact_name,
          email: invoice.contact_email
        },
        company: {
          name: invoice.company_name,
          address: invoice.address,
          city: invoice.city,
          state: invoice.state,
          postalCode: invoice.postal_code
        }
      }
    });
  } catch (error) {
    console.error('Get invoice error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/invoices/:id
// @desc    Update invoice
// @access  Private
router.put('/:id', protect, (req, res) => {
  try {
    const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Check company access
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(invoice.company_id);
    if (company.owner_id !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const { status, paid_date, notes } = req.body;

    const updates = [];
    const values = [];

    if (status !== undefined) { updates.push('status = ?'); values.push(status); }
    if (paid_date !== undefined) { updates.push('paid_date = ?'); values.push(paid_date); }
    if (notes !== undefined) { updates.push('notes = ?'); values.push(notes); }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updates.push('updated_at = ?');
    values.push(Math.floor(Date.now() / 1000));
    values.push(req.params.id);

    db.prepare(`UPDATE invoices SET ${updates.join(', ')} WHERE id = ?`).run(...values);

    const updatedInvoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);

    res.json({
      success: true,
      invoice: formatInvoice(updatedInvoice)
    });
  } catch (error) {
    console.error('Update invoice error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function
function formatInvoice(invoice) {
  return {
    id: invoice.id,
    companyId: invoice.company_id,
    contactId: invoice.contact_id,
    invoiceNumber: invoice.invoice_number,
    amount: invoice.amount,
    tax: invoice.tax,
    discount: invoice.discount,
    total: invoice.total,
    status: invoice.status,
    issueDate: invoice.issue_date,
    dueDate: invoice.due_date,
    paidDate: invoice.paid_date,
    notes: invoice.notes,
    items: invoice.items ? JSON.parse(invoice.items) : [],
    createdAt: invoice.created_at,
    updatedAt: invoice.updated_at
  };
}

module.exports = router;
