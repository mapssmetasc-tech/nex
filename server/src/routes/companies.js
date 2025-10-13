const express = require('express');
const { body, validationResult } = require('express-validator');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../config/database');
const { requireCompanyAccess, requirePermission } = require('../middleware/auth');

const router = express.Router();

// Configure multer for company file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/companies');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Create company
router.post('/', [
  body('name').trim().isLength({ min: 1, max: 200 }).withMessage('Company name is required'),
  body('industry').optional().trim().isLength({ max: 100 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('website').optional().isURL(),
  body('email').optional().isEmail(),
  body('phone').optional().trim().isLength({ max: 20 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const {
      name, description, industry, companySize, foundedYear,
      website, email, phone, address, city, state, country, postalCode
    } = req.body;

    // Generate unique slug
    const baseSlug = name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    let slug = baseSlug;
    let counter = 1;
    
    while (await db.get('SELECT id FROM companies WHERE slug = ?', [slug])) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    const result = await db.run(`
      INSERT INTO companies (
        owner_id, name, slug, description, industry, company_size,
        founded_year, website, email, phone, address, city, state,
        country, postal_code
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      req.user.id, name, slug, description, industry, companySize,
      foundedYear, website, email, phone, address, city, state,
      country, postalCode
    ]);

    const company = await db.get('SELECT * FROM companies WHERE id = ?', [result.id]);

    res.status(201).json({
      message: 'Company created successfully',
      company
    });

  } catch (error) {
    console.error('Create company error:', error);
    res.status(500).json({ message: 'Failed to create company' });
  }
});

// Get user's companies
router.get('/', async (req, res) => {
  try {
    // Get companies owned by user
    const ownedCompanies = await db.all(`
      SELECT * FROM companies 
      WHERE owner_id = ? AND is_active = TRUE
      ORDER BY created_at DESC
    `, [req.user.id]);

    // Get companies where user is an employee
    const employeeCompanies = await db.all(`
      SELECT 
        c.*,
        e.position, e.department, e.permissions, e.hire_date
      FROM companies c
      JOIN employees e ON c.id = e.company_id
      WHERE e.user_id = ? AND c.is_active = TRUE AND e.is_active = TRUE
      ORDER BY e.hire_date DESC
    `, [req.user.id]);

    // Parse permissions for employee companies
    employeeCompanies.forEach(company => {
      company.permissions = company.permissions ? JSON.parse(company.permissions) : [];
    });

    res.json({ 
      ownedCompanies,
      employeeCompanies 
    });

  } catch (error) {
    console.error('Get companies error:', error);
    res.status(500).json({ message: 'Failed to get companies' });
  }
});

// Get company by ID
router.get('/:companyId', async (req, res) => {
  try {
    const { companyId } = req.params;

    const company = await db.get(`
      SELECT 
        c.*,
        u.first_name as owner_first_name,
        u.last_name as owner_last_name,
        u.profile_picture as owner_profile_picture
      FROM companies c
      JOIN users u ON c.owner_id = u.id
      WHERE c.id = ? AND c.is_active = TRUE
    `, [companyId]);

    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }

    // Get employee count
    const employeeCount = await db.get(
      'SELECT COUNT(*) as count FROM employees WHERE company_id = ? AND is_active = TRUE',
      [companyId]
    );

    company.employeeCount = employeeCount.count;

    res.json({ company });

  } catch (error) {
    console.error('Get company error:', error);
    res.status(500).json({ message: 'Failed to get company' });
  }
});

// Update company
router.put('/:companyId', requireCompanyAccess, requirePermission('manage_company'), [
  body('name').optional().trim().isLength({ min: 1, max: 200 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('website').optional().isURL(),
  body('email').optional().isEmail()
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
      name, description, industry, companySize, foundedYear,
      website, email, phone, address, city, state, country, postalCode
    } = req.body;

    await db.run(`
      UPDATE companies SET
        name = COALESCE(?, name),
        description = COALESCE(?, description),
        industry = COALESCE(?, industry),
        company_size = COALESCE(?, company_size),
        founded_year = COALESCE(?, founded_year),
        website = COALESCE(?, website),
        email = COALESCE(?, email),
        phone = COALESCE(?, phone),
        address = COALESCE(?, address),
        city = COALESCE(?, city),
        state = COALESCE(?, state),
        country = COALESCE(?, country),
        postal_code = COALESCE(?, postal_code),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      name, description, industry, companySize, foundedYear,
      website, email, phone, address, city, state, country,
      postalCode, companyId
    ]);

    res.json({ message: 'Company updated successfully' });

  } catch (error) {
    console.error('Update company error:', error);
    res.status(500).json({ message: 'Failed to update company' });
  }
});

// Upload company logo
router.post('/:companyId/logo', requireCompanyAccess, requirePermission('manage_company'), upload.single('logo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const { companyId } = req.params;
    const logoUrl = `/uploads/companies/${req.file.filename}`;

    // Delete old logo if exists
    const oldCompany = await db.get('SELECT logo FROM companies WHERE id = ?', [companyId]);
    if (oldCompany.logo) {
      const oldPath = path.join(__dirname, '../../', oldCompany.logo);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }

    await db.run(
      'UPDATE companies SET logo = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [logoUrl, companyId]
    );

    res.json({ 
      message: 'Logo updated successfully',
      logoUrl 
    });

  } catch (error) {
    console.error('Upload logo error:', error);
    res.status(500).json({ message: 'Failed to upload logo' });
  }
});

// Upload company cover image
router.post('/:companyId/cover', requireCompanyAccess, requirePermission('manage_company'), upload.single('cover'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const { companyId } = req.params;
    const coverUrl = `/uploads/companies/${req.file.filename}`;

    // Delete old cover if exists
    const oldCompany = await db.get('SELECT cover_image FROM companies WHERE id = ?', [companyId]);
    if (oldCompany.cover_image) {
      const oldPath = path.join(__dirname, '../../', oldCompany.cover_image);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }

    await db.run(
      'UPDATE companies SET cover_image = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [coverUrl, companyId]
    );

    res.json({ 
      message: 'Cover image updated successfully',
      coverUrl 
    });

  } catch (error) {
    console.error('Upload cover error:', error);
    res.status(500).json({ message: 'Failed to upload cover image' });
  }
});

