# Braj Local: Local Tourism Discovery Portal (Super 300)

Front end (React + Vite, your Figma design) + backend (Express + SQLite). Details of the API, permissions and tests are in `backend/README.md` and `backend/TESTING.md`.

## Run locally (two terminals)
```bash
# Terminal 1: backend
cd backend && npm install && cp .env.example .env   # set JWT_SECRET and ADMIN_EMAIL
npm run seed && npm start                           # http://localhost:4000

# Terminal 2: frontend
cd frontend && npm install && cp .env.example .env
npm run dev                                         # http://localhost:5173
```
Sign up with the same email as `ADMIN_EMAIL` to get admin rights.

## Deploy
Backend on Render (see backend/README.md), frontend on Vercel/Netlify with `VITE_API_URL=https://<your-backend>.onrender.com/api`. Set the backend `CORS_ORIGIN` to your frontend URL.

## Pages
Discover (search, area and category filters, labelled mock AI planner) · Place Details · My Visit List · Suggest a Place · About · Login/Signup.
