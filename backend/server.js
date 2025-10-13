const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

const { initDatabase } = require('./config/database');

// Initialize database
initDatabase();

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/companies', require('./routes/companies'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/connections', require('./routes/connections'));
app.use('/api/listings', require('./routes/listings'));
app.use('/api/crm', require('./routes/crm'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/invoices', require('./routes/invoices'));
app.use('/api/employees', require('./routes/employees'));
app.use('/api/notifications', require('./routes/notifications'));

// Analytics endpoint
app.get('/api/analytics/dashboard', require('./middleware/auth').protect, (req, res) => {
  const { db } = require('./config/database');
  const { company_id } = req.query;

  if (!company_id) {
    return res.status(400).json({ message: 'Company ID is required' });
  }

  try {
    // Get various metrics
    const contacts = db.prepare('SELECT COUNT(*) as count FROM crm_contacts WHERE company_id = ?').get(company_id);
    const projects = db.prepare('SELECT COUNT(*) as count FROM projects WHERE company_id = ?').get(company_id);
    const invoices = db.prepare('SELECT COUNT(*) as count, SUM(total) as total FROM invoices WHERE company_id = ?').get(company_id);
    const employees = db.prepare('SELECT COUNT(*) as count FROM employees WHERE company_id = ? AND status = ?').get(company_id, 'active');

    // Revenue by month (last 6 months)
    const sixMonthsAgo = Math.floor(Date.now() / 1000) - (6 * 30 * 24 * 60 * 60);
    const revenueData = db.prepare(`
      SELECT strftime('%Y-%m', datetime(created_at, 'unixepoch')) as month, SUM(total) as revenue
      FROM invoices
      WHERE company_id = ? AND status = 'paid' AND created_at > ?
      GROUP BY month
      ORDER BY month
    `).all(company_id, sixMonthsAgo);

    res.json({
      success: true,
      analytics: {
        contacts: contacts.count,
        projects: projects.count,
        invoices: invoices.count,
        revenue: invoices.total || 0,
        employees: employees.count,
        revenueByMonth: revenueData.map(r => ({
          month: r.month,
          revenue: r.revenue
        }))
      }
    });
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!', error: err.message });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Socket.io for real-time features
const io = require('socket.io')(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST']
  }
});

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('join', (userId) => {
    socket.join(`user_${userId}`);
    console.log(`User ${userId} joined their room`);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Export io for use in other modules
global.io = io;

module.exports = app;
