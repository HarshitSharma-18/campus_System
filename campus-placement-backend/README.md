# Campus Placement Backend

## Overview
This is the Express Node.js backend for the Campus Placement system. It connects to Supabase for data storage and provides REST endpoints for companies, drives, applications, students, and notices.

## Prerequisites
- Node.js v20 (or later)
- npm (comes with Node)
- A Supabase project with the URL and anon key set in a `.env` file (already created).

## Setup
1. Open a terminal in the backend folder:
   ```
   cd c:\Users\Harsh\.gemini\antigravity-ide\scratch\campus-placement-backend
   ```
2. Install dependencies (run inside the sandbox; it should already be installed):
   ```
   npm install
   ```
3. Ensure the `.env` file contains:
   ```
   SUPABASE_URL=your-supabase-url
   SUPABASE_ANON_KEY=your-anon-key
   ```
   (Replace with the values from your Supabase dashboard.)

## Running the API
- **Development mode** (auto‑restart on changes):
  ```
  npm run dev
  ```
  The server starts on **http://localhost:5000** and prints a health check in the console.

- **Production build** (run the compiled code):
  ```
  npm start
  ```

## Available Endpoints
| Method | Path | Description |
|---|---|---|
| GET | `/health` | Simple health check |
| GET | `/companies` | List seeded companies |
| GET | `/drives` | List drives |
| ... | ... | (Other CRUD routes are defined in `routes/`.) |

## Testing
You can test the API with `curl`:
```bash
curl http://localhost:5000/health
```

## Stopping the Server
Press `Ctrl+C` in the terminal where the server is running.

---
*The backend is already running as a daemon in the current session. If you need to restart it, run the commands above.*