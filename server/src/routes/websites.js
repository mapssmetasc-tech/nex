const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { requireCompanyAccess, requirePermission } = require('../middleware/auth');

const router = express.Router();

// Get website templates
router.get('/templates', async (req, res) => {
  try {
    const { category, isPremium, limit = 20, offset = 0 } = req.query;

    let query = `
      SELECT * FROM website_templates
      WHERE is_active = TRUE
    `;
    
    const params = [];

    if (category) {
      query += ` AND category = ?`;
      params.push(category);
    }

    if (isPremium !== undefined) {
      query += ` AND is_premium = ?`;
      params.push(isPremium === 'true');
    }

    query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const templates = await db.all(query, params);

    // Parse template data
    templates.forEach(template => {
      template.template_data = template.template_data ? JSON.parse(template.template_data) : {};
    });

    res.json({ templates });

  } catch (error) {
    console.error('Get templates error:', error);
    res.status(500).json({ message: 'Failed to get templates' });
  }
});

// Get company website
router.get('/:companyId/website', requireCompanyAccess, requirePermission('view_website'), async (req, res) => {
  try {
    const { companyId } = req.params;

    const website = await db.get(`
      SELECT 
        uw.*,
        wt.name as template_name,
        wt.category as template_category
      FROM user_websites uw
      LEFT JOIN website_templates wt ON uw.template_id = wt.id
      WHERE uw.company_id = ?
    `, [companyId]);

    if (website) {
      website.content_data = website.content_data ? JSON.parse(website.content_data) : {};
    }

    res.json({ website });

  } catch (error) {
    console.error('Get website error:', error);
    res.status(500).json({ message: 'Failed to get website' });
  }
});

// Create/Update company website
router.put('/:companyId/website', requireCompanyAccess, requirePermission('manage_website'), [
  body('title').optional().trim().isLength({ max: 200 }),
  body('description').optional().trim().isLength({ max: 500 }),
  body('templateId').optional().isInt(),
  body('contentData').optional().isObject(),
  body('customCss').optional().isString(),
  body('seoTitle').optional().trim().isLength({ max: 200 }),
  body('seoDescription').optional().trim().isLength({ max: 300 }),
  body('seoKeywords').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { companyId } = req.params;
    const {
      templateId, title, description, contentData, customCss,
      seoTitle, seoDescription, seoKeywords, isPublished = false
    } = req.body;

    // Check if website exists
    const existingWebsite = await db.get(
      'SELECT id FROM user_websites WHERE company_id = ?',
      [companyId]
    );

    if (existingWebsite) {
      // Update existing website
      await db.run(`
        UPDATE user_websites SET
          template_id = COALESCE(?, template_id),
          title = COALESCE(?, title),
          description = COALESCE(?, description),
          content_data = COALESCE(?, content_data),
          custom_css = COALESCE(?, custom_css),
          seo_title = COALESCE(?, seo_title),
          seo_description = COALESCE(?, seo_description),
          seo_keywords = COALESCE(?, seo_keywords),
          is_published = COALESCE(?, is_published),
          updated_at = CURRENT_TIMESTAMP
        WHERE company_id = ?
      `, [
        templateId, title, description, 
        contentData ? JSON.stringify(contentData) : null,
        customCss, seoTitle, seoDescription, seoKeywords, 
        isPublished, companyId
      ]);
    } else {
      // Create new website
      await db.run(`
        INSERT INTO user_websites (
          company_id, template_id, title, description, content_data,
          custom_css, seo_title, seo_description, seo_keywords, is_published
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        companyId, templateId, title, description,
        contentData ? JSON.stringify(contentData) : null,
        customCss, seoTitle, seoDescription, seoKeywords, isPublished
      ]);
    }

    res.json({ message: 'Website saved successfully' });

  } catch (error) {
    console.error('Save website error:', error);
    res.status(500).json({ message: 'Failed to save website' });
  }
});

// Publish/Unpublish website
router.post('/:companyId/website/publish', requireCompanyAccess, requirePermission('manage_website'), [
  body('isPublished').isBoolean().withMessage('isPublished must be boolean')
], async (req, res) => {
  try {
    const { companyId } = req.params;
    const { isPublished } = req.body;

    const website = await db.get(
      'SELECT id FROM user_websites WHERE company_id = ?',
      [companyId]
    );

    if (!website) {
      return res.status(404).json({ message: 'Website not found' });
    }

    await db.run(
      'UPDATE user_websites SET is_published = ?, updated_at = CURRENT_TIMESTAMP WHERE company_id = ?',
      [isPublished, companyId]
    );

    res.json({ 
      message: `Website ${isPublished ? 'published' : 'unpublished'} successfully` 
    });

  } catch (error) {
    console.error('Publish website error:', error);
    res.status(500).json({ message: 'Failed to publish website' });
  }
});

// Get public website (no auth required)
router.get('/public/:domain', async (req, res) => {
  try {
    const { domain } = req.params;

    const website = await db.get(`
      SELECT 
        uw.*,
        c.name as company_name, c.description as company_description,
        c.logo, c.phone, c.email as company_email, c.address,
        c.city, c.state, c.country,
        wt.name as template_name, wt.template_data
      FROM user_websites uw
      JOIN companies c ON uw.company_id = c.id
      LEFT JOIN website_templates wt ON uw.template_id = wt.id
      WHERE uw.domain = ? AND uw.is_published = TRUE AND c.is_active = TRUE
    `, [domain]);

    if (!website) {
      return res.status(404).json({ message: 'Website not found' });
    }

    // Parse JSON data
    website.content_data = website.content_data ? JSON.parse(website.content_data) : {};
    website.template_data = website.template_data ? JSON.parse(website.template_data) : {};

    res.json({ website });

  } catch (error) {
    console.error('Get public website error:', error);
    res.status(500).json({ message: 'Failed to get website' });
  }
});

// Generate website domain
router.post('/:companyId/website/domain', requireCompanyAccess, requirePermission('manage_website'), [
  body('subdomain').trim().isLength({ min: 3, max: 50 }).matches(/^[a-z0-9-]+$/).withMessage('Invalid subdomain format')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { companyId } = req.params;
    const { subdomain } = req.body;

    // Check if subdomain is available
    const existingDomain = await db.get(
      'SELECT id FROM user_websites WHERE domain = ?',
      [`${subdomain}.businessnetwork.com`]
    );

    if (existingDomain) {
      return res.status(409).json({ message: 'Subdomain already taken' });
    }

    const fullDomain = `${subdomain}.businessnetwork.com`;

    // Update or create website with domain
    const existingWebsite = await db.get(
      'SELECT id FROM user_websites WHERE company_id = ?',
      [companyId]
    );

    if (existingWebsite) {
      await db.run(
        'UPDATE user_websites SET domain = ?, updated_at = CURRENT_TIMESTAMP WHERE company_id = ?',
        [fullDomain, companyId]
      );
    } else {
      await db.run(`
        INSERT INTO user_websites (company_id, domain, title)
        VALUES (?, ?, ?)
      `, [companyId, fullDomain, 'My Business Website']);
    }

    res.json({ 
      message: 'Domain assigned successfully',
      domain: fullDomain 
    });

  } catch (error) {
    console.error('Generate domain error:', error);
    res.status(500).json({ message: 'Failed to generate domain' });
  }
});

module.exports = router;