const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createServer } = require('http');
const { Server } = require('socket.io');
require('dotenv').config();

// Import database initialization
require('./database/init');

// Import routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const companyRoutes = require('./routes/companies');
const connectionRoutes = require('./routes/connections');
const postRoutes = require('./routes/posts');
const businessListingRoutes = require('./routes/businessListings');
const crmRoutes = require('./routes/crm');
const projectRoutes = require('./routes/projects');
const employeeRoutes = require('./routes/employees');
const invoiceRoutes = require('./routes/invoices');
const notificationRoutes = require('./routes/notifications');
const messageRoutes = require('./routes/messages');
const websiteRoutes = require('./routes/websites');

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:3000",
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files
app.use('/uploads', express.static('uploads'));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/connections', connectionRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/business-listings', businessListingRoutes);
app.use('/api/crm', crmRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/websites', websiteRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Join user to their personal room
  socket.on('join-user-room', (userId) => {
    socket.join(`user-${userId}`);
    console.log(`User ${userId} joined their room`);
  });

  // Join company room
  socket.on('join-company-room', (companyId) => {
    socket.join(`company-${companyId}`);
    console.log(`User joined company room ${companyId}`);
  });

  // Handle new connection request
  socket.on('connection-request', (data) => {
    socket.to(`user-${data.receiverId}`).emit('new-connection-request', data);
  });

  // Handle new message
  socket.on('send-message', (data) => {
    socket.to(`user-${data.receiverId}`).emit('new-message', data);
  });

  // Handle new post
  socket.on('new-post', (data) => {
    socket.to(`company-${data.companyId}`).emit('post-created', data);
  });

  // Handle post like
  socket.on('like-post', (data) => {
    socket.broadcast.emit('post-liked', data);
  });

  // Handle post comment
  socket.on('comment-post', (data) => {
    socket.broadcast.emit('post-commented', data);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    error: 'Something went wrong!',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = { app, io };