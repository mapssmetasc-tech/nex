const express = require('express');
const router = express.Router();
const { db } = require('../config/database');
const { protect } = require('../middleware/auth');
const { postValidation, validate } = require('../middleware/validation');

// @route   POST /api/posts
// @desc    Create a new post
// @access  Private
router.post('/', protect, postValidation, validate, (req, res) => {
  try {
    const { content, company_id, media_url, media_type, visibility = 'public' } = req.body;

    const result = db.prepare(`
      INSERT INTO posts (user_id, company_id, content, media_url, media_type, visibility)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(req.user.id, company_id || null, content, media_url || null, media_type || null, visibility);

    const post = db.prepare(`
      SELECT p.*, u.first_name, u.last_name, u.avatar_url, u.headline,
             c.name as company_name, c.logo_url as company_logo
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN companies c ON p.company_id = c.id
      WHERE p.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      post: formatPost(post)
    });
  } catch (error) {
    console.error('Create post error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/posts
// @desc    Get feed posts
// @access  Public
router.get('/', (req, res) => {
  try {
    const { page = 1, limit = 20, user_id, company_id } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT p.*, u.first_name, u.last_name, u.avatar_url, u.headline,
             c.name as company_name, c.logo_url as company_logo
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN companies c ON p.company_id = c.id
      WHERE p.visibility = 'public'
    `;
    const params = [];

    if (user_id) {
      query += ' AND p.user_id = ?';
      params.push(user_id);
    }

    if (company_id) {
      query += ' AND p.company_id = ?';
      params.push(company_id);
    }

    query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const posts = db.prepare(query).all(...params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as count FROM posts WHERE visibility = ?';
    const countParams = ['public'];
    if (user_id) {
      countQuery += ' AND user_id = ?';
      countParams.push(user_id);
    }
    if (company_id) {
      countQuery += ' AND company_id = ?';
      countParams.push(company_id);
    }
    const total = db.prepare(countQuery).get(...countParams).count;

    res.json({
      success: true,
      posts: posts.map(formatPost),
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get posts error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/posts/:id
// @desc    Get post by ID
// @access  Public
router.get('/:id', (req, res) => {
  try {
    const post = db.prepare(`
      SELECT p.*, u.first_name, u.last_name, u.avatar_url, u.headline,
             c.name as company_name, c.logo_url as company_logo
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN companies c ON p.company_id = c.id
      WHERE p.id = ?
    `).get(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    // Get comments
    const comments = db.prepare(`
      SELECT c.*, u.first_name, u.last_name, u.avatar_url
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.post_id = ?
      ORDER BY c.created_at DESC
    `).all(req.params.id);

    res.json({
      success: true,
      post: {
        ...formatPost(post),
        comments: comments.map(c => ({
          id: c.id,
          content: c.content,
          user: {
            name: `${c.first_name} ${c.last_name}`,
            avatar: c.avatar_url
          },
          createdAt: c.created_at
        }))
      }
    });
  } catch (error) {
    console.error('Get post error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/posts/:id/like
// @desc    Like/unlike a post
// @access  Private
router.post('/:id/like', protect, (req, res) => {
  try {
    const post = db.prepare('SELECT id, likes_count FROM posts WHERE id = ?').get(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    // Check if already liked
    const existingLike = db.prepare('SELECT id FROM post_likes WHERE post_id = ? AND user_id = ?')
      .get(req.params.id, req.user.id);

    if (existingLike) {
      // Unlike
      db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?').run(req.params.id, req.user.id);
      db.prepare('UPDATE posts SET likes_count = likes_count - 1 WHERE id = ?').run(req.params.id);
      
      res.json({
        success: true,
        liked: false,
        likesCount: post.likes_count - 1
      });
    } else {
      // Like
      db.prepare('INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)').run(req.params.id, req.user.id);
      db.prepare('UPDATE posts SET likes_count = likes_count + 1 WHERE id = ?').run(req.params.id);
      
      res.json({
        success: true,
        liked: true,
        likesCount: post.likes_count + 1
      });
    }
  } catch (error) {
    console.error('Like post error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/posts/:id/comment
// @desc    Add comment to post
// @access  Private
router.post('/:id/comment', protect, (req, res) => {
  try {
    const { content } = req.body;

    if (!content || content.trim() === '') {
      return res.status(400).json({ message: 'Comment content is required' });
    }

    const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const result = db.prepare('INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)')
      .run(req.params.id, req.user.id, content);

    db.prepare('UPDATE posts SET comments_count = comments_count + 1 WHERE id = ?').run(req.params.id);

    const comment = db.prepare(`
      SELECT c.*, u.first_name, u.last_name, u.avatar_url
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      comment: {
        id: comment.id,
        content: comment.content,
        user: {
          name: `${comment.first_name} ${comment.last_name}`,
          avatar: comment.avatar_url
        },
        createdAt: comment.created_at
      }
    });
  } catch (error) {
    console.error('Comment post error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/posts/:id
// @desc    Delete post
// @access  Private (owner only)
router.delete('/:id', protect, (req, res) => {
  try {
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    if (post.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this post' });
    }

    db.prepare('DELETE FROM posts WHERE id = ?').run(req.params.id);

    res.json({
      success: true,
      message: 'Post deleted successfully'
    });
  } catch (error) {
    console.error('Delete post error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function to format post data
function formatPost(post) {
  return {
    id: post.id,
    content: post.content,
    mediaUrl: post.media_url,
    mediaType: post.media_type,
    likesCount: post.likes_count,
    commentsCount: post.comments_count,
    sharesCount: post.shares_count,
    visibility: post.visibility,
    user: {
      id: post.user_id,
      name: `${post.first_name} ${post.last_name}`,
      avatar: post.avatar_url,
      headline: post.headline
    },
    company: post.company_id ? {
      id: post.company_id,
      name: post.company_name,
      logo: post.company_logo
    } : null,
    createdAt: post.created_at,
    updatedAt: post.updated_at
  };
}

module.exports = router;
