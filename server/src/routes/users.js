const express = require('express');
const { body, validationResult } = require('express-validator');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../config/database');
const { hashPassword } = require('../utils/auth');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/profiles');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${req.user.id}-${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Get user profile
router.get('/profile', async (req, res) => {
  try {
    const user = await db.get(`
      SELECT 
        id, email, role, first_name, last_name, profile_picture,
        headline, bio, location, website, phone, linkedin_url, twitter_url,
        skills, experience, education, is_verified, email_verified,
        created_at, last_login
      FROM users 
      WHERE id = ?
    `, [req.user.id]);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Parse JSON fields
    user.skills = user.skills ? JSON.parse(user.skills) : [];
    user.experience = user.experience ? JSON.parse(user.experience) : [];
    user.education = user.education ? JSON.parse(user.education) : [];

    res.json({ user });

  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Failed to get profile' });
  }
});

// Update user profile
router.put('/profile', [
  body('firstName').optional().trim().isLength({ min: 1 }),
  body('lastName').optional().trim().isLength({ min: 1 }),
  body('headline').optional().trim().isLength({ max: 200 }),
  body('bio').optional().trim().isLength({ max: 1000 }),
  body('location').optional().trim().isLength({ max: 200 }),
  body('website').optional().isURL(),
  body('phone').optional().trim().isLength({ max: 20 }),
  body('linkedinUrl').optional().isURL(),
  body('twitterUrl').optional().isURL(),
  body('skills').optional().isArray(),
  body('experience').optional().isArray(),
  body('education').optional().isArray()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const {
      firstName, lastName, headline, bio, location, website,
      phone, linkedinUrl, twitterUrl, skills, experience, education
    } = req.body;

    await db.run(`
      UPDATE users SET
        first_name = COALESCE(?, first_name),
        last_name = COALESCE(?, last_name),
        headline = COALESCE(?, headline),
        bio = COALESCE(?, bio),
        location = COALESCE(?, location),
        website = COALESCE(?, website),
        phone = COALESCE(?, phone),
        linkedin_url = COALESCE(?, linkedin_url),
        twitter_url = COALESCE(?, twitter_url),
        skills = COALESCE(?, skills),
        experience = COALESCE(?, experience),
        education = COALESCE(?, education),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      firstName, lastName, headline, bio, location, website,
      phone, linkedinUrl, twitterUrl,
      skills ? JSON.stringify(skills) : null,
      experience ? JSON.stringify(experience) : null,
      education ? JSON.stringify(education) : null,
      req.user.id
    ]);

    res.json({ message: 'Profile updated successfully' });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Failed to update profile' });
  }
});

// Upload profile picture
router.post('/profile/picture', upload.single('picture'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const pictureUrl = `/uploads/profiles/${req.file.filename}`;

    // Delete old profile picture if exists
    const oldUser = await db.get('SELECT profile_picture FROM users WHERE id = ?', [req.user.id]);
    if (oldUser.profile_picture) {
      const oldPath = path.join(__dirname, '../../', oldUser.profile_picture);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }

    await db.run(
      'UPDATE users SET profile_picture = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [pictureUrl, req.user.id]
    );

    res.json({ 
      message: 'Profile picture updated successfully',
      pictureUrl 
    });

  } catch (error) {
    console.error('Upload profile picture error:', error);
    res.status(500).json({ message: 'Failed to upload profile picture' });
  }
});

// Change password
router.put('/password', [
  body('currentPassword').notEmpty().withMessage('Current password required'),
  body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { currentPassword, newPassword } = req.body;

    // Get current password hash
    const user = await db.get('SELECT password FROM users WHERE id = ?', [req.user.id]);
    
    // Verify current password
    const { comparePassword } = require('../utils/auth');
    const isValidPassword = await comparePassword(currentPassword, user.password);
    
    if (!isValidPassword) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    // Hash new password
    const hashedPassword = await hashPassword(newPassword);

    await db.run(
      'UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [hashedPassword, req.user.id]
    );

    res.json({ message: 'Password changed successfully' });

  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ message: 'Failed to change password' });
  }
});

// Search users
router.get('/search', async (req, res) => {
  try {
    const { q, role, location, limit = 20, offset = 0 } = req.query;

    let query = `
      SELECT 
        id, first_name, last_name, email, headline, location,
        profile_picture, is_verified, role
      FROM users 
      WHERE is_active = TRUE AND id != ?
    `;
    const params = [req.user.id];

    if (q) {
      query += ` AND (first_name LIKE ? OR last_name LIKE ? OR headline LIKE ?)`;
      const searchTerm = `%${q}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    if (role) {
      query += ` AND role = ?`;
      params.push(role);
    }

    if (location) {
      query += ` AND location LIKE ?`;
      params.push(`%${location}%`);
    }

    query += ` ORDER BY is_verified DESC, created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const users = await db.all(query, params);

    res.json({ users });

  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ message: 'Failed to search users' });
  }
});

// Get user by ID (public profile)
router.get('/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await db.get(`
      SELECT 
        id, first_name, last_name, headline, bio, location,
        profile_picture, is_verified, role, website, linkedin_url,
        twitter_url, skills, experience, education, created_at
      FROM users 
      WHERE id = ? AND is_active = TRUE
    `, [userId]);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Parse JSON fields
    user.skills = user.skills ? JSON.parse(user.skills) : [];
    user.experience = user.experience ? JSON.parse(user.experience) : [];
    user.education = user.education ? JSON.parse(user.education) : [];

    // Check if users are connected
    const connection = await db.get(`
      SELECT status FROM connections 
      WHERE (requester_id = ? AND receiver_id = ?) 
         OR (requester_id = ? AND receiver_id = ?)
    `, [req.user.id, userId, userId, req.user.id]);

    user.connectionStatus = connection ? connection.status : null;

    res.json({ user });

  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Failed to get user' });
  }
});

// Get user's companies
router.get('/:userId/companies', async (req, res) => {
  try {
    const { userId } = req.params;

    // Get companies owned by user
    const ownedCompanies = await db.all(`
      SELECT 
        id, name, description, industry, logo, is_verified,
        created_at
      FROM companies 
      WHERE owner_id = ? AND is_active = TRUE
      ORDER BY created_at DESC
    `, [userId]);

    // Get companies where user is an employee
    const employeeCompanies = await db.all(`
      SELECT 
        c.id, c.name, c.description, c.industry, c.logo, c.is_verified,
        e.position, e.department, e.hire_date
      FROM companies c
      JOIN employees e ON c.id = e.company_id
      WHERE e.user_id = ? AND c.is_active = TRUE AND e.is_active = TRUE
      ORDER BY e.hire_date DESC
    `, [userId]);

    res.json({ 
      ownedCompanies,
      employeeCompanies 
    });

  } catch (error) {
    console.error('Get user companies error:', error);
    res.status(500).json({ message: 'Failed to get user companies' });
  }
});

// Deactivate account
router.delete('/account', async (req, res) => {
  try {
    await db.run(
      'UPDATE users SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [req.user.id]
    );

    res.json({ message: 'Account deactivated successfully' });

  } catch (error) {
    console.error('Deactivate account error:', error);
    res.status(500).json({ message: 'Failed to deactivate account' });
  }
});

module.exports = router;