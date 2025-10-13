const jwt = require('jsonwebtoken');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../database/database.sqlite');
const db = new sqlite3.Database(dbPath);

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Middleware to check user roles
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
};

// Middleware to check if user owns company or is employee
const requireCompanyAccess = (req, res, next) => {
  const companyId = req.params.companyId || req.body.companyId;
  
  if (!companyId) {
    return res.status(400).json({ error: 'Company ID required' });
  }

  // Check if user is super admin
  if (req.user.role === 'super_admin') {
    return next();
  }

  // Check if user owns the company
  db.get(
    'SELECT id FROM companies WHERE id = ? AND owner_id = ?',
    [companyId, req.user.id],
    (err, company) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (company) {
        return next();
      }

      // Check if user is employee of the company
      db.get(
        'SELECT id FROM employees WHERE company_id = ? AND user_id = ? AND status = "active"',
        [companyId, req.user.id],
        (err, employee) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          if (employee) {
            return next();
          }

          return res.status(403).json({ error: 'Access denied to this company' });
        }
      );
    }
  );
};

// Middleware to check if user can access resource
const requireResourceAccess = (resourceType) => {
  return (req, res, next) => {
    const resourceId = req.params.id;
    const userId = req.user.id;

    let query = '';
    let params = [];

    switch (resourceType) {
      case 'post':
        query = 'SELECT user_id, company_id FROM posts WHERE id = ?';
        params = [resourceId];
        break;
      case 'connection':
        query = 'SELECT requester_id, receiver_id FROM connections WHERE id = ?';
        params = [resourceId];
        break;
      default:
        return res.status(400).json({ error: 'Invalid resource type' });
    }

    db.get(query, params, (err, resource) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!resource) {
        return res.status(404).json({ error: 'Resource not found' });
      }

      // Check if user owns the resource or is involved in it
      const canAccess = 
        resource.user_id === userId ||
        resource.requester_id === userId ||
        resource.receiver_id === userId ||
        (resource.company_id && req.user.role === 'super_admin');

      if (!canAccess) {
        return res.status(403).json({ error: 'Access denied to this resource' });
      }

      next();
    });
  };
};

module.exports = {
  authenticateToken,
  requireRole,
  requireCompanyAccess,
  requireResourceAccess,
  JWT_SECRET
};