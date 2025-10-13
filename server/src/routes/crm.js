const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { requireCompanyAccess, requirePermission } = require('../middleware/auth');

const router = express.Router();

// Get CRM contacts for a company
router.get('/:companyId/contacts', requireCompanyAccess, requirePermission('view_crm'), async (req, res) => {
  try {
    const { companyId } = req.params;
    const { 
      status, source, priority, assignedTo, search,
      limit = 20, offset = 0, sortBy = 'created_at', sortOrder = 'DESC'
    } = req.query;

    let query = `
      SELECT 
        cc.*,
        u.first_name as assigned_first_name,
        u.last_name as assigned_last_name,
        u.profile_picture as assigned_profile_picture
      FROM crm_contacts cc
      LEFT JOIN users u ON cc.assigned_to = u.id
      WHERE cc.company_id = ?
    `;
    
    const params = [companyId];

    if (status) {
      query += ` AND cc.status = ?`;
      params.push(status);
    }

    if (source) {
      query += ` AND cc.source = ?`;
      params.push(source);
    }

    if (priority) {
      query += ` AND cc.priority = ?`;
      params.push(priority);
    }

    if (assignedTo) {
      query += ` AND cc.assigned_to = ?`;
      params.push(assignedTo);
    }

    if (search) {
      query += ` AND (cc.first_name LIKE ? OR cc.last_name LIKE ? OR cc.email LIKE ? OR cc.company_name LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    // Validate sort parameters
    const allowedSortFields = ['created_at', 'first_name', 'last_name', 'deal_value', 'last_contact_date'];
    const allowedSortOrders = ['ASC', 'DESC'];
    
    const validSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
    const validSortOrder = allowedSortOrders.includes(sortOrder.toUpperCase()) ? sortOrder.toUpperCase() : 'DESC';

    query += ` ORDER BY cc.${validSortBy} ${validSortOrder}`;
    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const contacts = await db.all(query, params);

    // Parse tags
    contacts.forEach(contact => {
      contact.tags = contact.tags ? JSON.parse(contact.tags) : [];
    });

    res.json({ contacts });

  } catch (error) {
    console.error('Get CRM contacts error:', error);
    res.status(500).json({ message: 'Failed to get CRM contacts' });
  }
});

// Get CRM contact by ID
router.get('/:companyId/contacts/:contactId', requireCompanyAccess, requirePermission('view_crm'), async (req, res) => {
  try {
    const { companyId, contactId } = req.params;

    const contact = await db.get(`
      SELECT 
        cc.*,
        u.first_name as assigned_first_name,
        u.last_name as assigned_last_name,
        u.profile_picture as assigned_profile_picture
      FROM crm_contacts cc
      LEFT JOIN users u ON cc.assigned_to = u.id
      WHERE cc.id = ? AND cc.company_id = ?
    `, [contactId, companyId]);

    if (!contact) {
      return res.status(404).json({ message: 'Contact not found' });
    }

    // Parse tags
    contact.tags = contact.tags ? JSON.parse(contact.tags) : [];

    res.json({ contact });

  } catch (error) {
    console.error('Get CRM contact error:', error);
    res.status(500).json({ message: 'Failed to get CRM contact' });
  }
});

// Create CRM contact
router.post('/:companyId/contacts', requireCompanyAccess, requirePermission('manage_crm'), [
  body('firstName').trim().isLength({ min: 1 }).withMessage('First name is required'),
  body('lastName').optional().trim(),
  body('email').optional().isEmail(),
  body('phone').optional().trim().isLength({ max: 20 }),
  body('companyName').optional().trim().isLength({ max: 200 }),
  body('position').optional().trim().isLength({ max: 100 }),
  body('source').optional().isIn(['website', 'referral', 'social_media', 'cold_call', 'event', 'other']),
  body('status').optional().isIn(['lead', 'prospect', 'customer', 'lost']),
  body('priority').optional().isIn(['low', 'medium', 'high']),
  body('dealValue').optional().isNumeric()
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
      firstName, lastName, email, phone, companyName, position,
      source = 'other', status = 'lead', priority = 'medium',
      tags = [], notes, address, city, state, country, postalCode,
      assignedTo, dealValue, nextFollowUp
    } = req.body;

    // Check if assigned user is an employee of the company
    if (assignedTo) {
      const employee = await db.get(
        'SELECT id FROM employees WHERE company_id = ? AND user_id = ? AND is_active = TRUE',
        [companyId, assignedTo]
      );
      
      if (!employee && assignedTo !== req.user.id) {
        return res.status(400).json({ message: 'Assigned user is not an employee of this company' });
      }
    }

    const result = await db.run(`
      INSERT INTO crm_contacts (
        company_id, first_name, last_name, email, phone, company_name,
        position, source, status, priority, tags, notes, address,
        city, state, country, postal_code, assigned_to, deal_value,
        next_follow_up
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      companyId, firstName, lastName, email, phone, companyName,
      position, source, status, priority, JSON.stringify(tags), notes,
      address, city, state, country, postalCode, assignedTo || req.user.id,
      dealValue, nextFollowUp
    ]);

    res.status(201).json({
      message: 'Contact created successfully',
      contactId: result.id
    });

  } catch (error) {
    console.error('Create CRM contact error:', error);
    res.status(500).json({ message: 'Failed to create contact' });
  }
});

