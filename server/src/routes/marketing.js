const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { requireCompanyAccess, requirePermission } = require('../middleware/auth');

const router = express.Router();

// Get email campaigns for a company
router.get('/:companyId/campaigns', requireCompanyAccess, requirePermission('view_marketing'), async (req, res) => {
  try {
    const { companyId } = req.params;
    const { status, limit = 20, offset = 0 } = req.query;

    let query = `
      SELECT * FROM email_campaigns
      WHERE company_id = ?
    `;
    
    const params = [companyId];

    if (status) {
      query += ` AND status = ?`;
      params.push(status);
    }

    query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const campaigns = await db.all(query, params);

    res.json({ campaigns });

  } catch (error) {
    console.error('Get campaigns error:', error);
    res.status(500).json({ message: 'Failed to get campaigns' });
  }
});

// Get campaign by ID
router.get('/:companyId/campaigns/:campaignId', requireCompanyAccess, requirePermission('view_marketing'), async (req, res) => {
  try {
    const { companyId, campaignId } = req.params;

    const campaign = await db.get(`
      SELECT * FROM email_campaigns
      WHERE id = ? AND company_id = ?
    `, [campaignId, companyId]);

    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found' });
    }

    res.json({ campaign });

  } catch (error) {
    console.error('Get campaign error:', error);
    res.status(500).json({ message: 'Failed to get campaign' });
  }
});

// Create email campaign
router.post('/:companyId/campaigns', requireCompanyAccess, requirePermission('manage_marketing'), [
  body('name').trim().isLength({ min: 1, max: 200 }).withMessage('Campaign name is required'),
  body('subject').trim().isLength({ min: 1, max: 200 }).withMessage('Subject is required'),
  body('content').trim().isLength({ min: 1 }).withMessage('Content is required'),
  body('senderName').optional().trim().isLength({ max: 100 }),
  body('senderEmail').optional().isEmail()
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
      name, subject, content, senderName, senderEmail, scheduledAt
    } = req.body;

    // Get company info for default sender
    const company = await db.get(
      'SELECT name, email FROM companies WHERE id = ?',
      [companyId]
    );

    const result = await db.run(`
      INSERT INTO email_campaigns (
        company_id, name, subject, content, sender_name, sender_email,
        scheduled_at, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      companyId, name, subject, content,
      senderName || company.name,
      senderEmail || company.email,
      scheduledAt || null,
      scheduledAt ? 'scheduled' : 'draft'
    ]);

    res.status(201).json({
      message: 'Campaign created successfully',
      campaignId: result.id
    });

  } catch (error) {
    console.error('Create campaign error:', error);
    res.status(500).json({ message: 'Failed to create campaign' });
  }
});

// Update campaign
router.put('/:companyId/campaigns/:campaignId', requireCompanyAccess, requirePermission('manage_marketing'), async (req, res) => {
  try {
    const { companyId, campaignId } = req.params;
    const {
      name, subject, content, senderName, senderEmail, scheduledAt, status
    } = req.body;

    // Check if campaign exists and can be edited
    const existingCampaign = await db.get(
      'SELECT id, status FROM email_campaigns WHERE id = ? AND company_id = ?',
      [campaignId, companyId]
    );

    if (!existingCampaign) {
      return res.status(404).json({ message: 'Campaign not found' });
    }

    if (existingCampaign.status === 'sent') {
      return res.status(400).json({ message: 'Cannot edit sent campaigns' });
    }

    await db.run(`
      UPDATE email_campaigns SET
        name = COALESCE(?, name),
        subject = COALESCE(?, subject),
        content = COALESCE(?, content),
        sender_name = COALESCE(?, sender_name),
        sender_email = COALESCE(?, sender_email),
        scheduled_at = COALESCE(?, scheduled_at),
        status = COALESCE(?, status),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      name, subject, content, senderName, senderEmail, scheduledAt, status, campaignId
    ]);

    res.json({ message: 'Campaign updated successfully' });

  } catch (error) {
    console.error('Update campaign error:', error);
    res.status(500).json({ message: 'Failed to update campaign' });
  }
});

