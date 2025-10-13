const express = require('express');
const { body, validationResult } = require('express-validator');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../config/database');

const router = express.Router();

// Configure multer for post media uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/posts');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image and video files are allowed'));
    }
  }
});

// Get feed posts
router.get('/feed', async (req, res) => {
  try {
    const { limit = 20, offset = 0 } = req.query;

    // Get posts from user's connections and companies they follow
    const posts = await db.all(`
      SELECT 
        p.*,
        u.first_name, u.last_name, u.profile_picture, u.headline,
        c.name as company_name, c.logo as company_logo,
        pl.id as user_liked,
        (SELECT COUNT(*) FROM post_comments WHERE post_id = p.id) as comments_count
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN companies c ON p.company_id = c.id
      LEFT JOIN post_likes pl ON p.id = pl.post_id AND pl.user_id = ?
      WHERE p.is_active = TRUE
        AND (
          p.visibility = 'public' OR
          (p.visibility = 'connections' AND p.user_id IN (
            SELECT CASE 
              WHEN requester_id = ? THEN receiver_id 
              ELSE requester_id 
            END
            FROM connections 
            WHERE (requester_id = ? OR receiver_id = ?) AND status = 'accepted'
          )) OR
          p.user_id = ?
        )
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?
    `, [
      req.user.id, req.user.id, req.user.id, req.user.id, req.user.id,
      parseInt(limit), parseInt(offset)
    ]);

    // Parse media URLs
    posts.forEach(post => {
      post.media_urls = post.media_urls ? JSON.parse(post.media_urls) : [];
      post.user_liked = !!post.user_liked;
    });

    res.json({ posts });

  } catch (error) {
    console.error('Get feed error:', error);
    res.status(500).json({ message: 'Failed to get feed' });
  }
});

// Get user's posts
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 20, offset = 0 } = req.query;

    // Check if user can view these posts (public, connections, or own posts)
    const isConnection = await db.get(`
      SELECT id FROM connections 
      WHERE (requester_id = ? AND receiver_id = ?) 
         OR (requester_id = ? AND receiver_id = ?)
         AND status = 'accepted'
    `, [req.user.id, userId, userId, req.user.id]);

    const isOwnProfile = userId == req.user.id;

    let visibilityCondition = "p.visibility = 'public'";
    if (isOwnProfile) {
      visibilityCondition = "1=1"; // Show all posts for own profile
    } else if (isConnection) {
      visibilityCondition = "p.visibility IN ('public', 'connections')";
    }

    const posts = await db.all(`
      SELECT 
        p.*,
        u.first_name, u.last_name, u.profile_picture, u.headline,
        c.name as company_name, c.logo as company_logo,
        pl.id as user_liked,
        (SELECT COUNT(*) FROM post_comments WHERE post_id = p.id) as comments_count
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN companies c ON p.company_id = c.id
      LEFT JOIN post_likes pl ON p.id = pl.post_id AND pl.user_id = ?
      WHERE p.user_id = ? AND p.is_active = TRUE AND (${visibilityCondition})
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?
    `, [req.user.id, userId, parseInt(limit), parseInt(offset)]);

    // Parse media URLs
    posts.forEach(post => {
      post.media_urls = post.media_urls ? JSON.parse(post.media_urls) : [];
      post.user_liked = !!post.user_liked;
    });

    res.json({ posts });

  } catch (error) {
    console.error('Get user posts error:', error);
    res.status(500).json({ message: 'Failed to get user posts' });
  }
});

