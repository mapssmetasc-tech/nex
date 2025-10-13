const express = require('express');
const router = express.Router();
const { db } = require('../config/database');
const { protect } = require('../middleware/auth');

// @route   POST /api/connections/request
// @desc    Send connection request
// @access  Private
router.post('/request', protect, (req, res) => {
  try {
    const { receiver_id, message } = req.body;

    if (!receiver_id) {
      return res.status(400).json({ message: 'Receiver ID is required' });
    }

    if (receiver_id === req.user.id) {
      return res.status(400).json({ message: 'Cannot send connection request to yourself' });
    }

    // Check if user exists
    const receiver = db.prepare('SELECT id FROM users WHERE id = ?').get(receiver_id);
    if (!receiver) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if connection already exists
    const existing = db.prepare(`
      SELECT * FROM connections 
      WHERE (requester_id = ? AND receiver_id = ?) 
         OR (requester_id = ? AND receiver_id = ?)
    `).get(req.user.id, receiver_id, receiver_id, req.user.id);

    if (existing) {
      return res.status(400).json({ message: 'Connection request already exists' });
    }

    const result = db.prepare(`
      INSERT INTO connections (requester_id, receiver_id, message, status)
      VALUES (?, ?, ?, 'pending')
    `).run(req.user.id, receiver_id, message || null);

    res.status(201).json({
      success: true,
      connection: {
        id: result.lastInsertRowid,
        status: 'pending'
      }
    });
  } catch (error) {
    console.error('Connection request error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/connections/:id/accept
// @desc    Accept connection request
// @access  Private
router.put('/:id/accept', protect, (req, res) => {
  try {
    const connection = db.prepare('SELECT * FROM connections WHERE id = ?').get(req.params.id);

    if (!connection) {
      return res.status(404).json({ message: 'Connection request not found' });
    }

    if (connection.receiver_id !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to accept this request' });
    }

    if (connection.status !== 'pending') {
      return res.status(400).json({ message: 'Connection request is not pending' });
    }

    db.prepare('UPDATE connections SET status = ?, updated_at = ? WHERE id = ?')
      .run('accepted', Math.floor(Date.now() / 1000), req.params.id);

    res.json({
      success: true,
      message: 'Connection request accepted'
    });
  } catch (error) {
    console.error('Accept connection error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/connections/:id/decline
// @desc    Decline connection request
// @access  Private
router.put('/:id/decline', protect, (req, res) => {
  try {
    const connection = db.prepare('SELECT * FROM connections WHERE id = ?').get(req.params.id);

    if (!connection) {
      return res.status(404).json({ message: 'Connection request not found' });
    }

    if (connection.receiver_id !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to decline this request' });
    }

    db.prepare('DELETE FROM connections WHERE id = ?').run(req.params.id);

    res.json({
      success: true,
      message: 'Connection request declined'
    });
  } catch (error) {
    console.error('Decline connection error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/connections
// @desc    Get user's connections
// @access  Private
router.get('/', protect, (req, res) => {
  try {
    const connections = db.prepare(`
      SELECT c.*, 
             u.id as user_id, u.first_name, u.last_name, u.avatar_url, u.headline, u.location
      FROM connections c
      JOIN users u ON (
        CASE 
          WHEN c.requester_id = ? THEN c.receiver_id = u.id
          WHEN c.receiver_id = ? THEN c.requester_id = u.id
        END
      )
      WHERE (c.requester_id = ? OR c.receiver_id = ?)
        AND c.status = 'accepted'
      ORDER BY c.created_at DESC
    `).all(req.user.id, req.user.id, req.user.id, req.user.id);

    res.json({
      success: true,
      connections: connections.map(c => ({
        id: c.id,
        user: {
          id: c.user_id,
          name: `${c.first_name} ${c.last_name}`,
          avatar: c.avatar_url,
          headline: c.headline,
          location: c.location
        },
        connectedAt: c.created_at
      }))
    });
  } catch (error) {
    console.error('Get connections error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/connections/requests
// @desc    Get pending connection requests
// @access  Private
router.get('/requests', protect, (req, res) => {
  try {
    const requests = db.prepare(`
      SELECT c.*, u.id as user_id, u.first_name, u.last_name, u.avatar_url, u.headline, u.location
      FROM connections c
      JOIN users u ON c.requester_id = u.id
      WHERE c.receiver_id = ? AND c.status = 'pending'
      ORDER BY c.created_at DESC
    `).all(req.user.id);

    res.json({
      success: true,
      requests: requests.map(r => ({
        id: r.id,
        message: r.message,
        user: {
          id: r.user_id,
          name: `${r.first_name} ${r.last_name}`,
          avatar: r.avatar_url,
          headline: r.headline,
          location: r.location
        },
        createdAt: r.created_at
      }))
    });
  } catch (error) {
    console.error('Get connection requests error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/connections/suggestions
// @desc    Get connection suggestions
// @access  Private
router.get('/suggestions', protect, (req, res) => {
  try {
    // Get users not connected with current user
    const suggestions = db.prepare(`
      SELECT u.id, u.first_name, u.last_name, u.avatar_url, u.headline, u.location
      FROM users u
      WHERE u.id != ?
        AND u.id NOT IN (
          SELECT CASE 
            WHEN requester_id = ? THEN receiver_id
            WHEN receiver_id = ? THEN requester_id
          END
          FROM connections
          WHERE (requester_id = ? OR receiver_id = ?)
        )
      ORDER BY RANDOM()
      LIMIT 10
    `).all(req.user.id, req.user.id, req.user.id, req.user.id, req.user.id);

    res.json({
      success: true,
      suggestions: suggestions.map(s => ({
        id: s.id,
        name: `${s.first_name} ${s.last_name}`,
        avatar: s.avatar_url,
        headline: s.headline,
        location: s.location
      }))
    });
  } catch (error) {
    console.error('Get suggestions error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/connections/:id
// @desc    Remove connection
// @access  Private
router.delete('/:id', protect, (req, res) => {
  try {
    const connection = db.prepare('SELECT * FROM connections WHERE id = ?').get(req.params.id);

    if (!connection) {
      return res.status(404).json({ message: 'Connection not found' });
    }

    if (connection.requester_id !== req.user.id && connection.receiver_id !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    db.prepare('DELETE FROM connections WHERE id = ?').run(req.params.id);

    res.json({
      success: true,
      message: 'Connection removed'
    });
  } catch (error) {
    console.error('Remove connection error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
