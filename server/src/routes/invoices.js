const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { requireCompanyAccess, requirePermission } = require('../middleware/auth');

const router = express.Router();

// Get invoices for a company
router.get('/:companyId/invoices', requireCompanyAccess, requirePermission('view_invoices'), async (req, res) => {
  try {
    const { companyId } = req.params;
    const { 
      status, contactId, dateFrom, dateTo, search,
      limit = 20, offset = 0, sortBy = 'created_at', sortOrder = 'DESC'
    } = req.query;

    let query = `
      SELECT 
        i.*,
        cc.first_name as contact_first_name,
        cc.last_name as contact_last_name,
        cc.company_name as contact_company_name,
        cc.email as contact_email
      FROM invoices i
      LEFT JOIN crm_contacts cc ON i.contact_id = cc.id
      WHERE i.company_id = ?
    `;
    
    const params = [companyId];

    if (status) {
      query += ` AND i.status = ?`;
      params.push(status);
    }

    if (contactId) {
      query += ` AND i.contact_id = ?`;
      params.push(contactId);
    }

    if (dateFrom) {
      query += ` AND i.issue_date >= ?`;
      params.push(dateFrom);
    }

    if (dateTo) {
      query += ` AND i.issue_date <= ?`;
      params.push(dateTo);
    }

    if (search) {
      query += ` AND (i.invoice_number LIKE ? OR i.title LIKE ? OR cc.first_name LIKE ? OR cc.last_name LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    // Validate sort parameters
    const allowedSortFields = ['created_at', 'invoice_number', 'issue_date', 'due_date', 'total_amount', 'status'];
    const allowedSortOrders = ['ASC', 'DESC'];
    
    const validSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
    const validSortOrder = allowedSortOrders.includes(sortOrder.toUpperCase()) ? sortOrder.toUpperCase() : 'DESC';

    query += ` ORDER BY i.${validSortBy} ${validSortOrder}`;
    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const invoices = await db.all(query, params);

    res.json({ invoices });

  } catch (error) {
    console.error('Get invoices error:', error);
    res.status(500).json({ message: 'Failed to get invoices' });
  }
});

// Get invoice by ID
router.get('/:companyId/invoices/:invoiceId', requireCompanyAccess, requirePermission('view_invoices'), async (req, res) => {
  try {
    const { companyId, invoiceId } = req.params;

    const invoice = await db.get(`
      SELECT 
        i.*,
        cc.first_name as contact_first_name,
        cc.last_name as contact_last_name,
        cc.company_name as contact_company_name,
        cc.email as contact_email,
        cc.phone as contact_phone,
        cc.address as contact_address,
        cc.city as contact_city,
        cc.state as contact_state,
        cc.country as contact_country,
        cc.postal_code as contact_postal_code
      FROM invoices i
      LEFT JOIN crm_contacts cc ON i.contact_id = cc.id
      WHERE i.id = ? AND i.company_id = ?
    `, [invoiceId, companyId]);

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Get invoice items
    const items = await db.all(`
      SELECT * FROM invoice_items
      WHERE invoice_id = ?
      ORDER BY id ASC
    `, [invoiceId]);

    invoice.items = items;

    res.json({ invoice });

  } catch (error) {
    console.error('Get invoice error:', error);
    res.status(500).json({ message: 'Failed to get invoice' });
  }
});

// Create invoice
router.post('/:companyId/invoices', requireCompanyAccess, requirePermission('manage_invoices'), [
  body('title').trim().isLength({ min: 1, max: 200 }).withMessage('Invoice title is required'),
  body('issueDate').isISO8601().withMessage('Valid issue date is required'),
  body('dueDate').isISO8601().withMessage('Valid due date is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.description').trim().isLength({ min: 1 }).withMessage('Item description is required'),
  body('items.*.quantity').isFloat({ min: 0 }).withMessage('Valid quantity is required'),
  body('items.*.unitPrice').isFloat({ min: 0 }).withMessage('Valid unit price is required'),
  body('taxRate').optional().isFloat({ min: 0, max: 100 }),
  body('discountAmount').optional().isFloat({ min: 0 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { companyId } = req.params;
    const {
      contactId, title, description, issueDate, dueDate, items,
      taxRate = 0, discountAmount = 0, currency = 'USD',
      notes, termsConditions
    } = req.body;

    // Validate contact if provided
    if (contactId) {
      const contact = await db.get(
        'SELECT id FROM crm_contacts WHERE id = ? AND company_id = ?',
        [contactId, companyId]
      );
      
      if (!contact) {
        return res.status(400).json({ message: 'Contact not found' });
      }
    }

    // Generate invoice number
    const lastInvoice = await db.get(`
      SELECT invoice_number FROM invoices 
      WHERE company_id = ? 
      ORDER BY created_at DESC 
      LIMIT 1
    `, [companyId]);

    let invoiceNumber;
    if (lastInvoice && lastInvoice.invoice_number.match(/INV-(\d+)/)) {
      const lastNumber = parseInt(lastInvoice.invoice_number.match(/INV-(\d+)/)[1]);
      invoiceNumber = `INV-${String(lastNumber + 1).padStart(6, '0')}`;
    } else {
      invoiceNumber = 'INV-000001';
    }

    // Calculate totals
    let subtotal = 0;
    const processedItems = items.map(item => {
      const totalPrice = item.quantity * item.unitPrice;
      subtotal += totalPrice;
      return {
        ...item,
        totalPrice
      };
    });

    const taxAmount = (subtotal * taxRate) / 100;
    const totalAmount = subtotal + taxAmount - discountAmount;

    // Create invoice
    const invoiceResult = await db.run(`
      INSERT INTO invoices (
        company_id, contact_id, invoice_number, title, description,
        subtotal, tax_rate, tax_amount, discount_amount, total_amount,
        currency, issue_date, due_date, notes, terms_conditions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      companyId, contactId, invoiceNumber, title, description,
      subtotal, taxRate, taxAmount, discountAmount, totalAmount,
      currency, issueDate, dueDate, notes, termsConditions
    ]);

    // Create invoice items
    for (const item of processedItems) {
      await db.run(`
        INSERT INTO invoice_items (
          invoice_id, description, quantity, unit_price, total_price
        ) VALUES (?, ?, ?, ?, ?)
      `, [
        invoiceResult.id, item.description, item.quantity, 
        item.unitPrice, item.totalPrice
      ]);
    }

    res.status(201).json({
      message: 'Invoice created successfully',
      invoiceId: invoiceResult.id,
      invoiceNumber
    });

  } catch (error) {
    console.error('Create invoice error:', error);
    res.status(500).json({ message: 'Failed to create invoice' });
  }
});