// Get company employees
router.get('/:companyId/employees', requireCompanyAccess, async (req, res) => {
  try {
    const { companyId } = req.params;

    const employees = await db.all(`
      SELECT 
        e.*,
        u.first_name, u.last_name, u.email, u.profile_picture,
        u.headline, u.phone,
        m.first_name as manager_first_name,
        m.last_name as manager_last_name
      FROM employees e
      JOIN users u ON e.user_id = u.id
      LEFT JOIN employees me ON e.manager_id = me.id
      LEFT JOIN users m ON me.user_id = m.id
      WHERE e.company_id = ? AND e.is_active = TRUE
      ORDER BY e.hire_date DESC
    `, [companyId]);

    // Parse permissions
    employees.forEach(employee => {
      employee.permissions = employee.permissions ? JSON.parse(employee.permissions) : [];
    });

    res.json({ employees });

  } catch (error) {
    console.error('Get employees error:', error);
    res.status(500).json({ message: 'Failed to get employees' });
  }
});

// Add employee
router.post('/:companyId/employees', requireCompanyAccess, requirePermission('manage_employees'), [
  body('email').isEmail().withMessage('Valid email required'),
  body('position').trim().isLength({ min: 1 }).withMessage('Position required'),
  body('department').optional().trim(),
  body('salary').optional().isNumeric(),
  body('permissions').optional().isArray()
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
      email, position, department, employmentType, hireDate,
      salary, salaryCurrency, managerId, permissions
    } = req.body;

    // Check if user exists
    const user = await db.get('SELECT id FROM users WHERE email = ? AND is_active = TRUE', [email]);
    if (!user) {
      return res.status(404).json({ message: 'User not found with this email' });
    }

    // Check if user is already an employee
    const existingEmployee = await db.get(
      'SELECT id FROM employees WHERE company_id = ? AND user_id = ?',
      [companyId, user.id]
    );

    if (existingEmployee) {
      return res.status(409).json({ message: 'User is already an employee' });
    }

    // Generate employee ID
    const employeeCount = await db.get(
      'SELECT COUNT(*) as count FROM employees WHERE company_id = ?',
      [companyId]
    );
    const employeeId = `EMP${String(employeeCount.count + 1).padStart(4, '0')}`;

    const result = await db.run(`
      INSERT INTO employees (
        company_id, user_id, employee_id, position, department,
        employment_type, hire_date, salary, salary_currency,
        manager_id, permissions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      companyId, user.id, employeeId, position, department,
      employmentType || 'full_time', hireDate || new Date().toISOString().split('T')[0],
      salary, salaryCurrency || 'USD', managerId,
      permissions ? JSON.stringify(permissions) : JSON.stringify(['view_company'])
    ]);

    // Send notification to user
    await db.run(`
      INSERT INTO notifications (user_id, type, title, message, data)
      VALUES (?, ?, ?, ?, ?)
    `, [
      user.id, 'employee_added', 'Added to Company',
      `You have been added as an employee to a company in the position of ${position}`,
      JSON.stringify({ companyId, employeeId: result.id })
    ]);

    res.status(201).json({
      message: 'Employee added successfully',
      employeeId: result.id
    });

  } catch (error) {
    console.error('Add employee error:', error);
    res.status(500).json({ message: 'Failed to add employee' });
  }
});

// Update employee
router.put('/:companyId/employees/:employeeId', requireCompanyAccess, requirePermission('manage_employees'), async (req, res) => {
  try {
    const { companyId, employeeId } = req.params;
    const {
      position, department, employmentType, salary, salaryCurrency,
      managerId, permissions, isActive
    } = req.body;

    await db.run(`
      UPDATE employees SET
        position = COALESCE(?, position),
        department = COALESCE(?, department),
        employment_type = COALESCE(?, employment_type),
        salary = COALESCE(?, salary),
        salary_currency = COALESCE(?, salary_currency),
        manager_id = COALESCE(?, manager_id),
        permissions = COALESCE(?, permissions),
        is_active = COALESCE(?, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND company_id = ?
    `, [
      position, department, employmentType, salary, salaryCurrency,
      managerId, permissions ? JSON.stringify(permissions) : null,
      isActive, employeeId, companyId
    ]);

    res.json({ message: 'Employee updated successfully' });

  } catch (error) {
    console.error('Update employee error:', error);
    res.status(500).json({ message: 'Failed to update employee' });
  }
});

// Remove employee
router.delete('/:companyId/employees/:employeeId', requireCompanyAccess, requirePermission('manage_employees'), async (req, res) => {
  try {
    const { companyId, employeeId } = req.params;
    const { terminationReason } = req.body;

    await db.run(`
      UPDATE employees SET
        is_active = FALSE,
        termination_date = CURRENT_DATE,
        termination_reason = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND company_id = ?
    `, [terminationReason, employeeId, companyId]);

    res.json({ message: 'Employee removed successfully' });

  } catch (error) {
    console.error('Remove employee error:', error);
    res.status(500).json({ message: 'Failed to remove employee' });
  }
});

// Delete company
router.delete('/:companyId', requireCompanyAccess, async (req, res) => {
  try {
    const { companyId } = req.params;

    // Only owner can delete company
    if (!req.company.isOwner) {
      return res.status(403).json({ message: 'Only company owner can delete the company' });
    }

    await db.run(
      'UPDATE companies SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [companyId]
    );

    res.json({ message: 'Company deleted successfully' });

  } catch (error) {
    console.error('Delete company error:', error);
    res.status(500).json({ message: 'Failed to delete company' });
  }
});

module.exports = router;