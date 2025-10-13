const express = require('express');
const { body, validationResult } = require('express-validator');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { authenticateToken, requireResourceAccess } = require('../middleware/auth');

const router = express.Router();
const dbPath = path.join(__dirname, '../database/database.sqlite');
const db = new sqlite3.Database(dbPath);

// Get posts feed
router.get('/feed', authenticateToken, (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  // Get posts from connections and public posts
  db.all(
    `SELECT p.*, 
     u.email as user_email, 
     u.profile_data as user_profile,
     c.name as company_name,
     c.logo_url as company_logo
     FROM posts p
     JOIN users u ON p.user_id = u.id
     LEFT JOIN companies c ON p.company_id = c.id
     WHERE p.visibility = 'public' 
     OR p.user_id IN (
       SELECT CASE 
         WHEN requester_id = ? THEN receiver_id
         ELSE requester_id
       END
       FROM connections 
       WHERE (requester_id = ? OR receiver_id = ?) AND status = 'accepted'
     )
     OR p.user_id = ?
     ORDER BY p.created_at DESC
     LIMIT ? OFFSET ?`,
    [req.user.id, req.user.id, req.user.id, req.user.id, parseInt(limit), offset],
    (err, posts) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Get total count
      db.get(
        `SELECT COUNT(*) as total 
         FROM posts p
         WHERE p.visibility = 'public' 
         OR p.user_id IN (
           SELECT CASE 
             WHEN requester_id = ? THEN receiver_id
             ELSE requester_id
           END
           FROM connections 
           WHERE (requester_id = ? OR receiver_id = ?) AND status = 'accepted'
         )
         OR p.user_id = ?`,
        [req.user.id, req.user.id, req.user.id, req.user.id],
        (err, countResult) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          res.json({
            posts: posts.map(post => ({
              ...post,
              userProfile: JSON.parse(post.user_profile || '{}')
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

// Create new post
router.post('/', authenticateToken, [
  body('content').notEmpty().trim(),
  body('visibility').optional().isIn(['public', 'connections', 'company']),
  body('companyId').optional().isInt()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { content, visibility = 'public', companyId, mediaUrl, mediaType } = req.body;

  // If posting to a company, verify user has access
  if (companyId) {
    // Check if user owns the company or is an employee
    db.get(
      'SELECT id FROM companies WHERE id = ? AND (owner_id = ? OR id IN (SELECT company_id FROM employees WHERE user_id = ? AND status = "active"))',
      [companyId, req.user.id, req.user.id],
      (err, company) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        if (!company) {
          return res.status(403).json({ error: 'Access denied to this company' });
        }

        createPost();
      }
    );
  } else {
    createPost();
  }

  function createPost() {
    db.run(
      'INSERT INTO posts (user_id, company_id, content, media_url, media_type, visibility) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, companyId || null, content, mediaUrl || null, mediaType || null, visibility],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to create post' });
        }

        res.status(201).json({
          message: 'Post created successfully',
          postId: this.lastID
        });
      }
    );
  }
});

// Get post by ID
router.get('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  db.get(
    `SELECT p.*, 
     u.email as user_email, 
     u.profile_data as user_profile,
     c.name as company_name,
     c.logo_url as company_logo
     FROM posts p
     JOIN users u ON p.user_id = u.id
     LEFT JOIN companies c ON p.company_id = c.id
     WHERE p.id = ?`,
    [id],
    (err, post) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!post) {
        return res.status(404).json({ error: 'Post not found' });
      }

      res.json({
        ...post,
        userProfile: JSON.parse(post.user_profile || '{}')
      });
    }
  );
});

