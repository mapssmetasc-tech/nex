# Deployment Guide

This guide covers deploying the Social Business Network Platform to production environments.

## Prerequisites

- Node.js 18+
- PostgreSQL 12+ (for production)
- Domain name and SSL certificate
- Cloud storage (AWS S3, Google Cloud Storage, etc.) for file uploads

## Environment Setup

### Backend Environment Variables

Create a `.env` file in the `server` directory:

```bash
NODE_ENV=production
PORT=5000
JWT_SECRET=your-super-secure-jwt-secret-key
JWT_EXPIRES_IN=7d

# Database (PostgreSQL for production)
DATABASE_URL=postgresql://username:password@host:port/database

# File Upload
UPLOAD_PATH=./uploads
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=us-east-1
AWS_S3_BUCKET=your-s3-bucket-name

# Email Service (SendGrid, Mailgun, etc.)
EMAIL_HOST=smtp.sendgrid.net
EMAIL_PORT=587
EMAIL_USER=apikey
EMAIL_PASS=your-sendgrid-api-key

# Frontend URL
FRONTEND_URL=https://yourdomain.com
```

### Frontend Environment Variables

Create a `.env` file in the `client` directory:

```bash
VITE_API_URL=https://api.yourdomain.com
VITE_SOCKET_URL=https://api.yourdomain.com
```

## Database Migration

### PostgreSQL Setup

1. Install PostgreSQL and create a database:
```sql
CREATE DATABASE social_business_network;
CREATE USER app_user WITH PASSWORD 'secure_password';
GRANT ALL PRIVILEGES ON DATABASE social_business_network TO app_user;
```

2. Update the database configuration in `server/src/config/database.js` to use PostgreSQL instead of SQLite.

3. Run migrations:
```bash
cd server
npm run db:setup
```

## Deployment Options

### Option 1: Traditional VPS/Server

1. **Server Setup**
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 for process management
sudo npm install -g pm2

# Install Nginx
sudo apt install nginx -y
```

2. **Application Deployment**
```bash
# Clone repository
git clone https://github.com/yourusername/social-business-network.git
cd social-business-network

# Install dependencies
npm run install:all

# Build frontend
cd client && npm run build

