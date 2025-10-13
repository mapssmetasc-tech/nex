const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const dbPath = path.join(__dirname, '../database/database.sqlite');
const db = new sqlite3.Database(dbPath);

// Send connection request
router.post('/request', authenticateToken, (req, res) => {
  const { receiverId } = req.body;

  if (!receiverId) {
    return res.status(400).json({ error: 'Receiver ID is required' });
  }

  if (req.user.id === parseInt(receiverId)) {
    return res.status(400).json({ error: 'Cannot connect to yourself' });
  }

  // Check if connection already exists
  db.get(
    'SELECT id, status FROM connections WHERE (requester_id = ? AND receiver_id = ?) OR (requester_id = ? AND receiver_id = ?)',
    [req.user.id, receiverId, receiverId, req.user.id],
    (err, existing) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (existing) {
        if (existing.status === 'pending') {
          return res.status(400).json({ error: 'Connection request already pending' });
        } else if (existing.status === 'accepted') {
          return res.status(400).json({ error: 'Already connected' });
        } else if (existing.status === 'blocked') {
          return res.status(400).json({ error: 'Connection blocked' });
        }
      }

      // Create new connection request
      db.run(
        'INSERT INTO connections (requester_id, receiver_id, status) VALUES (?, ?, "pending")',
        [req.user.id, receiverId],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to send connection request' });
          }

          res.status(201).json({
            message: 'Connection request sent successfully',
            connectionId: this.lastID
          });
        }
      );
    }
  );
});

// Accept connection request
router.put('/:id/accept', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user is the receiver of this connection request
  db.get(
    'SELECT * FROM connections WHERE id = ? AND receiver_id = ? AND status = "pending"',
    [id, req.user.id],
    (err, connection) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!connection) {
        return res.status(404).json({ error: 'Connection request not found or already processed' });
      }

      // Update connection status
      db.run(
        'UPDATE connections SET status = "accepted", updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [id],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to accept connection' });
          }

          res.json({ message: 'Connection request accepted' });
        }
      );
    }
  );
});

// Decline connection request
router.put('/:id/decline', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user is the receiver of this connection request
  db.get(
    'SELECT * FROM connections WHERE id = ? AND receiver_id = ? AND status = "pending"',
    [id, req.user.id],
    (err, connection) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!connection) {
        return res.status(404).json({ error: 'Connection request not found or already processed' });
      }

      // Update connection status
      db.run(
        'UPDATE connections SET status = "declined", updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [id],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to decline connection' });
          }

          res.json({ message: 'Connection request declined' });
        }
      );
    }
  );
});

// Block user
router.put('/:id/block', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if connection exists
  db.get(
    'SELECT * FROM connections WHERE id = ? AND (requester_id = ? OR receiver_id = ?)',
    [id, req.user.id, req.user.id],
    (err, connection) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!connection) {
        return res.status(404).json({ error: 'Connection not found' });
      }

      // Update connection status to blocked
      db.run(
        'UPDATE connections SET status = "blocked", updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [id],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to block user' });
          }

          res.json({ message: 'User blocked successfully' });
        }
      );
    }
  );
});

// Unblock user
router.put('/:id/unblock', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if connection exists and is blocked
  db.get(
    'SELECT * FROM connections WHERE id = ? AND (requester_id = ? OR receiver_id = ?) AND status = "blocked"',
    [id, req.user.id, req.user.id],
    (err, connection) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!connection) {
        return res.status(404).json({ error: 'Blocked connection not found' });
      }

      // Update connection status to declined (not accepted to prevent auto-connection)
      db.run(
        'UPDATE connections SET status = "declined", updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [id],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to unblock user' });
          }

          res.json({ message: 'User unblocked successfully' });
        }
      );
    }
  );
});