// Update CRM contact
router.put('/:companyId/contacts/:contactId', requireCompanyAccess, requirePermission('manage_crm'), async (req, res) => {
  try {
    const { companyId, contactId } = req.params;
    const {
      firstName, lastName, email, phone, companyName, position,
      source, status, priority, tags, notes, address, city, state,
      country, postalCode, assignedTo, dealValue, lastContactDate,
      nextFollowUp
    } = req.body;

    // Check if contact exists and belongs to company
    const existingContact = await db.get(
      'SELECT id FROM crm_contacts WHERE id = ? AND company_id = ?',
      [contactId, companyId]
    );

    if (!existingContact) {
      return res.status(404).json({ message: 'Contact not found' });
    }

    // Check if assigned user is valid
    if (assignedTo) {
      const employee = await db.get(
        'SELECT id FROM employees WHERE company_id = ? AND user_id = ? AND is_active = TRUE',
        [companyId, assignedTo]
      );
      
      if (!employee && assignedTo !== req.user.id) {
        return res.status(400).json({ message: 'Assigned user is not an employee of this company' });
      }
    }

    await db.run(`
      UPDATE crm_contacts SET
        first_name = COALESCE(?, first_name),
        last_name = COALESCE(?, last_name),
        email = COALESCE(?, email),
        phone = COALESCE(?, phone),
        company_name = COALESCE(?, company_name),
        position = COALESCE(?, position),
        source = COALESCE(?, source),
        status = COALESCE(?, status),
        priority = COALESCE(?, priority),
        tags = COALESCE(?, tags),
        notes = COALESCE(?, notes),
        address = COALESCE(?, address),
        city = COALESCE(?, city),
        state = COALESCE(?, state),
        country = COALESCE(?, country),
        postal_code = COALESCE(?, postal_code),
        assigned_to = COALESCE(?, assigned_to),
        deal_value = COALESCE(?, deal_value),
        last_contact_date = COALESCE(?, last_contact_date),
        next_follow_up = COALESCE(?, next_follow_up),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      firstName, lastName, email, phone, companyName, position,
      source, status, priority, tags ? JSON.stringify(tags) : null,
      notes, address, city, state, country, postalCode, assignedTo,
      dealValue, lastContactDate, nextFollowUp, contactId
    ]);

    res.json({ message: 'Contact updated successfully' });

  } catch (error) {
    console.error('Update CRM contact error:', error);
    res.status(500).json({ message: 'Failed to update contact' });
  }
});

// Delete CRM contact
router.delete('/:companyId/contacts/:contactId', requireCompanyAccess, requirePermission('manage_crm'), async (req, res) => {
  try {
    const { companyId, contactId } = req.params;

    // Check if contact exists and belongs to company
    const contact = await db.get(
      'SELECT id FROM crm_contacts WHERE id = ? AND company_id = ?',
      [contactId, companyId]
    );

    if (!contact) {
      return res.status(404).json({ message: 'Contact not found' });
    }

    await db.run('DELETE FROM crm_contacts WHERE id = ?', [contactId]);

    res.json({ message: 'Contact deleted successfully' });

  } catch (error) {
    console.error('Delete CRM contact error:', error);
    res.status(500).json({ message: 'Failed to delete contact' });
  }
});

// Get CRM pipeline summary
router.get('/:companyId/pipeline', requireCompanyAccess, requirePermission('view_crm'), async (req, res) => {
  try {
    const { companyId } = req.params;

    // Get counts by status
    const statusCounts = await db.all(`
      SELECT 
        status,
        COUNT(*) as count,
        COALESCE(SUM(deal_value), 0) as total_value
      FROM crm_contacts
      WHERE company_id = ?
      GROUP BY status
    `, [companyId]);

    // Get recent activities (contacts added/updated in last 30 days)
    const recentActivity = await db.all(`
      SELECT 
        COUNT(*) as count,
        DATE(created_at) as date
      FROM crm_contacts
      WHERE company_id = ? AND created_at >= DATE('now', '-30 days')
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `, [companyId]);

    // Get top performers (assigned users with most conversions)
    const topPerformers = await db.all(`
      SELECT 
        u.first_name, u.last_name, u.profile_picture,
        COUNT(CASE WHEN cc.status = 'customer' THEN 1 END) as conversions,
        COUNT(*) as total_contacts,
        COALESCE(SUM(CASE WHEN cc.status = 'customer' THEN cc.deal_value END), 0) as revenue
      FROM crm_contacts cc
      LEFT JOIN users u ON cc.assigned_to = u.id
      WHERE cc.company_id = ?
      GROUP BY cc.assigned_to, u.first_name, u.last_name, u.profile_picture
      ORDER BY conversions DESC, revenue DESC
      LIMIT 5
    `, [companyId]);

    // Get upcoming follow-ups
    const upcomingFollowUps = await db.all(`
      SELECT 
        cc.id, cc.first_name, cc.last_name, cc.company_name,
        cc.next_follow_up, cc.priority, cc.deal_value,
        u.first_name as assigned_first_name,
        u.last_name as assigned_last_name
      FROM crm_contacts cc
      LEFT JOIN users u ON cc.assigned_to = u.id
      WHERE cc.company_id = ? AND cc.next_follow_up IS NOT NULL
        AND DATE(cc.next_follow_up) <= DATE('now', '+7 days')
      ORDER BY cc.next_follow_up ASC
      LIMIT 10
    `, [companyId]);

    res.json({
      statusCounts,
      recentActivity,
      topPerformers,
      upcomingFollowUps
    });

  } catch (error) {
    console.error('Get CRM pipeline error:', error);
    res.status(500).json({ message: 'Failed to get CRM pipeline' });
  }
});

// Import contacts from CSV
router.post('/:companyId/contacts/import', requireCompanyAccess, requirePermission('manage_crm'), [
  body('contacts').isArray().withMessage('Contacts must be an array'),
  body('contacts.*.firstName').trim().isLength({ min: 1 }).withMessage('First name is required for each contact')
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
    const { contacts } = req.body;

    let imported = 0;
    let skipped = 0;
    const errors_list = [];

    for (const contact of contacts) {
      try {
        // Check for duplicate email
        if (contact.email) {
          const existing = await db.get(
            'SELECT id FROM crm_contacts WHERE company_id = ? AND email = ?',
            [companyId, contact.email]
          );
          
          if (existing) {
            skipped++;
            continue;
          }
        }

        await db.run(`
          INSERT INTO crm_contacts (
            company_id, first_name, last_name, email, phone, company_name,
            position, source, status, priority, assigned_to
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          companyId,
          contact.firstName,
          contact.lastName || '',
          contact.email || null,
          contact.phone || null,
          contact.companyName || null,
          contact.position || null,
          contact.source || 'import',
          contact.status || 'lead',
          contact.priority || 'medium',
          req.user.id
        ]);

        imported++;
      } catch (error) {
        errors_list.push({
          contact: `${contact.firstName} ${contact.lastName}`,
          error: error.message
        });
      }
    }

    res.json({
      message: 'Import completed',
      imported,
      skipped,
      errors: errors_list
    });

  } catch (error) {
    console.error('Import contacts error:', error);
    res.status(500).json({ message: 'Failed to import contacts' });
  }
});