// Update invoice
router.put('/:companyId/invoices/:invoiceId', requireCompanyAccess, requirePermission('manage_invoices'), async (req, res) => {
  try {
    const { companyId, invoiceId } = req.params;
    const {
      contactId, title, description, issueDate, dueDate, items,
      taxRate, discountAmount, currency, notes, termsConditions, status
    } = req.body;

    // Check if invoice exists and is editable
    const existingInvoice = await db.get(
      'SELECT id, status FROM invoices WHERE id = ? AND company_id = ?',
      [invoiceId, companyId]
    );

    if (!existingInvoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Only allow editing of draft invoices or specific fields for other statuses
    if (existingInvoice.status === 'paid' && status !== 'paid') {
      return res.status(400).json({ message: 'Cannot edit paid invoices except to change status' });
    }

    let updateFields = {};
    let updateParams = [];
    let updateQuery = 'UPDATE invoices SET ';

    // Build dynamic update query
    if (contactId !== undefined) {
      updateFields.contact_id = contactId;
    }
    if (title !== undefined) {
      updateFields.title = title;
    }
    if (description !== undefined) {
      updateFields.description = description;
    }
    if (issueDate !== undefined) {
      updateFields.issue_date = issueDate;
    }
    if (dueDate !== undefined) {
      updateFields.due_date = dueDate;
    }
    if (currency !== undefined) {
      updateFields.currency = currency;
    }
    if (notes !== undefined) {
      updateFields.notes = notes;
    }
    if (termsConditions !== undefined) {
      updateFields.terms_conditions = termsConditions;
    }
    if (status !== undefined) {
      updateFields.status = status;
      if (status === 'paid') {
        updateFields.paid_date = new Date().toISOString().split('T')[0];
      }
    }

    // If items are provided, recalculate totals
    if (items && existingInvoice.status === 'draft') {
      let subtotal = 0;
      const processedItems = items.map(item => {
        const totalPrice = item.quantity * item.unitPrice;
        subtotal += totalPrice;
        return {
          ...item,
          totalPrice
        };
      });

      const currentTaxRate = taxRate !== undefined ? taxRate : 0;
      const currentDiscountAmount = discountAmount !== undefined ? discountAmount : 0;
      
      const taxAmount = (subtotal * currentTaxRate) / 100;
      const totalAmount = subtotal + taxAmount - currentDiscountAmount;

      updateFields.subtotal = subtotal;
      updateFields.tax_rate = currentTaxRate;
      updateFields.tax_amount = taxAmount;
      updateFields.discount_amount = currentDiscountAmount;
      updateFields.total_amount = totalAmount;

      // Delete existing items and create new ones
      await db.run('DELETE FROM invoice_items WHERE invoice_id = ?', [invoiceId]);
      
      for (const item of processedItems) {
        await db.run(`
          INSERT INTO invoice_items (
            invoice_id, description, quantity, unit_price, total_price
          ) VALUES (?, ?, ?, ?, ?)
        `, [
          invoiceId, item.description, item.quantity, 
          item.unitPrice, item.totalPrice
        ]);
      }
    }

    // Build and execute update query
    const fieldNames = Object.keys(updateFields);
    if (fieldNames.length > 0) {
      updateQuery += fieldNames.map(field => `${field} = ?`).join(', ');
      updateQuery += ', updated_at = CURRENT_TIMESTAMP WHERE id = ?';
      
      updateParams = [...Object.values(updateFields), invoiceId];
      
      await db.run(updateQuery, updateParams);
    }

    res.json({ message: 'Invoice updated successfully' });

  } catch (error) {
    console.error('Update invoice error:', error);
    res.status(500).json({ message: 'Failed to update invoice' });
  }
});

// Delete invoice
router.delete('/:companyId/invoices/:invoiceId', requireCompanyAccess, requirePermission('manage_invoices'), async (req, res) => {
  try {
    const { companyId, invoiceId } = req.params;

    // Check if invoice exists and can be deleted
    const invoice = await db.get(
      'SELECT id, status FROM invoices WHERE id = ? AND company_id = ?',
      [invoiceId, companyId]
    );

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    if (invoice.status === 'paid') {
      return res.status(400).json({ message: 'Cannot delete paid invoices' });
    }

    // Delete invoice and its items (cascade)
    await db.run('DELETE FROM invoices WHERE id = ?', [invoiceId]);

    res.json({ message: 'Invoice deleted successfully' });

  } catch (error) {
    console.error('Delete invoice error:', error);
    res.status(500).json({ message: 'Failed to delete invoice' });
  }
});

// Mark invoice as sent
router.post('/:companyId/invoices/:invoiceId/send', requireCompanyAccess, requirePermission('manage_invoices'), async (req, res) => {
  try {
    const { companyId, invoiceId } = req.params;

    // Check if invoice exists
    const invoice = await db.get(
      'SELECT id, status FROM invoices WHERE id = ? AND company_id = ?',
      [invoiceId, companyId]
    );

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    if (invoice.status !== 'draft') {
      return res.status(400).json({ message: 'Only draft invoices can be sent' });
    }

    await db.run(
      'UPDATE invoices SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      ['sent', invoiceId]
    );

    // TODO: Send email to contact
    
    res.json({ message: 'Invoice sent successfully' });

  } catch (error) {
    console.error('Send invoice error:', error);
    res.status(500).json({ message: 'Failed to send invoice' });
  }
});

// Record payment
router.post('/:companyId/invoices/:invoiceId/payment', requireCompanyAccess, requirePermission('manage_invoices'), [
  body('paymentMethod').trim().isLength({ min: 1 }).withMessage('Payment method is required'),
  body('paymentReference').optional().trim(),
  body('paidDate').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { companyId, invoiceId } = req.params;
    const { paymentMethod, paymentReference, paidDate } = req.body;

    // Check if invoice exists
    const invoice = await db.get(
      'SELECT id, status FROM invoices WHERE id = ? AND company_id = ?',
      [invoiceId, companyId]
    );

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    if (invoice.status === 'paid') {
      return res.status(400).json({ message: 'Invoice is already paid' });
    }

    const paymentDate = paidDate || new Date().toISOString().split('T')[0];

    await db.run(`
      UPDATE invoices SET 
        status = 'paid',
        paid_date = ?,
        payment_method = ?,
        payment_reference = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [paymentDate, paymentMethod, paymentReference, invoiceId]);

    res.json({ message: 'Payment recorded successfully' });

  } catch (error) {
    console.error('Record payment error:', error);
    res.status(500).json({ message: 'Failed to record payment' });
  }
});

// Get invoice statistics
router.get('/:companyId/invoices/stats', requireCompanyAccess, requirePermission('view_invoices'), async (req, res) => {
  try {
    const { companyId } = req.params;

    // Invoice counts by status
    const statusCounts = await db.all(`
      SELECT status, COUNT(*) as count, COALESCE(SUM(total_amount), 0) as total_amount
      FROM invoices
      WHERE company_id = ?
      GROUP BY status
    `, [companyId]);

    // Monthly revenue
    const monthlyRevenue = await db.all(`
      SELECT 
        strftime('%Y-%m', paid_date) as month,
        COALESCE(SUM(total_amount), 0) as revenue
      FROM invoices
      WHERE company_id = ? AND status = 'paid'
        AND paid_date >= DATE('now', '-12 months')
      GROUP BY strftime('%Y-%m', paid_date)
      ORDER BY month DESC
    `, [companyId]);

    // Overdue invoices
    const overdueInvoices = await db.all(`
      SELECT 
        i.id, i.invoice_number, i.total_amount, i.due_date,
        cc.first_name, cc.last_name, cc.company_name
      FROM invoices i
      LEFT JOIN crm_contacts cc ON i.contact_id = cc.id
      WHERE i.company_id = ? AND i.status IN ('sent', 'overdue')
        AND i.due_date < DATE('now')
      ORDER BY i.due_date ASC
    `, [companyId]);

    // Top clients by revenue
    const topClients = await db.all(`
      SELECT 
        cc.first_name, cc.last_name, cc.company_name,
        COUNT(i.id) as invoice_count,
        COALESCE(SUM(CASE WHEN i.status = 'paid' THEN i.total_amount END), 0) as total_revenue
      FROM crm_contacts cc
      LEFT JOIN invoices i ON cc.id = i.contact_id
      WHERE cc.company_id = ?
      GROUP BY cc.id, cc.first_name, cc.last_name, cc.company_name
      HAVING total_revenue > 0
      ORDER BY total_revenue DESC
      LIMIT 5
    `, [companyId]);

    // Update overdue status
    await db.run(`
      UPDATE invoices SET status = 'overdue'
      WHERE company_id = ? AND status = 'sent' AND due_date < DATE('now')
    `, [companyId]);

    res.json({
      statusCounts,
      monthlyRevenue,
      overdueInvoices,
      topClients
    });

  } catch (error) {
    console.error('Get invoice stats error:', error);
    res.status(500).json({ message: 'Failed to get invoice statistics' });
  }
});

// Generate invoice PDF (placeholder)
router.get('/:companyId/invoices/:invoiceId/pdf', requireCompanyAccess, requirePermission('view_invoices'), async (req, res) => {
  try {
    const { companyId, invoiceId } = req.params;

    // Get invoice with full details
    const invoice = await db.get(`
      SELECT 
        i.*,
        c.name as company_name, c.address as company_address,
        c.city as company_city, c.state as company_state,
        c.country as company_country, c.postal_code as company_postal_code,
        c.phone as company_phone, c.email as company_email,
        cc.first_name as contact_first_name,
        cc.last_name as contact_last_name,
        cc.company_name as contact_company_name,
        cc.email as contact_email,
        cc.address as contact_address,
        cc.city as contact_city,
        cc.state as contact_state,
        cc.country as contact_country,
        cc.postal_code as contact_postal_code
      FROM invoices i
      JOIN companies c ON i.company_id = c.id
      LEFT JOIN crm_contacts cc ON i.contact_id = cc.id
      WHERE i.id = ? AND i.company_id = ?
    `, [invoiceId, companyId]);

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Get invoice items
    const items = await db.all(`
      SELECT * FROM invoice_items
      WHERE invoice_id = ?
      ORDER BY id ASC
    `, [invoiceId]);

    // TODO: Generate PDF using a library like puppeteer or pdfkit
    // For now, return JSON data that can be used by frontend to generate PDF
    
    res.json({
      invoice: {
        ...invoice,
        items
      }
    });

  } catch (error) {
    console.error('Generate invoice PDF error:', error);
    res.status(500).json({ message: 'Failed to generate invoice PDF' });
  }
});

module.exports = router;