// Send campaign
router.post('/:companyId/campaigns/:campaignId/send', requireCompanyAccess, requirePermission('manage_marketing'), [
  body('recipientType').isIn(['all_contacts', 'customers', 'leads', 'custom']).withMessage('Invalid recipient type'),
  body('customRecipients').optional().isArray()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { companyId, campaignId } = req.params;
    const { recipientType, customRecipients = [] } = req.body;

    // Check if campaign exists
    const campaign = await db.get(
      'SELECT id, status FROM email_campaigns WHERE id = ? AND company_id = ?',
      [campaignId, companyId]
    );

    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found' });
    }

    if (campaign.status === 'sent') {
      return res.status(400).json({ message: 'Campaign already sent' });
    }

    // Get recipients based on type
    let recipients = [];
    
    if (recipientType === 'custom') {
      recipients = customRecipients;
    } else {
      let query = 'SELECT email FROM crm_contacts WHERE company_id = ? AND email IS NOT NULL';
      const params = [companyId];

      if (recipientType === 'customers') {
        query += ' AND status = ?';
        params.push('customer');
      } else if (recipientType === 'leads') {
        query += ' AND status = ?';
        params.push('lead');
      }

      const contacts = await db.all(query, params);
      recipients = contacts.map(contact => contact.email);
    }

    // Update campaign status
    await db.run(`
      UPDATE email_campaigns SET
        status = 'sent',
        sent_at = CURRENT_TIMESTAMP,
        recipients_count = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [recipients.length, campaignId]);

    // TODO: Integrate with actual email service (SendGrid, Mailgun, etc.)
    // For now, just simulate sending
    console.log(`Sending campaign ${campaignId} to ${recipients.length} recipients:`, recipients);

    res.json({ 
      message: 'Campaign sent successfully',
      recipientCount: recipients.length 
    });

  } catch (error) {
    console.error('Send campaign error:', error);
    res.status(500).json({ message: 'Failed to send campaign' });
  }
});

// Delete campaign
router.delete('/:companyId/campaigns/:campaignId', requireCompanyAccess, requirePermission('manage_marketing'), async (req, res) => {
  try {
    const { companyId, campaignId } = req.params;

    // Check if campaign exists
    const campaign = await db.get(
      'SELECT id, status FROM email_campaigns WHERE id = ? AND company_id = ?',
      [campaignId, companyId]
    );

    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found' });
    }

    if (campaign.status === 'sending') {
      return res.status(400).json({ message: 'Cannot delete campaign while sending' });
    }

    await db.run('DELETE FROM email_campaigns WHERE id = ?', [campaignId]);

    res.json({ message: 'Campaign deleted successfully' });

  } catch (error) {
    console.error('Delete campaign error:', error);
    res.status(500).json({ message: 'Failed to delete campaign' });
  }
});

// Get campaign analytics
router.get('/:companyId/campaigns/:campaignId/analytics', requireCompanyAccess, requirePermission('view_marketing'), async (req, res) => {
  try {
    const { companyId, campaignId } = req.params;

    const campaign = await db.get(
      'SELECT * FROM email_campaigns WHERE id = ? AND company_id = ?',
      [campaignId, companyId]
    );

    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found' });
    }

    // Mock analytics data - in real implementation, this would come from email service
    const analytics = {
      sent: campaign.recipients_count || 0,
      delivered: Math.floor((campaign.recipients_count || 0) * 0.95),
      opened: campaign.opened_count || Math.floor((campaign.recipients_count || 0) * 0.25),
      clicked: campaign.clicked_count || Math.floor((campaign.recipients_count || 0) * 0.05),
      bounced: campaign.bounced_count || Math.floor((campaign.recipients_count || 0) * 0.02),
      unsubscribed: Math.floor((campaign.recipients_count || 0) * 0.01),
      openRate: campaign.recipients_count ? ((campaign.opened_count || 0) / campaign.recipients_count * 100).toFixed(2) : 0,
      clickRate: campaign.recipients_count ? ((campaign.clicked_count || 0) / campaign.recipients_count * 100).toFixed(2) : 0,
      bounceRate: campaign.recipients_count ? ((campaign.bounced_count || 0) / campaign.recipients_count * 100).toFixed(2) : 0
    };

    res.json({ analytics });

  } catch (error) {
    console.error('Get campaign analytics error:', error);
    res.status(500).json({ message: 'Failed to get campaign analytics' });
  }
});

// Get marketing dashboard
router.get('/:companyId/dashboard', requireCompanyAccess, requirePermission('view_marketing'), async (req, res) => {
  try {
    const { companyId } = req.params;

    // Campaign statistics
    const campaignStats = await db.get(`
      SELECT 
        COUNT(*) as total_campaigns,
        COUNT(CASE WHEN status = 'sent' THEN 1 END) as sent_campaigns,
        COUNT(CASE WHEN status = 'draft' THEN 1 END) as draft_campaigns,
        COUNT(CASE WHEN status = 'scheduled' THEN 1 END) as scheduled_campaigns,
        COALESCE(SUM(recipients_count), 0) as total_recipients,
        COALESCE(SUM(opened_count), 0) as total_opens,
        COALESCE(SUM(clicked_count), 0) as total_clicks
      FROM email_campaigns
      WHERE company_id = ?
    `, [companyId]);

    // Recent campaigns
    const recentCampaigns = await db.all(`
      SELECT 
        id, name, subject, status, recipients_count, opened_count, 
        clicked_count, sent_at, created_at
      FROM email_campaigns
      WHERE company_id = ?
      ORDER BY created_at DESC
      LIMIT 5
    `, [companyId]);

    // Contact segments for targeting
    const contactSegments = await db.all(`
      SELECT 
        status,
        COUNT(*) as count
      FROM crm_contacts
      WHERE company_id = ? AND email IS NOT NULL
      GROUP BY status
    `, [companyId]);

    // Performance over time (last 6 months)
    const performanceData = await db.all(`
      SELECT 
        strftime('%Y-%m', sent_at) as month,
        COUNT(*) as campaigns_sent,
        COALESCE(SUM(recipients_count), 0) as total_sent,
        COALESCE(SUM(opened_count), 0) as total_opened,
        COALESCE(SUM(clicked_count), 0) as total_clicked
      FROM email_campaigns
      WHERE company_id = ? AND status = 'sent' 
        AND sent_at >= DATE('now', '-6 months')
      GROUP BY strftime('%Y-%m', sent_at)
      ORDER BY month ASC
    `, [companyId]);

    res.json({
      campaignStats,
      recentCampaigns,
      contactSegments,
      performanceData
    });

  } catch (error) {
    console.error('Get marketing dashboard error:', error);
    res.status(500).json({ message: 'Failed to get marketing dashboard' });
  }
});

// Get email templates
router.get('/:companyId/templates', requireCompanyAccess, requirePermission('view_marketing'), async (req, res) => {
  try {
    // Mock email templates - in real implementation, these would be stored in database
    const templates = [
      {
        id: 1,
        name: 'Welcome Email',
        category: 'onboarding',
        subject: 'Welcome to {{company_name}}!',
        content: `
          <h1>Welcome to {{company_name}}!</h1>
          <p>Hi {{first_name}},</p>
          <p>Thank you for joining us. We're excited to have you on board!</p>
          <p>Best regards,<br>The {{company_name}} Team</p>
        `,
        preview_image: '/templates/welcome-email.png'
      },
      {
        id: 2,
        name: 'Newsletter',
        category: 'newsletter',
        subject: '{{company_name}} Monthly Newsletter',
        content: `
          <h1>Monthly Newsletter</h1>
          <p>Hi {{first_name}},</p>
          <p>Here's what's new this month...</p>
          <p>Best regards,<br>The {{company_name}} Team</p>
        `,
        preview_image: '/templates/newsletter.png'
      },
      {
        id: 3,
        name: 'Promotional Offer',
        category: 'promotion',
        subject: 'Special Offer Just for You!',
        content: `
          <h1>Special Offer!</h1>
          <p>Hi {{first_name}},</p>
          <p>We have a special offer just for you...</p>
          <p>Best regards,<br>The {{company_name}} Team</p>
        `,
        preview_image: '/templates/promotion.png'
      }
    ];

    res.json({ templates });

  } catch (error) {
    console.error('Get email templates error:', error);
    res.status(500).json({ message: 'Failed to get email templates' });
  }
});

module.exports = router;