const express = require('express');
const { body, validationResult } = require('express-validator');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();
const dbPath = path.join(__dirname, '../database/database.sqlite');
const db = new sqlite3.Database(dbPath);

// Get all users (with pagination and search)
router.get('/', authenticateToken, (req, res) => {
  const { page = 1, limit = 20, search = '', role = '' } = req.query;
  const offset = (page - 1) * limit;

  let query = `
    SELECT id, email, role, profile_data, created_at, updated_at
    FROM users 
    WHERE 1=1
  `;
  let params = [];

  if (search) {
    query += ` AND (email LIKE ? OR profile_data LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`);
  }

  if (role) {
    query += ` AND role = ?`;
    params.push(role);
  }

  query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
  params.push(parseInt(limit), offset);

  db.all(query, params, (err, users) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM users WHERE 1=1';
    let countParams = [];

    if (search) {
      countQuery += ` AND (email LIKE ? OR profile_data LIKE ?)`;
      countParams.push(`%${search}%`, `%${search}%`);
    }

    if (role) {
      countQuery += ` AND role = ?`;
      countParams.push(role);
    }

    db.get(countQuery, countParams, (err, countResult) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json({
        users: users.map(user => ({
          ...user,
          profileData: JSON.parse(user.profile_data || '{}')
        })),
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult.total,
          pages: Math.ceil(countResult.total / limit)
        }
      });
    });
  });
});

// Get user by ID
router.get('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  db.get(
    'SELECT id, email, role, profile_data, created_at, updated_at FROM users WHERE id = ?',
    [id],
    (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({
        ...user,
        profileData: JSON.parse(user.profile_data || '{}')
      });
    }
  );
});

// Update user profile
router.put('/:id', authenticateToken, [
  body('profileData').isObject()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { profileData } = req.body;

  // Check if user can update this profile
  if (req.user.id !== parseInt(id) && req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  db.run(
    'UPDATE users SET profile_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [JSON.stringify(profileData), id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to update profile' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({ message: 'Profile updated successfully' });
    }
  );
});

// Delete user (super admin only)
router.delete('/:id', authenticateToken, requireRole(['super_admin']), (req, res) => {
  const { id } = req.params;

  // Prevent deleting own account
  if (req.user.id === parseInt(id)) {
    return res.status(400).json({ error: 'Cannot delete your own account' });
  }

  db.run('DELETE FROM users WHERE id = ?', [id], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Failed to delete user' });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: 'User deleted successfully' });
  });
});

// Get user's companies
router.get('/:id/companies', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user can access this data
  if (req.user.id !== parseInt(id) && req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  db.all(
    `SELECT c.*, 
     (SELECT COUNT(*) FROM employees e WHERE e.company_id = c.id) as employee_count
     FROM companies c 
     WHERE c.owner_id = ? 
     ORDER BY c.created_at DESC`,
    [id],
    (err, companies) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json(companies);
    }
  );
});

// Get user's connections
router.get('/:id/connections', authenticateToken, (req, res) => {
  const { id } = req.params;
  const { status = 'accepted' } = req.query;

  // Check if user can access this data
  if (req.user.id !== parseInt(id) && req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  let query = `
    SELECT c.*, 
           u1.email as requester_email, 
           u1.profile_data as requester_profile,
           u2.email as receiver_email, 
           u2.profile_data as receiver_profile
    FROM connections c
    JOIN users u1 ON c.requester_id = u1.id
    JOIN users u2 ON c.receiver_id = u2.id
    WHERE (c.requester_id = ? OR c.receiver_id = ?)
  `;
  let params = [id, id];

  if (status) {
    query += ` AND c.status = ?`;
    params.push(status);
  }

  query += ` ORDER BY c.created_at DESC`;

  db.all(query, params, (err, connections) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    res.json(connections.map(conn => ({
      ...conn,
      requesterProfile: JSON.parse(conn.requester_profile || '{}'),
      receiverProfile: JSON.parse(conn.receiver_profile || '{}')
    })));
  });
});

// Get user's posts
router.get('/:id/posts', authenticateToken, (req, res) => {
  const { id } = req.params;
  const { page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  // Check if user can access this data
  if (req.user.id !== parseInt(id) && req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  db.all(
    `SELECT p.*, 
     u.email as user_email, 
     u.profile_data as user_profile,
     c.name as company_name
     FROM posts p
     JOIN users u ON p.user_id = u.id
     LEFT JOIN companies c ON p.company_id = c.id
     WHERE p.user_id = ?
     ORDER BY p.created_at DESC
     LIMIT ? OFFSET ?`,
    [id, parseInt(limit), offset],
    (err, posts) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json(posts.map(post => ({
        ...post,
        userProfile: JSON.parse(post.user_profile || '{}')
      })));
    }
  );
});

// Get user statistics
router.get('/:id/stats', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user can access this data
  if (req.user.id !== parseInt(id) && req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  const stats = {};

  // Get connection count
  db.get(
    'SELECT COUNT(*) as count FROM connections WHERE (requester_id = ? OR receiver_id = ?) AND status = "accepted"',
    [id, id],
    (err, result) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      stats.connections = result.count;

      // Get posts count
      db.get(
        'SELECT COUNT(*) as count FROM posts WHERE user_id = ?',
        [id],
        (err, result) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }
          stats.posts = result.count;

          // Get companies count
          db.get(
            'SELECT COUNT(*) as count FROM companies WHERE owner_id = ?',
            [id],
            (err, result) => {
              if (err) {
                return res.status(500).json({ error: 'Database error' });
              }
              stats.companies = result.count;

              res.json(stats);
            }
          );
        }
      );
    }
  );
});

module.exports = router;