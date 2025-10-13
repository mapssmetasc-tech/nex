const express = require('express');
const router = express.Router();
const { db } = require('../config/database');
const { generateToken, hashPassword, comparePassword } = require('../utils/helpers');
const { registerValidation, loginValidation, validate } = require('../middleware/validation');
const { protect } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
router.post('/register', registerValidation, validate, async (req, res) => {
  try {
    const { email, password, first_name, last_name, role = 'individual' } = req.body;

    // Check if user already exists
    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    // Hash password
    const hashedPassword = await hashPassword(password);
    
    // Generate verification token
    const verificationToken = uuidv4();

    // Create user
    const result = db.prepare(`
      INSERT INTO users (email, password, first_name, last_name, role, verification_token)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(email, hashedPassword, first_name, last_name, role, verificationToken);

    const user = db.prepare('SELECT id, email, first_name, last_name, role FROM users WHERE id = ?').get(result.lastInsertRowid);

    // Generate token
    const token = generateToken(user.id);

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
router.post('/login', loginValidation, validate, async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check if user exists
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await comparePassword(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Update last login
    db.prepare('UPDATE users SET last_login = ? WHERE id = ?').run(Math.floor(Date.now() / 1000), user.id);

    // Generate token
    const token = generateToken(user.id);

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
        avatar: user.avatar_url,
        verified: user.verified === 1
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// @route   GET /api/auth/me
// @desc    Get current user
// @access  Private
router.get('/me', protect, (req, res) => {
  try {
    const user = db.prepare(`
      SELECT id, email, first_name, last_name, role, phone, avatar_url, bio, 
             headline, location, website, linkedin_url, twitter_url, skills, 
             experience, education, verified, email_verified
      FROM users WHERE id = ?
    `).get(req.user.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
        phone: user.phone,
        avatar: user.avatar_url,
        bio: user.bio,
        headline: user.headline,
        location: user.location,
        website: user.website,
        linkedinUrl: user.linkedin_url,
        twitterUrl: user.twitter_url,
        skills: user.skills ? JSON.parse(user.skills) : [],
        experience: user.experience ? JSON.parse(user.experience) : [],
        education: user.education ? JSON.parse(user.education) : [],
        verified: user.verified === 1,
        emailVerified: user.email_verified === 1
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/auth/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', protect, async (req, res) => {
  try {
    const {
      first_name, last_name, phone, bio, headline, location, website,
      linkedin_url, twitter_url, skills, experience, education
    } = req.body;

    const updates = [];
    const values = [];

    if (first_name !== undefined) { updates.push('first_name = ?'); values.push(first_name); }
    if (last_name !== undefined) { updates.push('last_name = ?'); values.push(last_name); }
    if (phone !== undefined) { updates.push('phone = ?'); values.push(phone); }
    if (bio !== undefined) { updates.push('bio = ?'); values.push(bio); }
    if (headline !== undefined) { updates.push('headline = ?'); values.push(headline); }
    if (location !== undefined) { updates.push('location = ?'); values.push(location); }
    if (website !== undefined) { updates.push('website = ?'); values.push(website); }
    if (linkedin_url !== undefined) { updates.push('linkedin_url = ?'); values.push(linkedin_url); }
    if (twitter_url !== undefined) { updates.push('twitter_url = ?'); values.push(twitter_url); }
    if (skills !== undefined) { updates.push('skills = ?'); values.push(JSON.stringify(skills)); }
    if (experience !== undefined) { updates.push('experience = ?'); values.push(JSON.stringify(experience)); }
    if (education !== undefined) { updates.push('education = ?'); values.push(JSON.stringify(education)); }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updates.push('updated_at = ?');
    values.push(Math.floor(Date.now() / 1000));
    values.push(req.user.id);

    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);

    const updatedUser = db.prepare(`
      SELECT id, email, first_name, last_name, role, phone, avatar_url, bio, 
             headline, location, website, linkedin_url, twitter_url, skills, 
             experience, education, verified
      FROM users WHERE id = ?
    `).get(req.user.id);

    res.json({
      success: true,
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        firstName: updatedUser.first_name,
        lastName: updatedUser.last_name,
        role: updatedUser.role,
        phone: updatedUser.phone,
        avatar: updatedUser.avatar_url,
        bio: updatedUser.bio,
        headline: updatedUser.headline,
        location: updatedUser.location,
        website: updatedUser.website,
        linkedinUrl: updatedUser.linkedin_url,
        twitterUrl: updatedUser.twitter_url,
        skills: updatedUser.skills ? JSON.parse(updatedUser.skills) : [],
        experience: updatedUser.experience ? JSON.parse(updatedUser.experience) : [],
        education: updatedUser.education ? JSON.parse(updatedUser.education) : [],
        verified: updatedUser.verified === 1
      }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
