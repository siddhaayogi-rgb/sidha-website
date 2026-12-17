# The Siddha

Global wellness website with a password-protected content admin panel.

## Hosting
- Node.js 20+
- Start command: `npm start`
- Entry point: `server.js`

## Required private environment variables
Set these in GoDaddy's application environment settings. Never commit them to GitHub.
- `ADMIN_PASSWORD`: a strong password of at least 14 characters.
- `SESSION_SECRET`: a random secret of at least 32 characters.

## Routes
- `/` public website
- `/admin` private admin sign-in
- `/api/contact` contact form
- `/api/admin/data` protected content management API

Payment gateway is intentionally deferred. The app stores editable content and contact messages in `data/site-data.json`; confirm GoDaddy provides persistent application storage before relying on long-term retention.