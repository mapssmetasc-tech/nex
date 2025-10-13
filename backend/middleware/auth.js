const jwt = require('jsonwebtoken');
const { db } = require('../config/database');

// Protect routes - authentication required
const protect = (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized to access this route' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = db.prepare('SELECT id, email, role, first_name, last_name, avatar_url FROM users WHERE id = ?').get(decoded.id);
    
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Not authorized to access this route' });
  }
};

// Role-based authorization
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: `User role '${req.user.role}' is not authorized to access this route` });
    }

    next();
  };
};

// Check if user owns or has access to company
const checkCompanyAccess = (req, res, next) => {
  const companyId = req.params.companyId || req.body.company_id;
  
  if (!companyId) {
    return res.status(400).json({ message: 'Company ID is required' });
  }

  const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(companyId);
  
  if (!company) {
    return res.status(404).json({ message: 'Company not found' });
  }

  // Check if user is owner or employee
  if (company.owner_id === req.user.id) {
    req.company = company;
    req.isOwner = true;
    return next();
  }

  const employee = db.prepare('SELECT * FROM employees WHERE company_id = ? AND user_id = ? AND status = ?')
    .get(companyId, req.user.id, 'active');

  if (employee) {
    req.company = company;
    req.employee = employee;
    req.isOwner = false;
    return next();
  }

  return res.status(403).json({ message: 'You do not have access to this company' });
};

module.exports = { protect, authorize, checkCompanyAccess };
