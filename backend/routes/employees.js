const express = require('express');
const router = express.Router();
const { db } = require('../config/database');
const { protect, checkCompanyAccess } = require('../middleware/auth');

// @route   POST /api/employees
// @desc    Add employee to company
// @access  Private (owner only)
router.post('/', protect, checkCompanyAccess, (req, res) => {
  try {
    const {
      company_id, user_id, name, email, phone, position, department,
      hire_date, salary, employment_type, permissions
    } = req.body;

    const result = db.prepare(`
      INSERT INTO employees (
        company_id, user_id, name, email, phone, position, department,
        hire_date, salary, employment_type, permissions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      company_id, user_id || null, name, email || null, phone || null, position || null,
      department || null, hire_date || null, salary || null, employment_type || 'full-time',
      permissions ? JSON.stringify(permissions) : null
    );

    // Update company employees count
    db.prepare('UPDATE companies SET employees_count = employees_count + 1 WHERE id = ?').run(company_id);

    const employee = db.prepare('SELECT * FROM employees WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      employee: formatEmployee(employee)
    });
  } catch (error) {
    console.error('Add employee error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/employees
// @desc    Get employees for company
// @access  Private
router.get('/', protect, (req, res) => {
  try {
    const { company_id, status, department } = req.query;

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

    let query = 'SELECT * FROM employees WHERE company_id = ?';
    const params = [company_id];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    if (department) {
      query += ' AND department = ?';
      params.push(department);
    }

    query += ' ORDER BY created_at DESC';

    const employees = db.prepare(query).all(...params);

    res.json({
      success: true,
      employees: employees.map(formatEmployee)
    });
  } catch (error) {
    console.error('Get employees error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/employees/:id
// @desc    Get employee by ID
// @access  Private
router.get('/:id', protect, (req, res) => {
  try {
    const employee = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    // Check company access
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(employee.company_id);
    if (company.owner_id !== req.user.id) {
      const emp = db.prepare('SELECT * FROM employees WHERE company_id = ? AND user_id = ?')
        .get(employee.company_id, req.user.id);
      if (!emp) {
        return res.status(403).json({ message: 'Not authorized' });
      }
    }

    res.json({
      success: true,
      employee: formatEmployee(employee)
    });
  } catch (error) {
    console.error('Get employee error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/employees/:id
// @desc    Update employee
// @access  Private (owner only)
router.put('/:id', protect, (req, res) => {
  try {
    const employee = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    // Check if user is company owner
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(employee.company_id);
    if (company.owner_id !== req.user.id) {
      return res.status(403).json({ message: 'Only company owner can update employees' });
    }

    const {
      name, email, phone, position, department, hire_date, salary,
      employment_type, status, permissions
    } = req.body;

    const updates = [];
    const values = [];

    if (name !== undefined) { updates.push('name = ?'); values.push(name); }
    if (email !== undefined) { updates.push('email = ?'); values.push(email); }
    if (phone !== undefined) { updates.push('phone = ?'); values.push(phone); }
    if (position !== undefined) { updates.push('position = ?'); values.push(position); }
    if (department !== undefined) { updates.push('department = ?'); values.push(department); }
    if (hire_date !== undefined) { updates.push('hire_date = ?'); values.push(hire_date); }
    if (salary !== undefined) { updates.push('salary = ?'); values.push(salary); }
    if (employment_type !== undefined) { updates.push('employment_type = ?'); values.push(employment_type); }
    if (status !== undefined) { updates.push('status = ?'); values.push(status); }
    if (permissions !== undefined) { updates.push('permissions = ?'); values.push(JSON.stringify(permissions)); }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updates.push('updated_at = ?');
    values.push(Math.floor(Date.now() / 1000));
    values.push(req.params.id);

    db.prepare(`UPDATE employees SET ${updates.join(', ')} WHERE id = ?`).run(...values);

    const updatedEmployee = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);

    res.json({
      success: true,
      employee: formatEmployee(updatedEmployee)
    });
  } catch (error) {
    console.error('Update employee error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/employees/:id
// @desc    Remove employee
// @access  Private (owner only)
router.delete('/:id', protect, (req, res) => {
  try {
    const employee = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    // Check if user is company owner
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(employee.company_id);
    if (company.owner_id !== req.user.id) {
      return res.status(403).json({ message: 'Only company owner can remove employees' });
    }

    db.prepare('DELETE FROM employees WHERE id = ?').run(req.params.id);

    // Update company employees count
    db.prepare('UPDATE companies SET employees_count = employees_count - 1 WHERE id = ?').run(employee.company_id);

    res.json({
      success: true,
      message: 'Employee removed'
    });
  } catch (error) {
    console.error('Remove employee error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function
function formatEmployee(employee) {
  return {
    id: employee.id,
    companyId: employee.company_id,
    userId: employee.user_id,
    name: employee.name,
    email: employee.email,
    phone: employee.phone,
    position: employee.position,
    department: employee.department,
    hireDate: employee.hire_date,
    salary: employee.salary,
    employmentType: employee.employment_type,
    status: employee.status,
    permissions: employee.permissions ? JSON.parse(employee.permissions) : [],
    createdAt: employee.created_at,
    updatedAt: employee.updated_at
  };
}

module.exports = router;
