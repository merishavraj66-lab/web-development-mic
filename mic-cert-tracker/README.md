# Microsoft Learning Path Tracker

A full-stack app (Option C) built for MIC Development recruitment.

## What it does
- Pick a domain (Cloud / AI-Data / Security)
- See all certs in prerequisite order with status: completed / available / locked
- Mark the current available cert as complete -> next one unlocks automatically
- An AI writes a short encouraging note explaining why the new step comes next
  (your backend code decides the next cert using prerequisite data — the AI only
  explains it, and never chooses it)
- Progress is saved to progress.json on the server, so it survives refresh/restart

## How to run it

1. Install Node.js (v18 or newer) if you don't have it: https://nodejs.org
2. Open a terminal in this folder and run:
   ```
   npm install
   npm start
   ```
3. Open your browser at: http://localhost:3000

## Using a real AI key (optional)
The app works out of the box WITHOUT any API key — it just uses a
friendly fallback explanation. If you want real AI-generated explanations:

1. Copy `.env.example` to `.env`
2. Add your OpenAI key: `OPENAI_API_KEY=sk-...`
3. Restart the server

If the AI call fails or times out for any reason, the app automatically
falls back to a plain hardcoded explanation instead of crashing or showing
a blank screen.

## Project structure
```
server.js        -> Express backend, all API routes
data.js           -> Dataset of certs per domain + prerequisites (researched manually)
progress.json      -> Auto-created; stores which certs are completed
public/index.html   -> Frontend page
public/style.css    -> Styling
public/script.js    -> Frontend logic (fetch calls to backend)
```

## API Endpoints (for Postman / docs)

### GET /api/domains
Returns list of domains.
```json
[{ "id": "cloud", "name": "Cloud" }, { "id": "aidata", "name": "AI / Data" }]
```

### GET /api/domains/:domainId/certs
Returns certs for a domain with computed status.
```json
[
  { "id": "az900", "name": "AZ-900: Azure Fundamentals", "prereq": null, "status": "available" },
  { "id": "az104", "name": "AZ-104: Azure Administrator Associate", "prereq": "az900", "status": "locked" }
]
```

### POST /api/progress/complete
Body: `{ "domainId": "cloud", "certId": "az900" }`
Marks a cert complete (only if it's currently "available"), returns updated cert list.

### POST /api/ai/explain
Body: `{ "domainId": "cloud", "certId": "az104" }`
Returns: `{ "cert_id": "az104", "explanation": "...", "source": "ai" | "fallback" }`

## Design notes for interview talking points
- The **backend owns all prerequisite/locking logic** — computed fresh every time
  from `data.js` + completed cert ids. The AI is never asked to decide anything,
  only to phrase an explanation of a decision already made.
- Progress persists in a JSON file, so the "return later" requirement is met
  without needing a database.
- The AI call has an 8-second timeout and try/catch — if it fails, the user still
  gets a clean, friendly explanation instead of an error.
