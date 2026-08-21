// server.js
// Backend for MIC Microsoft Learning Path Tracker
// Run with: node server.js  (after npm install)

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const DATA_PATH = path.join(__dirname, 'data.json');
const PROGRESS_PATH = path.join(__dirname, 'progress.json');

// ---------- Helpers to read/write JSON "database" files ----------
function loadData() {
  return JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'));
}

function loadProgress() {
  if (!fs.existsSync(PROGRESS_PATH)) {
    fs.writeFileSync(PROGRESS_PATH, JSON.stringify({}, null, 2));
  }
  return JSON.parse(fs.readFileSync(PROGRESS_PATH, 'utf-8'));
}

function saveProgress(progress) {
  fs.writeFileSync(PROGRESS_PATH, JSON.stringify(progress, null, 2));
}

// ---------- Core logic: compute state of each cert ----------
// This is OUR code deciding available/locked/completed — never the AI.
function computeCertStates(certs, completedIds) {
  const completedSet = new Set(completedIds);
  return certs.map((cert) => {
    let state;
    if (completedSet.has(cert.id)) {
      state = 'completed';
    } else if (cert.prereq === null || completedSet.has(cert.prereq)) {
      state = 'available';
    } else {
      state = 'locked';
    }
    return { ...cert, state };
  });
}

// ---------- Routes ----------

// GET all domains (id, name, goal) — no certs, just for the picker
app.get('/api/domains', (req, res) => {
  const data = loadData();
  const domains = data.domains.map(({ id, name, goal }) => ({ id, name, goal }));
  res.json(domains);
});

// GET certs for a domain, with computed state based on saved progress
app.get('/api/domains/:domainId/certs', (req, res) => {
  const { domainId } = req.params;
  const data = loadData();
  const domain = data.domains.find((d) => d.id === domainId);
  if (!domain) return res.status(404).json({ error: 'Domain not found' });

  const progress = loadProgress();
  const completedIds = progress[domainId] || [];

  const certsWithState = computeCertStates(domain.certs, completedIds);
  res.json({ domain: domain.name, certs: certsWithState });
});

// POST mark a cert complete -> recompute and return updated list
app.post('/api/progress/complete', (req, res) => {
  const { domainId, certId } = req.body;
  const data = loadData();
  const domain = data.domains.find((d) => d.id === domainId);
  if (!domain) return res.status(404).json({ error: 'Domain not found' });

  const cert = domain.certs.find((c) => c.id === certId);
  if (!cert) return res.status(404).json({ error: 'Cert not found' });

  const progress = loadProgress();
  const completedIds = progress[domainId] || [];

  // Recompute current state to verify this cert is actually "available"
  const statesBefore = computeCertStates(domain.certs, completedIds);
  const target = statesBefore.find((c) => c.id === certId);
  if (target.state !== 'available') {
    return res.status(400).json({ error: `Cert is ${target.state}, cannot be marked complete` });
  }

  if (!completedIds.includes(certId)) {
    completedIds.push(certId);
  }
  progress[domainId] = completedIds;
  saveProgress(progress);

  const updatedCerts = computeCertStates(domain.certs, completedIds);
  // Find the newly unlocked "available" cert(s) to hand back to frontend
  const newlyAvailable = updatedCerts.filter((c) => c.state === 'available');

  res.json({ certs: updatedCerts, newlyAvailable });
});

// POST AI explanation for why a given cert is the next step
// AI ONLY explains — it never decides the cert. That decision already
// happened in computeCertStates() above.
app.post('/api/ai/explain', async (req, res) => {
  const { domainId, certId } = req.body;
  const data = loadData();
  const domain = data.domains.find((d) => d.id === domainId);
  const cert = domain && domain.certs.find((c) => c.id === certId);

  if (!domain || !cert) {
    return res.status(404).json({ error: 'Domain or cert not found' });
  }

  const prevCert = cert.prereq ? domain.certs.find((c) => c.id === cert.prereq) : null;

  const fallbackExplanation = prevCert
    ? `Now that you've completed ${prevCert.name}, ${cert.name} is the natural next step toward your ${domain.goal.replace('I want to get into ', '')} goal. Keep the momentum going!`
    : `${cert.name} is a great starting point for your ${domain.goal.replace('I want to get into ', '')} journey. Let's get started!`;

  // If no API key configured, just return the fallback immediately.
  if (!process.env.OPENAI_API_KEY) {
    return res.json({ cert_id: certId, explanation: fallbackExplanation, source: 'fallback' });
  }

  try {
    const prompt = `In 1-2 short, encouraging sentences, explain why "${cert.name}" is a good next step` +
      (prevCert ? ` after completing "${prevCert.name}"` : '') +
      ` for someone whose goal is: "${domain.goal}". Do not suggest a different certification, just explain why this one makes sense next.`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000); // 8s timeout

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_tokens: 100,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) throw new Error(`AI API responded with status ${response.status}`);

    const json = await response.json();
    const explanation = json.choices?.[0]?.message?.content?.trim() || fallbackExplanation;

    res.json({ cert_id: certId, explanation, source: 'ai' });
  } catch (err) {
    // AI down / timed out / errored -> never crash, always return usable JSON
    console.error('AI call failed:', err.message);
    res.json({ cert_id: certId, explanation: fallbackExplanation, source: 'fallback' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
