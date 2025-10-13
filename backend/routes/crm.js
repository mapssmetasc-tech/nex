const express = require('express');
const router = express.Router();
const { db } = require('../config/database');
const { protect, checkCompanyAccess } = require('../middleware/auth');

// @route   POST /api/crm/contacts
// @desc    Create CRM contact
// @access  Private
router.post('/contacts', protect, checkCompanyAccess, (req, res) => {
  try {
    const {
      company_id, name, email, phone, job_title, company_name,
      status, source, value, notes, tags
    } = req.body;

    const result = db.prepare(`
      INSERT INTO crm_contacts (
        company_id, name, email, phone, job_title, company_name,
        status, source, value, notes, tags, assigned_to
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      company_id, name, email || null, phone || null, job_title || null, company_name || null,
      status || 'lead', source || null, value || null, notes || null,
      tags ? JSON.stringify(tags) : null, req.user.id
    );

    const contact = db.prepare('SELECT * FROM crm_contacts WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      contact: formatContact(contact)
    });
  } catch (error) {
    console.error('Create contact error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/crm/contacts
// @desc    Get CRM contacts for company
// @access  Private
router.get('/contacts', protect, (req, res) => {
  try {
    const { company_id, status, search, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;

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
      SELECT c.*, u.first_name, u.last_name
      FROM crm_contacts c
      LEFT JOIN users u ON c.assigned_to = u.id
      WHERE c.company_id = ?
    `;
    const params = [company_id];

    if (status) {
      query += ' AND c.status = ?';
      params.push(status);
    }

    if (search) {
      query += ' AND (c.name LIKE ? OR c.email LIKE ? OR c.company_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY c.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const contacts = db.prepare(query).all(...params);

    res.json({
      success: true,
      contacts: contacts.map(c => ({
        ...formatContact(c),
        assignedTo: c.assigned_to ? {
          id: c.assigned_to,
          name: `${c.first_name} ${c.last_name}`
        } : null
      }))
    });
  } catch (error) {
    console.error('Get contacts error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/crm/contacts/:id
// @desc    Get contact by ID
// @access  Private
router.get('/contacts/:id', protect, (req, res) => {
  try {
    const contact = db.prepare(`
      SELECT c.*, u.first_name, u.last_name
      FROM crm_contacts c
      LEFT JOIN users u ON c.assigned_to = u.id
      WHERE c.id = ?
    `).get(req.params.id);

    if (!contact) {
      return res.status(404).json({ message: 'Contact not found' });
    }

    // Check company access
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(contact.company_id);
    if (company.owner_id !== req.user.id) {
      const employee = db.prepare('SELECT * FROM employees WHERE company_id = ? AND user_id = ?')
        .get(contact.company_id, req.user.id);
      if (!employee) {
        return res.status(403).json({ message: 'Not authorized' });
      }
    }

    // Get activities
    const activities = db.prepare(`
      SELECT a.*, u.first_name, u.last_name
      FROM crm_activities a
      JOIN users u ON a.user_id = u.id
      WHERE a.contact_id = ?
      ORDER BY a.created_at DESC
    `).all(req.params.id);

    res.json({
      success: true,
      contact: {
        ...formatContact(contact),
        assignedTo: contact.assigned_to ? {
          id: contact.assigned_to,
          name: `${contact.first_name} ${contact.last_name}`
        } : null,
        activities: activities.map(a => ({
          id: a.id,
          type: a.type,
          title: a.title,
          description: a.description,
          dueDate: a.due_date,
          completed: a.completed === 1,
          user: {
            name: `${a.first_name} ${a.last_name}`
          },
          createdAt: a.created_at
        }))
      }
    });
  } catch (error) {
    console.error('Get contact error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/crm/contacts/:id
// @desc    Update contact
// @access  Private
router.put('/contacts/:id', protect, (req, res) => {
  try {
    const contact = db.prepare('SELECT * FROM crm_contacts WHERE id = ?').get(req.params.id);

    if (!contact) {
      return res.status(404).json({ message: 'Contact not found' });
    }

    // Check company access
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(contact.company_id);
    if (company.owner_id !== req.user.id) {
      const employee = db.prepare('SELECT * FROM employees WHERE company_id = ? AND user_id = ?')
        .get(contact.company_id, req.user.id);
      if (!employee) {
        return res.status(403).json({ message: 'Not authorized' });
      }
    }

    const {
      name, email, phone, job_title, company_name,
      status, source, value, notes, tags, assigned_to
    } = req.body;

    const updates = [];
    const values = [];

    if (name !== undefined) { updates.push('name = ?'); values.push(name); }
    if (email !== undefined) { updates.push('email = ?'); values.push(email); }
    if (phone !== undefined) { updates.push('phone = ?'); values.push(phone); }
    if (job_title !== undefined) { updates.push('job_title = ?'); values.push(job_title); }
    if (company_name !== undefined) { updates.push('company_name = ?'); values.push(company_name); }
    if (status !== undefined) { updates.push('status = ?'); values.push(status); }
    if (source !== undefined) { updates.push('source = ?'); values.push(source); }
    if (value !== undefined) { updates.push('value = ?'); values.push(value); }
    if (notes !== undefined) { updates.push('notes = ?'); values.push(notes); }
    if (tags !== undefined) { updates.push('tags = ?'); values.push(JSON.stringify(tags)); }
    if (assigned_to !== undefined) { updates.push('assigned_to = ?'); values.push(assigned_to); }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updates.push('updated_at = ?');
    values.push(Math.floor(Date.now() / 1000));
    values.push(req.params.id);

    db.prepare(`UPDATE crm_contacts SET ${updates.join(', ')} WHERE id = ?`).run(...values);

    const updatedContact = db.prepare('SELECT * FROM crm_contacts WHERE id = ?').get(req.params.id);

    res.json({
      success: true,
      contact: formatContact(updatedContact)
    });
  } catch (error) {
    console.error('Update contact error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/crm/activities
// @desc    Add activity to contact
// @access  Private
router.post('/activities', protect, (req, res) => {
  try {
    const { contact_id, type, title, description, due_date } = req.body;

    if (!contact_id) {
      return res.status(400).json({ message: 'Contact ID is required' });
    }

    const contact = db.prepare('SELECT * FROM crm_contacts WHERE id = ?').get(contact_id);
    if (!contact) {
      return res.status(404).json({ message: 'Contact not found' });
    }

    const result = db.prepare(`
      INSERT INTO crm_activities (contact_id, user_id, type, title, description, due_date)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(contact_id, req.user.id, type, title, description || null, due_date || null);

    // Update last contact time
    db.prepare('UPDATE crm_contacts SET last_contact = ? WHERE id = ?')
      .run(Math.floor(Date.now() / 1000), contact_id);

    res.status(201).json({
      success: true,
      activity: {
        id: result.lastInsertRowid,
        type,
        title,
        description,
        dueDate: due_date
      }
    });
  } catch (error) {
    console.error('Add activity error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/crm/pipeline
// @desc    Get sales pipeline data
// @access  Private
router.get('/pipeline', protect, (req, res) => {
  try {
    const { company_id } = req.query;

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

    const pipeline = {
      lead: [],
      qualified: [],
      proposal: [],
      negotiation: [],
      closed: []
    };

    const contacts = db.prepare(`
      SELECT * FROM crm_contacts
      WHERE company_id = ?
      ORDER BY value DESC
    `).all(company_id);

    contacts.forEach(contact => {
      const status = contact.status || 'lead';
      if (pipeline[status]) {
        pipeline[status].push(formatContact(contact));
      }
    });

    res.json({
      success: true,
      pipeline
    });
  } catch (error) {
    console.error('Get pipeline error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function
function formatContact(contact) {
  return {
    id: contact.id,
    companyId: contact.company_id,
    name: contact.name,
    email: contact.email,
    phone: contact.phone,
    jobTitle: contact.job_title,
    companyName: contact.company_name,
    status: contact.status,
    source: contact.source,
    value: contact.value,
    notes: contact.notes,
    tags: contact.tags ? JSON.parse(contact.tags) : [],
    assignedTo: contact.assigned_to,
    lastContact: contact.last_contact,
    createdAt: contact.created_at,
    updatedAt: contact.updated_at
  };
}

module.exports = router;