// Update post
router.put('/:id', authenticateToken, requireResourceAccess('post'), [
  body('content').optional().notEmpty().trim(),
  body('visibility').optional().isIn(['public', 'connections', 'company'])
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const updates = req.body;

  // Build dynamic update query
  const updateFields = [];
  const values = [];

  Object.keys(updates).forEach(key => {
    if (updates[key] !== undefined) {
      updateFields.push(`${key} = ?`);
      values.push(updates[key]);
    }
  });

  if (updateFields.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  values.push(id);

  db.run(
    `UPDATE posts SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    values,
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to update post' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Post not found' });
      }

      res.json({ message: 'Post updated successfully' });
    }
  );
});

// Delete post
router.delete('/:id', authenticateToken, requireResourceAccess('post'), (req, res) => {
  const { id } = req.params;

  db.run('DELETE FROM posts WHERE id = ?', [id], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Failed to delete post' });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    res.json({ message: 'Post deleted successfully' });
  });
});

// Like post
router.post('/:id/like', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Check if already liked
  db.get(
    'SELECT id FROM likes WHERE user_id = ? AND post_id = ?',
    [req.user.id, id],
    (err, existing) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (existing) {
        return res.status(400).json({ error: 'Post already liked' });
      }

      // Add like
      db.run(
        'INSERT INTO likes (user_id, post_id) VALUES (?, ?)',
        [req.user.id, id],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to like post' });
          }

          // Update likes count
          db.run(
            'UPDATE posts SET likes_count = likes_count + 1 WHERE id = ?',
            [id],
            function(err) {
              if (err) {
                return res.status(500).json({ error: 'Failed to update likes count' });
              }

              res.json({ message: 'Post liked successfully' });
            }
          );
        }
      );
    }
  );
});

// Unlike post
router.delete('/:id/like', authenticateToken, (req, res) => {
  const { id } = req.params;

  // Remove like
  db.run(
    'DELETE FROM likes WHERE user_id = ? AND post_id = ?',
    [req.user.id, id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (this.changes === 0) {
        return res.status(400).json({ error: 'Post not liked' });
      }

      // Update likes count
      db.run(
        'UPDATE posts SET likes_count = likes_count - 1 WHERE id = ?',
        [id],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to update likes count' });
          }

          res.json({ message: 'Post unliked successfully' });
        }
      );
    }
  );
});

// Get post comments
router.get('/:id/comments', authenticateToken, (req, res) => {
  const { id } = req.params;
  const { page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  db.all(
    `SELECT c.*, u.email as user_email, u.profile_data as user_profile
     FROM comments c
     JOIN users u ON c.user_id = u.id
     WHERE c.post_id = ?
     ORDER BY c.created_at ASC
     LIMIT ? OFFSET ?`,
    [id, parseInt(limit), offset],
    (err, comments) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Get total count
      db.get(
        'SELECT COUNT(*) as total FROM comments WHERE post_id = ?',
        [id],
        (err, countResult) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          res.json({
            comments: comments.map(comment => ({
              ...comment,
              userProfile: JSON.parse(comment.user_profile || '{}')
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

// Add comment to post
router.post('/:id/comments', authenticateToken, [
  body('content').notEmpty().trim()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { content } = req.body;

  // Check if post exists
  db.get('SELECT id FROM posts WHERE id = ?', [id], (err, post) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Add comment
    db.run(
      'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)',
      [id, req.user.id, content],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to add comment' });
        }

        // Update comments count
        db.run(
          'UPDATE posts SET comments_count = comments_count + 1 WHERE id = ?',
          [id],
          function(err) {
            if (err) {
              return res.status(500).json({ error: 'Failed to update comments count' });
            }

            res.status(201).json({
              message: 'Comment added successfully',
              commentId: this.lastID
            });
          }
        );
      }
    );
  });
});

// Like comment
router.post('/comments/:commentId/like', authenticateToken, (req, res) => {
  const { commentId } = req.params;

  // Check if already liked
  db.get(
    'SELECT id FROM likes WHERE user_id = ? AND comment_id = ?',
    [req.user.id, commentId],
    (err, existing) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (existing) {
        return res.status(400).json({ error: 'Comment already liked' });
      }

      // Add like
      db.run(
        'INSERT INTO likes (user_id, comment_id) VALUES (?, ?)',
        [req.user.id, commentId],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to like comment' });
          }

          // Update likes count
          db.run(
            'UPDATE comments SET likes_count = likes_count + 1 WHERE id = ?',
            [commentId],
            function(err) {
              if (err) {
                return res.status(500).json({ error: 'Failed to update likes count' });
              }

              res.json({ message: 'Comment liked successfully' });
            }
          );
        }
      );
    }
  );
});

// Unlike comment
router.delete('/comments/:commentId/like', authenticateToken, (req, res) => {
  const { commentId } = req.params;

  // Remove like
  db.run(
    'DELETE FROM likes WHERE user_id = ? AND comment_id = ?',
    [req.user.id, commentId],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (this.changes === 0) {
        return res.status(400).json({ error: 'Comment not liked' });
      }

      // Update likes count
      db.run(
        'UPDATE comments SET likes_count = likes_count - 1 WHERE id = ?',
        [commentId],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to update likes count' });
          }

          res.json({ message: 'Comment unliked successfully' });
        }
      );
    }
  );
});

module.exports = router;