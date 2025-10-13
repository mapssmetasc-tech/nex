const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { 
  hashPassword, 
  comparePassword, 
  generateToken, 
  generateRandomToken 
} = require('../utils/auth');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Validation middleware
const validateRegistration = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('firstName').trim().isLength({ min: 1 }).withMessage('First name required'),
  body('lastName').trim().isLength({ min: 1 }).withMessage('Last name required'),
  body('role').isIn(['individual', 'business_owner']).withMessage('Invalid role')
];

const validateLogin = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required')
];

// Register
router.post('/register', validateRegistration, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { email, password, firstName, lastName, role } = req.body;

    // Check if user already exists
    const existingUser = await db.get('SELECT id FROM users WHERE email = ?', [email]);
    if (existingUser) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    // Hash password
    const hashedPassword = await hashPassword(password);
    
    // Generate verification token
    const verificationToken = generateRandomToken();

    // Create user
    const result = await db.run(`
      INSERT INTO users (
        email, password, role, first_name, last_name, 
        email_verification_token, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [email, hashedPassword, role, firstName, lastName, verificationToken, true]);

    // Generate JWT token
    const token = generateToken(result.id, email, role);

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: result.id,
        email,
        firstName,
        lastName,
        role,
        isVerified: false
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Registration failed' });
  }
});

// Login
router.post('/login', validateLogin, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { email, password } = req.body;

    // Get user
    const user = await db.get(`
      SELECT 
        id, email, password, role, first_name, last_name, 
        is_active, email_verified, profile_picture
      FROM users 
      WHERE email = ?
    `, [email]);

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (!user.is_active) {
      return res.status(401).json({ message: 'Account is deactivated' });
    }

    // Check password
    const isValidPassword = await comparePassword(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Update last login
    await db.run('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);

    // Generate token
    const token = generateToken(user.id, user.email, user.role);

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
        isVerified: user.email_verified,
        profilePicture: user.profile_picture
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Login failed' });
  }
});

// Get current user
router.get('/me', authenticateToken, async (req, res) => {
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
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Failed to get user' });
  }
});

// Refresh token
router.post('/refresh', authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    const newToken = generateToken(user.id, user.email, user.role);
    
    res.json({ 
      message: 'Token refreshed',
      token: newToken 
    });

  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({ message: 'Token refresh failed' });
  }
});

// Logout (client-side token removal, but we can log it)
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    // Could implement token blacklisting here if needed
    res.json({ message: 'Logout successful' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ message: 'Logout failed' });
  }
});

// Request password reset
router.post('/forgot-password', [
  body('email').isEmail().normalizeEmail()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Valid email required', 
        errors: errors.array() 
      });
    }

    const { email } = req.body;
    
    const user = await db.get('SELECT id FROM users WHERE email = ?', [email]);
    
    // Always return success for security (don't reveal if email exists)
    if (user) {
      const resetToken = generateRandomToken();
      const resetExpires = new Date(Date.now() + 3600000); // 1 hour

      await db.run(`
        UPDATE users 
        SET password_reset_token = ?, password_reset_expires = ?
        WHERE id = ?
      `, [resetToken, resetExpires, user.id]);

      // TODO: Send email with reset link
      console.log(`Password reset token for ${email}: ${resetToken}`);
    }

    res.json({ 
      message: 'If the email exists, a password reset link has been sent' 
    });

  } catch (error) {
    console.error('Password reset request error:', error);
    res.status(500).json({ message: 'Password reset request failed' });
  }
});

// Reset password
router.post('/reset-password', [
  body('token').notEmpty().withMessage('Reset token required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { token, password } = req.body;

    const user = await db.get(`
      SELECT id FROM users 
      WHERE password_reset_token = ? 
      AND password_reset_expires > CURRENT_TIMESTAMP
    `, [token]);

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset token' });
    }

    const hashedPassword = await hashPassword(password);

    await db.run(`
      UPDATE users 
      SET password = ?, password_reset_token = NULL, password_reset_expires = NULL
      WHERE id = ?
    `, [hashedPassword, user.id]);

    res.json({ message: 'Password reset successful' });

  } catch (error) {
    console.error('Password reset error:', error);
    res.status(500).json({ message: 'Password reset failed' });
  }
});

module.exports = router;