# Set up PM2
cd ../server
pm2 start ecosystem.config.js
pm2 startup
pm2 save
```

3. **Nginx Configuration**
```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    ssl_certificate /path/to/ssl/certificate.crt;
    ssl_certificate_key /path/to/ssl/private.key;

    # Frontend
    location / {
        root /path/to/social-business-network/client/dist;
        try_files $uri $uri/ /index.html;
    }

    # API
    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Socket.io
    location /socket.io/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Static files
    location /uploads {
        alias /path/to/social-business-network/server/uploads;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### Option 2: Docker Deployment

1. **Create Dockerfile for Backend**
```dockerfile
# server/Dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 5000

CMD ["npm", "start"]
```

2. **Create Dockerfile for Frontend**
```dockerfile
# client/Dockerfile
FROM node:18-alpine as build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80
```

3. **Docker Compose**
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:14
    environment:
      POSTGRES_DB: social_business_network
      POSTGRES_USER: app_user
      POSTGRES_PASSWORD: secure_password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  backend:
    build: ./server
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://app_user:secure_password@postgres:5432/social_business_network
    depends_on:
      - postgres
    ports:
      - "5000:5000"
    volumes:
      - ./uploads:/app/uploads

  frontend:
    build: ./client
    ports:
      - "80:80"
    depends_on:
      - backend

volumes:
  postgres_data:
```

### Option 3: Cloud Deployment (Heroku)

1. **Prepare for Heroku**
```bash
# Install Heroku CLI
npm install -g heroku

# Login and create app
heroku login
heroku create your-app-name

# Add PostgreSQL addon
heroku addons:create heroku-postgresql:hobby-dev

# Set environment variables
heroku config:set NODE_ENV=production
heroku config:set JWT_SECRET=your-jwt-secret
# ... other environment variables
```

2. **Deploy**
```bash
git add .
git commit -m "Deploy to production"
git push heroku main

# Run database setup
heroku run npm run db:setup
```

### Option 4: Vercel + Railway

1. **Deploy Frontend to Vercel**
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy from client directory
cd client
vercel --prod
```

2. **Deploy Backend to Railway**
- Connect your GitHub repository to Railway
- Set environment variables in Railway dashboard
- Deploy automatically on git push

## Performance Optimization

### Backend Optimizations

1. **Enable Gzip Compression**
```javascript
// Already included in server/src/index.js
app.use(compression())
```

2. **Database Indexing**
```sql
-- Add indexes for frequently queried columns
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_posts_user_id ON posts(user_id);
CREATE INDEX idx_connections_users ON connections(requester_id, receiver_id);
```

3. **Caching with Redis**
```bash
# Install Redis
npm install redis

# Add caching middleware
// server/src/middleware/cache.js
```

### Frontend Optimizations

1. **Code Splitting**
```javascript
// Lazy load routes
const LazyComponent = lazy(() => import('./Component'))
```

2. **Image Optimization**
- Use WebP format
- Implement lazy loading
- Add CDN for static assets

3. **Bundle Analysis**
```bash
cd client
npm run build
npx vite-bundle-analyzer dist
```

## Monitoring and Logging

### Application Monitoring

1. **PM2 Monitoring**
```bash
pm2 monit
pm2 logs
```

2. **Health Check Endpoint**
```javascript
// Already implemented in server/src/index.js
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() })
})
```

### Error Tracking

1. **Sentry Integration**
```bash
npm install @sentry/node @sentry/react
```

2. **Log Management**
```bash
# Install Winston for structured logging
npm install winston
```

## Security Considerations

1. **SSL/TLS Certificate**
   - Use Let's Encrypt for free SSL certificates
   - Enable HTTP/2

2. **Security Headers**
```javascript
// Already implemented with Helmet.js
app.use(helmet())
```

3. **Rate Limiting**
```javascript
// Already implemented in server/src/index.js
app.use(limiter)
```

4. **Database Security**
   - Use connection pooling
   - Enable SSL for database connections
   - Regular backups

## Backup Strategy

1. **Database Backups**
```bash
# PostgreSQL backup
pg_dump -h hostname -U username database_name > backup.sql

# Automated backups with cron
0 2 * * * pg_dump -h hostname -U username database_name > /backups/$(date +\%Y\%m\%d).sql
```

2. **File Uploads Backup**
```bash
# Sync uploads to S3
aws s3 sync ./uploads s3://your-backup-bucket/uploads
```

## Scaling Considerations

1. **Horizontal Scaling**
   - Use load balancer (Nginx, HAProxy)
   - Multiple server instances
   - Session store (Redis)

2. **Database Scaling**
   - Read replicas
   - Connection pooling
   - Query optimization

3. **CDN Integration**
   - CloudFlare, AWS CloudFront
   - Static asset optimization
   - Geographic distribution

## Maintenance

1. **Regular Updates**
```bash
# Update dependencies
npm audit
npm update

# Security patches
npm audit fix
```

2. **Database Maintenance**
```sql
-- Analyze query performance
EXPLAIN ANALYZE SELECT * FROM users WHERE email = 'user@example.com';

-- Vacuum and analyze (PostgreSQL)
VACUUM ANALYZE;
```

3. **Log Rotation**
```bash
# Configure logrotate
sudo nano /etc/logrotate.d/social-business-network
```

## Troubleshooting

### Common Issues

1. **Database Connection Issues**
   - Check connection string
   - Verify firewall rules
   - Test database connectivity

2. **File Upload Issues**
   - Check file permissions
   - Verify upload directory exists
   - Check disk space

3. **Socket.io Connection Issues**
   - Verify WebSocket support
   - Check proxy configuration
   - Test CORS settings

### Debug Mode

```bash
# Enable debug logging
DEBUG=* npm start

# Check application logs
pm2 logs social-business-network
```

For additional support, please refer to the main README.md or create an issue in the project repository.