// Create post
router.post('/', upload.array('media', 5), [
  body('content').trim().isLength({ min: 1, max: 5000 }).withMessage('Content is required and must be less than 5000 characters'),
  body('postType').optional().isIn(['text', 'image', 'video', 'link', 'job', 'event']),
  body('visibility').optional().isIn(['public', 'connections', 'company']),
  body('companyId').optional().isInt()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { content, postType = 'text', visibility = 'public', companyId } = req.body;

    // If posting on behalf of company, verify access
    if (companyId) {
      const companyAccess = await db.get(`
        SELECT c.id FROM companies c
        LEFT JOIN employees e ON c.id = e.company_id AND e.user_id = ?
        WHERE c.id = ? AND (c.owner_id = ? OR e.id IS NOT NULL)
      `, [req.user.id, companyId, req.user.id]);

      if (!companyAccess) {
        return res.status(403).json({ message: 'No access to post on behalf of this company' });
      }
    }

    // Process uploaded media
    let mediaUrls = [];
    if (req.files && req.files.length > 0) {
      mediaUrls = req.files.map(file => `/uploads/posts/${file.filename}`);
    }

    // Determine post type based on media
    let finalPostType = postType;
    if (mediaUrls.length > 0 && postType === 'text') {
      const firstFile = req.files[0];
      finalPostType = firstFile.mimetype.startsWith('image/') ? 'image' : 'video';
    }

    // Create post
    const result = await db.run(`
      INSERT INTO posts (
        user_id, company_id, content, media_urls, post_type, visibility
      ) VALUES (?, ?, ?, ?, ?, ?)
    `, [
      req.user.id, companyId || null, content, 
      JSON.stringify(mediaUrls), finalPostType, visibility
    ]);

    // Get the created post with user info
    const post = await db.get(`
      SELECT 
        p.*,
        u.first_name, u.last_name, u.profile_picture, u.headline,
        c.name as company_name, c.logo as company_logo
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN companies c ON p.company_id = c.id
      WHERE p.id = ?
    `, [result.id]);

    post.media_urls = JSON.parse(post.media_urls);
    post.user_liked = false;
    post.comments_count = 0;

    // Emit real-time notification to connections
    const io = req.app.get('io');
    io.emit('new_post', { post });

    res.status(201).json({
      message: 'Post created successfully',
      post
    });

  } catch (error) {
    console.error('Create post error:', error);
    res.status(500).json({ message: 'Failed to create post' });
  }
});

