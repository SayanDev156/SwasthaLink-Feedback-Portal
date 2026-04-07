# SwasthaLink Professional Feedback Portal

A beautiful, responsive, judge-ready feedback page for your hackathon project with:

- Google email sign-in gate before the form loads
- Professional review form with a streamlined rating experience
- MongoDB persistence (collection: `judge_feedbacks`)
- Fully responsive and animated UI

## 1. Setup

```bash
npm install
```

Create `.env` in project root:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
DB_NAME=swasthalink_feedback
GOOGLE_CLIENT_ID=your_google_oauth_client_id
AUTH_JWT_SECRET=generate_a_long_random_secret
AUTH_COOKIE_SECURE=false
```

Create a Google OAuth client in Google Cloud Console and add the exact site origin you use to the authorized JavaScript origins. For local development that is usually `http://localhost:5000`; if you open the app with `http://127.0.0.1:5000`, add that too. The login flow uses Google Identity Services, then redirects into the feedback form after the server verifies the token and creates a session cookie.

## 2. Run

```bash
npm run dev
```

Open: `http://localhost:5000`

## 3. MongoDB storage location

- Database: value from `DB_NAME`
- Collection: `judge_feedbacks`

You can view all records directly from your MongoDB Atlas cluster.

## 4. API endpoints

- `GET /api/health`
- `POST /api/feedback`
- `GET /api/feedback`
- `GET /api/stats`

## 5. Security note

Do not commit `.env` to GitHub. `.gitignore` already excludes it.
