# Deployment Guide

## Quick Start

### Prerequisites
- Node.js v16 or higher
- npm v8 or higher

### Local Development

1. **Clone and setup**
   ```bash
   git clone <repository-url>
   cd social-business-network
   chmod +x start.sh
   ./start.sh
   ```

2. **Manual setup**
   ```bash
   npm run setup
   npm run dev
   ```

### Access the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **API Health Check**: http://localhost:5000/api/health

### Default Login Credentials

- **Admin**: admin@socialbiz.com / admin123
- **Business Owner**: john.doe@example.com / password123
- **Individual User**: jane.smith@example.com / password123
- **Restaurant Owner**: mike.johnson@example.com / password123

## Production Deployment

### Environment Setup

1. **Backend Environment** (`server/.env`)
   ```env
   NODE_ENV=production
   PORT=5000
   JWT_SECRET=your-super-secret-jwt-key
   CLIENT_URL=https://yourdomain.com
   ```

2. **Frontend Environment** (`client/.env`)
   ```env
   REACT_APP_API_URL=https://api.yourdomain.com/api
   REACT_APP_SOCKET_URL=https://api.yourdomain.com
   ```

### Build and Deploy

1. **Build the frontend**
   ```bash
   cd client
   npm run build
   ```

2. **Start the production server**
   ```bash
   cd server
   npm start
   ```

### Docker Deployment

1. **Create Dockerfile for backend**
   ```dockerfile
   FROM node:18-alpine
   WORKDIR /app
   COPY server/package*.json ./
   RUN npm install --production
   COPY server/ .
   EXPOSE 5000
   CMD ["npm", "start"]
   ```

2. **Build and run**
   ```bash
   docker build -t socialbiz-backend .
   docker run -p 5000:5000 socialbiz-backend
   ```

### Database Migration

The application uses SQLite by default but can be easily migrated to PostgreSQL:

1. **Install PostgreSQL driver**
   ```bash
   cd server
   npm install pg
   ```

2. **Update database connection** in `server/database/init.js`
   ```javascript
   const { Pool } = require('pg');
   const pool = new Pool({
     connectionString: process.env.DATABASE_URL
   });
   ```

### Nginx Configuration

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    # Frontend
    location / {
        root /path/to/client/build;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Socket.io
    location /socket.io/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

### SSL Configuration

1. **Obtain SSL certificate** (Let's Encrypt recommended)
2. **Update Nginx configuration** for HTTPS
3. **Update environment variables** for HTTPS URLs

### Monitoring and Logging

1. **PM2 for process management**
   ```bash
   npm install -g pm2
   pm2 start server/index.js --name socialbiz-api
   pm2 startup
   pm2 save
   ```

2. **Log management**
   ```bash
   pm2 logs socialbiz-api
   ```

### Backup Strategy

1. **Database backup**
   ```bash
   # SQLite
   cp server/database/database.sqlite backup/database-$(date +%Y%m%d).sqlite
   
   # PostgreSQL
   pg_dump $DATABASE_URL > backup/database-$(date +%Y%m%d).sql
   ```

2. **File uploads backup**
   ```bash
   tar -czf backup/uploads-$(date +%Y%m%d).tar.gz server/uploads/
   ```

### Scaling Considerations

1. **Horizontal scaling** with load balancer
2. **Database clustering** for high availability
3. **CDN** for static assets
4. **Redis** for session management and caching
5. **Message queue** for background jobs

### Security Checklist

- [ ] Change default JWT secret
- [ ] Enable HTTPS
- [ ] Configure CORS properly
- [ ] Set up rate limiting
- [ ] Enable file upload restrictions
- [ ] Configure firewall rules
- [ ] Regular security updates
- [ ] Database access restrictions
- [ ] Environment variable security
- [ ] Regular backups

### Performance Optimization

1. **Frontend**
   - Enable gzip compression
   - Optimize images
   - Use CDN for static assets
   - Implement lazy loading

2. **Backend**
   - Database indexing
   - Query optimization
   - Caching strategies
   - Connection pooling

### Troubleshooting

1. **Common Issues**
   - Port conflicts: Change ports in environment variables
   - Database connection: Check database URL and credentials
   - CORS errors: Verify CLIENT_URL configuration
   - File uploads: Check multer configuration and file permissions

2. **Logs**
   - Application logs: `pm2 logs socialbiz-api`
   - Nginx logs: `/var/log/nginx/error.log`
   - System logs: `journalctl -u nginx`

### Support

For deployment issues:
1. Check the logs
2. Verify environment configuration
3. Test database connectivity
4. Check network connectivity
5. Review security settings