const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

// Get user's connections
router.get('/', async (req, res) => {
  try {
    const { status = 'accepted', limit = 20, offset = 0 } = req.query;

    const connections = await db.all(`
      SELECT 
        c.*,
        CASE 
          WHEN c.requester_id = ? THEN u2.id
          ELSE u1.id
        END as connection_user_id,
        CASE 
          WHEN c.requester_id = ? THEN u2.first_name
          ELSE u1.first_name
        END as first_name,
        CASE 
          WHEN c.requester_id = ? THEN u2.last_name
          ELSE u1.last_name
        END as last_name,
        CASE 
          WHEN c.requester_id = ? THEN u2.headline
          ELSE u1.headline
        END as headline,
        CASE 
          WHEN c.requester_id = ? THEN u2.profile_picture
          ELSE u1.profile_picture
        END as profile_picture,
        CASE 
          WHEN c.requester_id = ? THEN u2.location
          ELSE u1.location
        END as location,
        CASE 
          WHEN c.requester_id = ? THEN u2.is_verified
          ELSE u1.is_verified
        END as is_verified
      FROM connections c
      JOIN users u1 ON c.requester_id = u1.id
      JOIN users u2 ON c.receiver_id = u2.id
      WHERE (c.requester_id = ? OR c.receiver_id = ?)
        AND c.status = ?
        AND u1.is_active = TRUE AND u2.is_active = TRUE
      ORDER BY c.updated_at DESC
      LIMIT ? OFFSET ?
    `, [
      req.user.id, req.user.id, req.user.id, req.user.id, 
      req.user.id, req.user.id, req.user.id,
      req.user.id, req.user.id, status, 
      parseInt(limit), parseInt(offset)
    ]);

    res.json({ connections });

  } catch (error) {
    console.error('Get connections error:', error);
    res.status(500).json({ message: 'Failed to get connections' });
  }
});

// Get connection requests (received)
router.get('/requests', async (req, res) => {
  try {
    const { limit = 20, offset = 0 } = req.query;

    const requests = await db.all(`
      SELECT 
        c.*,
        u.id as requester_id,
        u.first_name,
        u.last_name,
        u.headline,
        u.profile_picture,
        u.location,
        u.is_verified
      FROM connections c
      JOIN users u ON c.requester_id = u.id
      WHERE c.receiver_id = ? AND c.status = 'pending' AND u.is_active = TRUE
      ORDER BY c.created_at DESC
      LIMIT ? OFFSET ?
    `, [req.user.id, parseInt(limit), parseInt(offset)]);

    res.json({ requests });

  } catch (error) {
    console.error('Get connection requests error:', error);
    res.status(500).json({ message: 'Failed to get connection requests' });
  }
});

// Get sent connection requests
router.get('/sent', async (req, res) => {
  try {
    const { limit = 20, offset = 0 } = req.query;

    const sentRequests = await db.all(`
      SELECT 
        c.*,
        u.id as receiver_id,
        u.first_name,
        u.last_name,
        u.headline,
        u.profile_picture,
        u.location,
        u.is_verified
      FROM connections c
      JOIN users u ON c.receiver_id = u.id
      WHERE c.requester_id = ? AND c.status = 'pending' AND u.is_active = TRUE
      ORDER BY c.created_at DESC
      LIMIT ? OFFSET ?
    `, [req.user.id, parseInt(limit), parseInt(offset)]);

    res.json({ sentRequests });

  } catch (error) {
    console.error('Get sent requests error:', error);
    res.status(500).json({ message: 'Failed to get sent requests' });
  }
});