// Export contacts to CSV
router.get('/:companyId/contacts/export', requireCompanyAccess, requirePermission('view_crm'), async (req, res) => {
  try {
    const { companyId } = req.params;
    const { status, source, assignedTo } = req.query;

    let query = `
      SELECT 
        cc.first_name, cc.last_name, cc.email, cc.phone, cc.company_name,
        cc.position, cc.source, cc.status, cc.priority, cc.deal_value,
        cc.address, cc.city, cc.state, cc.country, cc.postal_code,
        cc.notes, cc.created_at, cc.last_contact_date, cc.next_follow_up,
        u.first_name as assigned_first_name, u.last_name as assigned_last_name
      FROM crm_contacts cc
      LEFT JOIN users u ON cc.assigned_to = u.id
      WHERE cc.company_id = ?
    `;
    
    const params = [companyId];

    if (status) {
      query += ` AND cc.status = ?`;
      params.push(status);
    }

    if (source) {
      query += ` AND cc.source = ?`;
      params.push(source);
    }

    if (assignedTo) {
      query += ` AND cc.assigned_to = ?`;
      params.push(assignedTo);
    }

    query += ` ORDER BY cc.created_at DESC`;

    const contacts = await db.all(query, params);

    // Convert to CSV format
    const csvHeader = [
      'First Name', 'Last Name', 'Email', 'Phone', 'Company', 'Position',
      'Source', 'Status', 'Priority', 'Deal Value', 'Address', 'City',
      'State', 'Country', 'Postal Code', 'Notes', 'Created At',
      'Last Contact', 'Next Follow Up', 'Assigned To'
    ].join(',');

    const csvRows = contacts.map(contact => [
      contact.first_name || '',
      contact.last_name || '',
      contact.email || '',
      contact.phone || '',
      contact.company_name || '',
      contact.position || '',
      contact.source || '',
      contact.status || '',
      contact.priority || '',
      contact.deal_value || '',
      contact.address || '',
      contact.city || '',
      contact.state || '',
      contact.country || '',
      contact.postal_code || '',
      (contact.notes || '').replace(/"/g, '""'),
      contact.created_at || '',
      contact.last_contact_date || '',
      contact.next_follow_up || '',
      `${contact.assigned_first_name || ''} ${contact.assigned_last_name || ''}`.trim()
    ].map(field => `"${field}"`).join(','));

    const csv = [csvHeader, ...csvRows].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="crm-contacts-${Date.now()}.csv"`);
    res.send(csv);

  } catch (error) {
    console.error('Export contacts error:', error);
    res.status(500).json({ message: 'Failed to export contacts' });
  }
});

module.exports = router;