// Get post by ID
router.get('/:postId', async (req, res) => {
  try {
    const { postId } = req.params;

    const post = await db.get(`
      SELECT 
        p.*,
        u.first_name, u.last_name, u.profile_picture, u.headline,
        c.name as company_name, c.logo as company_logo,
        pl.id as user_liked,
        (SELECT COUNT(*) FROM post_comments WHERE post_id = p.id) as comments_count
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN companies c ON p.company_id = c.id
      LEFT JOIN post_likes pl ON p.id = pl.post_id AND pl.user_id = ?
      WHERE p.id = ? AND p.is_active = TRUE
    `, [req.user.id, postId]);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    // Check visibility permissions
    if (post.visibility === 'connections' && post.user_id !== req.user.id) {
      const isConnection = await db.get(`
        SELECT id FROM connections 
        WHERE (requester_id = ? AND receiver_id = ?) 
           OR (requester_id = ? AND receiver_id = ?)
           AND status = 'accepted'
      `, [req.user.id, post.user_id, post.user_id, req.user.id]);

      if (!isConnection) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    post.media_urls = post.media_urls ? JSON.parse(post.media_urls) : [];
    post.user_liked = !!post.user_liked;

    res.json({ post });

  } catch (error) {
    console.error('Get post error:', error);
    res.status(500).json({ message: 'Failed to get post' });
  }
});

// Update post
router.put('/:postId', [
  body('content').optional().trim().isLength({ min: 1, max: 5000 }),
  body('visibility').optional().isIn(['public', 'connections', 'company'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { postId } = req.params;
    const { content, visibility } = req.body;

    // Check if user owns the post
    const post = await db.get('SELECT user_id FROM posts WHERE id = ?', [postId]);
    if (!post || post.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    await db.run(`
      UPDATE posts SET
        content = COALESCE(?, content),
        visibility = COALESCE(?, visibility),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [content, visibility, postId]);

    res.json({ message: 'Post updated successfully' });

  } catch (error) {
    console.error('Update post error:', error);
    res.status(500).json({ message: 'Failed to update post' });
  }
});

// Delete post
router.delete('/:postId', async (req, res) => {
  try {
    const { postId } = req.params;

    // Check if user owns the post
    const post = await db.get('SELECT user_id, media_urls FROM posts WHERE id = ?', [postId]);
    if (!post || post.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Delete media files
    if (post.media_urls) {
      const mediaUrls = JSON.parse(post.media_urls);
      mediaUrls.forEach(url => {
        const filePath = path.join(__dirname, '../../', url);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      });
    }

    // Soft delete the post
    await db.run(
      'UPDATE posts SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [postId]
    );

    res.json({ message: 'Post deleted successfully' });

  } catch (error) {
    console.error('Delete post error:', error);
    res.status(500).json({ message: 'Failed to delete post' });
  }
});

// Like/Unlike post
router.post('/:postId/like', async (req, res) => {
  try {
    const { postId } = req.params;

    // Check if post exists and is accessible
    const post = await db.get('SELECT id, user_id, likes_count FROM posts WHERE id = ? AND is_active = TRUE', [postId]);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    // Check if already liked
    const existingLike = await db.get(
      'SELECT id FROM post_likes WHERE post_id = ? AND user_id = ?',
      [postId, req.user.id]
    );

    if (existingLike) {
      // Unlike
      await db.run('DELETE FROM post_likes WHERE id = ?', [existingLike.id]);
      await db.run('UPDATE posts SET likes_count = likes_count - 1 WHERE id = ?', [postId]);
      
      res.json({ 
        message: 'Post unliked successfully',
        liked: false,
        likesCount: post.likes_count - 1
      });
    } else {
      // Like
      await db.run(
        'INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)',
        [postId, req.user.id]
      );
      await db.run('UPDATE posts SET likes_count = likes_count + 1 WHERE id = ?', [postId]);

      // Send notification to post owner
      if (post.user_id !== req.user.id) {
        await db.run(`
          INSERT INTO notifications (user_id, type, title, message, data)
          VALUES (?, ?, ?, ?, ?)
        `, [
          post.user_id, 'post_liked', 'Post Liked',
          `${req.user.first_name} ${req.user.last_name} liked your post`,
          JSON.stringify({ postId, likerId: req.user.id })
        ]);

        // Emit real-time notification
        const io = req.app.get('io');
        io.to(`user_${post.user_id}`).emit('notification', {
          type: 'post_liked',
          title: 'Post Liked',
          message: `${req.user.first_name} ${req.user.last_name} liked your post`,
          data: { postId, likerId: req.user.id }
        });
      }

      res.json({ 
        message: 'Post liked successfully',
        liked: true,
        likesCount: post.likes_count + 1
      });
    }

  } catch (error) {
    console.error('Like post error:', error);
    res.status(500).json({ message: 'Failed to like/unlike post' });
  }
});

// Get post comments
router.get('/:postId/comments', async (req, res) => {
  try {
    const { postId } = req.params;
    const { limit = 20, offset = 0 } = req.query;

    const comments = await db.all(`
      SELECT 
        pc.*,
        u.first_name, u.last_name, u.profile_picture, u.headline
      FROM post_comments pc
      JOIN users u ON pc.user_id = u.id
      WHERE pc.post_id = ?
      ORDER BY pc.created_at ASC
      LIMIT ? OFFSET ?
    `, [postId, parseInt(limit), parseInt(offset)]);

    res.json({ comments });

  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({ message: 'Failed to get comments' });
  }
});

// Add comment to post
router.post('/:postId/comments', [
  body('content').trim().isLength({ min: 1, max: 1000 }).withMessage('Comment content is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { postId } = req.params;
    const { content, parentId } = req.body;

    // Check if post exists
    const post = await db.get('SELECT id, user_id FROM posts WHERE id = ? AND is_active = TRUE', [postId]);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    // Create comment
    const result = await db.run(`
      INSERT INTO post_comments (post_id, user_id, parent_id, content)
      VALUES (?, ?, ?, ?)
    `, [postId, req.user.id, parentId || null, content]);

    // Update post comments count
    await db.run('UPDATE posts SET comments_count = comments_count + 1 WHERE id = ?', [postId]);

    // Get the created comment with user info
    const comment = await db.get(`
      SELECT 
        pc.*,
        u.first_name, u.last_name, u.profile_picture, u.headline
      FROM post_comments pc
      JOIN users u ON pc.user_id = u.id
      WHERE pc.id = ?
    `, [result.id]);

    // Send notification to post owner
    if (post.user_id !== req.user.id) {
      await db.run(`
        INSERT INTO notifications (user_id, type, title, message, data)
        VALUES (?, ?, ?, ?, ?)
      `, [
        post.user_id, 'post_commented', 'New Comment',
        `${req.user.first_name} ${req.user.last_name} commented on your post`,
        JSON.stringify({ postId, commentId: result.id, commenterId: req.user.id })
      ]);

      // Emit real-time notification
      const io = req.app.get('io');
      io.to(`user_${post.user_id}`).emit('notification', {
        type: 'post_commented',
        title: 'New Comment',
        message: `${req.user.first_name} ${req.user.last_name} commented on your post`,
        data: { postId, commentId: result.id, commenterId: req.user.id }
      });
    }

    res.status(201).json({
      message: 'Comment added successfully',
      comment
    });

  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({ message: 'Failed to add comment' });
  }
});

// Delete comment
router.delete('/:postId/comments/:commentId', async (req, res) => {
  try {
    const { commentId } = req.params;

    // Check if user owns the comment
    const comment = await db.get('SELECT user_id, post_id FROM post_comments WHERE id = ?', [commentId]);
    if (!comment || comment.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Delete comment
    await db.run('DELETE FROM post_comments WHERE id = ?', [commentId]);

    // Update post comments count
    await db.run('UPDATE posts SET comments_count = comments_count - 1 WHERE id = ?', [comment.post_id]);

    res.json({ message: 'Comment deleted successfully' });

  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({ message: 'Failed to delete comment' });
  }
});

module.exports = router;