// Remove connection
router.delete('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if user is part of this connection
  db.get(
    'SELECT * FROM connections WHERE id = ? AND (requester_id = ? OR receiver_id = ?)',
    [id, req.user.id, req.user.id],
    (err, connection) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!connection) {
        return res.status(404).json({ error: 'Connection not found' });
      }

      // Delete connection
      db.run('DELETE FROM connections WHERE id = ?', [id], function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to remove connection' });
        }

        res.json({ message: 'Connection removed successfully' });
      });
    }
  );
});

// Get user's connections
router.get('/', authenticateToken, (req, res) => {
  const { status = 'accepted', page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  let query = `
    SELECT c.*, 
           CASE 
             WHEN c.requester_id = ? THEN u2.email
             ELSE u1.email
           END as connection_email,
           CASE 
             WHEN c.requester_id = ? THEN u2.profile_data
             ELSE u1.profile_data
           END as connection_profile,
           CASE 
             WHEN c.requester_id = ? THEN u2.id
             ELSE u1.id
           END as connection_id
    FROM connections c
    JOIN users u1 ON c.requester_id = u1.id
    JOIN users u2 ON c.receiver_id = u2.id
    WHERE (c.requester_id = ? OR c.receiver_id = ?)
  `;
  let params = [req.user.id, req.user.id, req.user.id, req.user.id, req.user.id];

  if (status) {
    query += ` AND c.status = ?`;
    params.push(status);
  }

  query += ` ORDER BY c.created_at DESC LIMIT ? OFFSET ?`;
  params.push(parseInt(limit), offset);

  db.all(query, params, (err, connections) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    // Get total count
    let countQuery = `
      SELECT COUNT(*) as total 
      FROM connections c
      WHERE (c.requester_id = ? OR c.receiver_id = ?)
    `;
    let countParams = [req.user.id, req.user.id];

    if (status) {
      countQuery += ` AND c.status = ?`;
      countParams.push(status);
    }

    db.get(countQuery, countParams, (err, countResult) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json({
        connections: connections.map(conn => ({
          ...conn,
          connectionProfile: JSON.parse(conn.connection_profile || '{}')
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

// Get pending connection requests
router.get('/pending', authenticateToken, (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  db.all(
    `SELECT c.*, u.email as requester_email, u.profile_data as requester_profile
     FROM connections c
     JOIN users u ON c.requester_id = u.id
     WHERE c.receiver_id = ? AND c.status = "pending"
     ORDER BY c.created_at DESC
     LIMIT ? OFFSET ?`,
    [req.user.id, parseInt(limit), offset],
    (err, requests) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Get total count
      db.get(
        'SELECT COUNT(*) as total FROM connections WHERE receiver_id = ? AND status = "pending"',
        [req.user.id],
        (err, countResult) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          res.json({
            requests: requests.map(req => ({
              ...req,
              requesterProfile: JSON.parse(req.requester_profile || '{}')
            })),
            pagination: {
              page: parseInt(page),
              limit: parseInt(limit),
              total: countResult.total,
              pages: Math.ceil(countResult.total / limit)
            }
          });
        }
      );
    }
  );
});

// Get connection suggestions
router.get('/suggestions', authenticateToken, (req, res) => {
  const { limit = 10 } = req.query;

  // Get users who are not already connected and not the current user
  db.all(
    `SELECT u.id, u.email, u.profile_data, u.created_at
     FROM users u
     WHERE u.id != ? 
     AND u.id NOT IN (
       SELECT CASE 
         WHEN requester_id = ? THEN receiver_id
         ELSE requester_id
       END
       FROM connections 
       WHERE requester_id = ? OR receiver_id = ?
     )
     ORDER BY u.created_at DESC
     LIMIT ?`,
    [req.user.id, req.user.id, req.user.id, req.user.id, parseInt(limit)],
    (err, suggestions) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json(suggestions.map(user => ({
        ...user,
        profileData: JSON.parse(user.profile_data || '{}')
      })));
    }
  );
});

module.exports = router;