// Send connection request
router.post('/request', [
  body('userId').isInt().withMessage('Valid user ID required'),
  body('message').optional().trim().isLength({ max: 500 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { userId, message } = req.body;

    // Can't connect to yourself
    if (userId == req.user.id) {
      return res.status(400).json({ message: 'Cannot connect to yourself' });
    }

    // Check if target user exists and is active
    const targetUser = await db.get(
      'SELECT id, first_name, last_name FROM users WHERE id = ? AND is_active = TRUE',
      [userId]
    );

    if (!targetUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if connection already exists
    const existingConnection = await db.get(`
      SELECT id, status FROM connections 
      WHERE (requester_id = ? AND receiver_id = ?) 
         OR (requester_id = ? AND receiver_id = ?)
    `, [req.user.id, userId, userId, req.user.id]);

    if (existingConnection) {
      const statusMessages = {
        pending: 'Connection request already sent',
        accepted: 'Already connected',
        declined: 'Connection request was declined',
        blocked: 'Cannot connect to this user'
      };
      return res.status(409).json({ 
        message: statusMessages[existingConnection.status] || 'Connection already exists'
      });
    }

    // Create connection request
    const result = await db.run(`
      INSERT INTO connections (requester_id, receiver_id, message, status)
      VALUES (?, ?, ?, 'pending')
    `, [req.user.id, userId, message]);

    // Send notification to receiver
    await db.run(`
      INSERT INTO notifications (user_id, type, title, message, data)
      VALUES (?, ?, ?, ?, ?)
    `, [
      userId, 'connection_request', 'New Connection Request',
      `${req.user.first_name} ${req.user.last_name} wants to connect with you`,
      JSON.stringify({ connectionId: result.id, requesterId: req.user.id })
    ]);

    // Emit real-time notification
    const io = req.app.get('io');
    io.to(`user_${userId}`).emit('notification', {
      type: 'connection_request',
      title: 'New Connection Request',
      message: `${req.user.first_name} ${req.user.last_name} wants to connect with you`,
      data: { connectionId: result.id, requesterId: req.user.id }
    });

    res.status(201).json({
      message: 'Connection request sent successfully',
      connectionId: result.id
    });

  } catch (error) {
    console.error('Send connection request error:', error);
    res.status(500).json({ message: 'Failed to send connection request' });
  }
});

// Respond to connection request
router.put('/request/:connectionId', [
  body('action').isIn(['accept', 'decline']).withMessage('Action must be accept or decline')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { connectionId } = req.params;
    const { action } = req.body;

    // Get connection request
    const connection = await db.get(`
      SELECT c.*, u.first_name, u.last_name 
      FROM connections c
      JOIN users u ON c.requester_id = u.id
      WHERE c.id = ? AND c.receiver_id = ? AND c.status = 'pending'
    `, [connectionId, req.user.id]);

    if (!connection) {
      return res.status(404).json({ message: 'Connection request not found' });
    }

    const newStatus = action === 'accept' ? 'accepted' : 'declined';

    // Update connection status
    await db.run(
      'UPDATE connections SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [newStatus, connectionId]
    );

    // Send notification to requester
    const notificationMessage = action === 'accept' 
      ? `${req.user.first_name} ${req.user.last_name} accepted your connection request`
      : `${req.user.first_name} ${req.user.last_name} declined your connection request`;

    await db.run(`
      INSERT INTO notifications (user_id, type, title, message, data)
      VALUES (?, ?, ?, ?, ?)
    `, [
      connection.requester_id, `connection_${action}ed`, 
      `Connection Request ${action === 'accept' ? 'Accepted' : 'Declined'}`,
      notificationMessage,
      JSON.stringify({ connectionId, receiverId: req.user.id })
    ]);

    // Emit real-time notification
    const io = req.app.get('io');
    io.to(`user_${connection.requester_id}`).emit('notification', {
      type: `connection_${action}ed`,
      title: `Connection Request ${action === 'accept' ? 'Accepted' : 'Declined'}`,
      message: notificationMessage,
      data: { connectionId, receiverId: req.user.id }
    });

    res.json({
      message: `Connection request ${action}ed successfully`,
      status: newStatus
    });

  } catch (error) {
    console.error('Respond to connection request error:', error);
    res.status(500).json({ message: 'Failed to respond to connection request' });
  }
});

// Remove connection
router.delete('/:connectionId', async (req, res) => {
  try {
    const { connectionId } = req.params;

    // Check if connection exists and user is part of it
    const connection = await db.get(`
      SELECT id FROM connections 
      WHERE id = ? AND (requester_id = ? OR receiver_id = ?) AND status = 'accepted'
    `, [connectionId, req.user.id, req.user.id]);

    if (!connection) {
      return res.status(404).json({ message: 'Connection not found' });
    }

    // Delete the connection
    await db.run('DELETE FROM connections WHERE id = ?', [connectionId]);

    res.json({ message: 'Connection removed successfully' });

  } catch (error) {
    console.error('Remove connection error:', error);
    res.status(500).json({ message: 'Failed to remove connection' });
  }
});

// Block user
router.post('/block', [
  body('userId').isInt().withMessage('Valid user ID required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { userId } = req.body;

    // Can't block yourself
    if (userId == req.user.id) {
      return res.status(400).json({ message: 'Cannot block yourself' });
    }

    // Check if user exists
    const targetUser = await db.get(
      'SELECT id FROM users WHERE id = ? AND is_active = TRUE',
      [userId]
    );

    if (!targetUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if connection exists
    const existingConnection = await db.get(`
      SELECT id FROM connections 
      WHERE (requester_id = ? AND receiver_id = ?) 
         OR (requester_id = ? AND receiver_id = ?)
    `, [req.user.id, userId, userId, req.user.id]);

    if (existingConnection) {
      // Update existing connection to blocked
      await db.run(
        'UPDATE connections SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        ['blocked', existingConnection.id]
      );
    } else {
      // Create new blocked connection
      await db.run(`
        INSERT INTO connections (requester_id, receiver_id, status)
        VALUES (?, ?, 'blocked')
      `, [req.user.id, userId]);
    }

    res.json({ message: 'User blocked successfully' });

  } catch (error) {
    console.error('Block user error:', error);
    res.status(500).json({ message: 'Failed to block user' });
  }
});

// Unblock user
router.delete('/block/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    // Find blocked connection
    const connection = await db.get(`
      SELECT id FROM connections 
      WHERE requester_id = ? AND receiver_id = ? AND status = 'blocked'
    `, [req.user.id, userId]);

    if (!connection) {
      return res.status(404).json({ message: 'User is not blocked' });
    }

    // Remove the blocked connection
    await db.run('DELETE FROM connections WHERE id = ?', [connection.id]);

    res.json({ message: 'User unblocked successfully' });

  } catch (error) {
    console.error('Unblock user error:', error);
    res.status(500).json({ message: 'Failed to unblock user' });
  }
});

