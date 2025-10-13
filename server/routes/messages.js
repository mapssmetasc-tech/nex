const express = require('express');
const { body, validationResult } = require('express-validator');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const dbPath = path.join(__dirname, '../database/database.sqlite');
const db = new sqlite3.Database(dbPath);

// Get user's conversations
router.get('/conversations', authenticateToken, (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  db.all(
    `SELECT DISTINCT 
       CASE 
         WHEN sender_id = ? THEN receiver_id
         ELSE sender_id
       END as other_user_id,
       u.email as other_user_email,
       u.profile_data as other_user_profile,
       MAX(m.created_at) as last_message_time,
       (SELECT content FROM messages 
        WHERE (sender_id = ? AND receiver_id = other_user_id) 
           OR (sender_id = other_user_id AND receiver_id = ?)
        ORDER BY created_at DESC LIMIT 1) as last_message,
       (SELECT COUNT(*) FROM messages 
        WHERE receiver_id = ? AND sender_id = other_user_id AND read = FALSE) as unread_count
     FROM messages m
     JOIN users u ON (CASE WHEN m.sender_id = ? THEN m.receiver_id ELSE m.sender_id END) = u.id
     WHERE m.sender_id = ? OR m.receiver_id = ?
     GROUP BY other_user_id
     ORDER BY last_message_time DESC
     LIMIT ? OFFSET ?`,
    [req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, parseInt(limit), offset],
    (err, conversations) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Get total count
      db.get(
        `SELECT COUNT(DISTINCT CASE 
           WHEN sender_id = ? THEN receiver_id
           ELSE sender_id
         END) as total
         FROM messages 
         WHERE sender_id = ? OR receiver_id = ?`,
        [req.user.id, req.user.id, req.user.id],
        (err, countResult) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          res.json({
            conversations: conversations.map(conv => ({
              ...conv,
              otherUserProfile: JSON.parse(conv.other_user_profile || '{}')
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

// Get messages with a specific user
router.get('/:userId', authenticateToken, (req, res) => {
  const { userId } = req.params;
  const { page = 1, limit = 50 } = req.query;
  const offset = (page - 1) * limit;

  db.all(
    `SELECT m.*, 
     sender.email as sender_email, 
     sender.profile_data as sender_profile,
     receiver.email as receiver_email, 
     receiver.profile_data as receiver_profile
     FROM messages m
     JOIN users sender ON m.sender_id = sender.id
     JOIN users receiver ON m.receiver_id = receiver.id
     WHERE (m.sender_id = ? AND m.receiver_id = ?) 
        OR (m.sender_id = ? AND m.receiver_id = ?)
     ORDER BY m.created_at ASC
     LIMIT ? OFFSET ?`,
    [req.user.id, userId, userId, req.user.id, parseInt(limit), offset],
    (err, messages) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Mark messages as read
      db.run(
        'UPDATE messages SET read = TRUE WHERE receiver_id = ? AND sender_id = ? AND read = FALSE',
        [req.user.id, userId],
        function(err) {
          if (err) {
            console.error('Error marking messages as read:', err);
          }
        }
      );

      // Get total count
      db.get(
        `SELECT COUNT(*) as total 
         FROM messages 
         WHERE (sender_id = ? AND receiver_id = ?) 
            OR (sender_id = ? AND receiver_id = ?)`,
        [req.user.id, userId, userId, req.user.id],
        (err, countResult) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          res.json({
            messages: messages.map(msg => ({
              ...msg,
              senderProfile: JSON.parse(msg.sender_profile || '{}'),
              receiverProfile: JSON.parse(msg.receiver_profile || '{}')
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

// Send message
router.post('/', authenticateToken, [
  body('receiverId').isInt(),
  body('content').notEmpty().trim()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { receiverId, content } = req.body;

  if (req.user.id === parseInt(receiverId)) {
    return res.status(400).json({ error: 'Cannot send message to yourself' });
  }

  // Check if receiver exists
  db.get('SELECT id FROM users WHERE id = ?', [receiverId], (err, receiver) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!receiver) {
      return res.status(404).json({ error: 'Receiver not found' });
    }

    // Create message
    db.run(
      'INSERT INTO messages (sender_id, receiver_id, content) VALUES (?, ?, ?)',
      [req.user.id, receiverId, content],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to send message' });
        }

        res.status(201).json({
          message: 'Message sent successfully',
          messageId: this.lastID
        });
      }
    );
  });
});

// Mark message as read
router.put('/:id/read', authenticateToken, (req, res) => {
  const { id } = req.params;

  db.run(
    'UPDATE messages SET read = TRUE WHERE id = ? AND receiver_id = ?',
    [id, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Message not found' });
      }

      res.json({ message: 'Message marked as read' });
    }
  );
});

// Delete message
router.delete('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  db.run(
    'DELETE FROM messages WHERE id = ? AND (sender_id = ? OR receiver_id = ?)',
    [id, req.user.id, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Message not found' });
      }

      res.json({ message: 'Message deleted successfully' });
    }
  );
});

// Get unread message count
router.get('/unread/count', authenticateToken, (req, res) => {
  db.get(
    'SELECT COUNT(*) as count FROM messages WHERE receiver_id = ? AND read = FALSE',
    [req.user.id],
    (err, result) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json({ unreadCount: result.count });
    }
  );
});

module.exports = router;