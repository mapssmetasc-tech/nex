const jwt = require('jsonwebtoken');
const db = require('../config/database');

const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Get user from database to ensure they still exist and are active
    const user = await db.get(
      'SELECT id, email, role, is_active FROM users WHERE id = ?',
      [decoded.userId]
    );

    if (!user || !user.is_active) {
      return res.status(401).json({ message: 'Invalid or inactive user' });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expired' });
    }
    return res.status(403).json({ message: 'Invalid token' });
  }
};

const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const userRole = req.user.role;
    const allowedRoles = Array.isArray(roles) ? roles : [roles];

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({ 
        message: 'Insufficient permissions',
        required: allowedRoles,
        current: userRole
      });
    }

    next();
  };
};

const requireCompanyAccess = async (req, res, next) => {
  try {
    const companyId = req.params.companyId || req.body.companyId;
    
    if (!companyId) {
      return res.status(400).json({ message: 'Company ID required' });
    }

    // Check if user owns the company or is an employee
    const access = await db.get(`
      SELECT 
        c.id,
        c.owner_id,
        e.id as employee_id,
        e.permissions
      FROM companies c
      LEFT JOIN employees e ON c.id = e.company_id AND e.user_id = ?
      WHERE c.id = ? AND c.is_active = TRUE
    `, [req.user.id, companyId]);

    if (!access) {
      return res.status(404).json({ message: 'Company not found' });
    }

    // User is owner or employee
    if (access.owner_id === req.user.id || access.employee_id) {
      req.company = {
        id: access.id,
        isOwner: access.owner_id === req.user.id,
        permissions: access.permissions ? JSON.parse(access.permissions) : []
      };
      next();
    } else {
      return res.status(403).json({ message: 'Access denied to this company' });
    }
  } catch (error) {
    console.error('Company access check error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const requirePermission = (permission) => {
  return (req, res, next) => {
    if (!req.company) {
      return res.status(401).json({ message: 'Company access required' });
    }

    // Owners have all permissions
    if (req.company.isOwner) {
      return next();
    }

    // Check employee permissions
    if (!req.company.permissions.includes(permission)) {
      return res.status(403).json({ 
        message: `Permission required: ${permission}`,
        userPermissions: req.company.permissions
      });
    }

    next();
  };
};

module.exports = {
  authenticateToken,
  requireRole,
  requireCompanyAccess,
  requirePermission
};