// Get mutual connections
router.get('/mutual/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const mutualConnections = await db.all(`
      SELECT DISTINCT
        u.id, u.first_name, u.last_name, u.headline, 
        u.profile_picture, u.location, u.is_verified
      FROM users u
      WHERE u.id IN (
        SELECT CASE 
          WHEN c1.requester_id = ? THEN c1.receiver_id 
          ELSE c1.requester_id 
        END
        FROM connections c1 
        WHERE (c1.requester_id = ? OR c1.receiver_id = ?) 
          AND c1.status = 'accepted'
      )
      AND u.id IN (
        SELECT CASE 
          WHEN c2.requester_id = ? THEN c2.receiver_id 
          ELSE c2.requester_id 
        END
        FROM connections c2 
        WHERE (c2.requester_id = ? OR c2.receiver_id = ?) 
          AND c2.status = 'accepted'
      )
      AND u.is_active = TRUE
      ORDER BY u.first_name, u.last_name
    `, [req.user.id, req.user.id, req.user.id, userId, userId, userId]);

    res.json({ mutualConnections });

  } catch (error) {
    console.error('Get mutual connections error:', error);
    res.status(500).json({ message: 'Failed to get mutual connections' });
  }
});

// Get connection suggestions
router.get('/suggestions', async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    // Get users who are not connected and have mutual connections or similar interests
    const suggestions = await db.all(`
      SELECT DISTINCT
        u.id, u.first_name, u.last_name, u.headline, 
        u.profile_picture, u.location, u.is_verified,
        COUNT(mutual.id) as mutual_connections_count
      FROM users u
      LEFT JOIN (
        SELECT DISTINCT
          CASE 
            WHEN c1.requester_id = ? THEN c1.receiver_id 
            ELSE c1.requester_id 
          END as mutual_id,
          CASE 
            WHEN c2.requester_id != ? THEN c2.receiver_id 
            ELSE c2.requester_id 
          END as id
        FROM connections c1 
        JOIN connections c2 ON (
          (c1.requester_id = c2.requester_id OR c1.requester_id = c2.receiver_id OR 
           c1.receiver_id = c2.requester_id OR c1.receiver_id = c2.receiver_id)
          AND c1.id != c2.id
        )
        WHERE (c1.requester_id = ? OR c1.receiver_id = ?) 
          AND c1.status = 'accepted' AND c2.status = 'accepted'
      ) mutual ON u.id = mutual.id
      WHERE u.id != ? 
        AND u.is_active = TRUE
        AND u.id NOT IN (
          SELECT CASE 
            WHEN requester_id = ? THEN receiver_id 
            ELSE requester_id 
          END
          FROM connections 
          WHERE (requester_id = ? OR receiver_id = ?)
        )
      GROUP BY u.id
      ORDER BY mutual_connections_count DESC, u.created_at DESC
      LIMIT ?
    `, [
      req.user.id, req.user.id, req.user.id, req.user.id, req.user.id,
      req.user.id, req.user.id, req.user.id, parseInt(limit)
    ]);

    res.json({ suggestions });

  } catch (error) {
    console.error('Get connection suggestions error:', error);
    res.status(500).json({ message: 'Failed to get connection suggestions' });
  }
});

module.exports = router;