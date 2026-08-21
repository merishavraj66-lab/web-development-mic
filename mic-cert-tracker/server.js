const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const domains = require("./data");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const PROGRESS_FILE = path.join(__dirname, "progress.json");

//helpers 

function loadProgress() {
  if (!fs.existsSync(PROGRESS_FILE)) return {};
  return JSON.parse(fs.readFileSync(PROGRESS_FILE, "utf-8"));
}

function saveProgress(progress) {
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2));
}

// given a domain + list of completed cert ids,
// work out which certs are completed / available / locked.
// This NEVER involves the AI — it's plain prerequisite logic.
function computeStatus(domainId, progress) {
  const domain = domains[domainId];
  if (!domain) return null;

  const completed = new Set(progress[domainId] || []);

  return domain.certs.map((cert) => {
    let status;
    if (completed.has(cert.id)) {
      status = "completed";
    } else if (!cert.prereq || completed.has(cert.prereq)) {
      status = "available";
    } else {
      status = "locked";
    }
    return { ...cert, status };
  });
}

// ---------- routes ----------

// List all domains
app.get("/api/domains", (req, res) => {
  const list = Object.keys(domains).map((id) => ({
    id,
    name: domains[id].name
  }));
  res.json(list);
});

// Get certs + status for one domain
app.get("/api/domains/:domainId/certs", (req, res) => {
  const { domainId } = req.params;
  const progress = loadProgress();
  const certs = computeStatus(domainId, progress);

  if (!certs) return res.status(404).json({ error: "Domain not found" });
  res.json(certs);
});

// Mark a cert complete -> recompute what's now available/locked
app.post("/api/progress/complete", (req, res) => {
  const { domainId, certId } = req.body;

  if (!domains[domainId]) {
    return res.status(404).json({ error: "Domain not found" });
  }

  const progress = loadProgress();
  if (!progress[domainId]) progress[domainId] = [];

  const currentCerts = computeStatus(domainId, progress);
  const cert = currentCerts.find((c) => c.id === certId);

  if (!cert) return res.status(404).json({ error: "Cert not found" });
  if (cert.status !== "available") {
    return res
      .status(400)
      .json({ error: "This cert is not currently available to complete" });
  }

  progress[domainId].push(certId);
  saveProgress(progress);

  const updatedCerts = computeStatus(domainId, progress);
  res.json(updatedCerts);
});

// AI explanation endpoint — AI only explains, never decides the next cert
app.post("/api/ai/explain", async (req, res) => {
  const { domainId, certId } = req.body;
  const domain = domains[domainId];
  const cert = domain?.certs.find((c) => c.id === certId);

  if (!cert) return res.status(404).json({ error: "Cert not found" });

  const fallback = `Great next step! "${cert.name}" builds directly on what you've already completed and moves you closer to your ${domain.name} goal.`;

  const apiKey = process.env.OPENAI_API_KEY;

  // No key configured -> just return the fallback, no crash
  if (!apiKey) {
    return res.json({ cert_id: certId, explanation: fallback, source: "fallback" });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        max_tokens: 80,
        messages: [
          {
            role: "user",
            content: `In 1-2 short, encouraging sentences, explain why "${cert.name}" is a good next certification to study in the ${domain.name} learning path. Be concise and motivating, no headers.`
          }
        ]
      }),
      signal: controller.signal
    });

    clearTimeout(timeout);

    if (!response.ok) throw new Error("AI API returned an error");

    const data = await response.json();
    const explanation = data.choices?.[0]?.message?.content?.trim() || fallback;

    res.json({ cert_id: certId, explanation, source: "ai" });
  } catch (err) {
    // AI down/timed out -> still respond cleanly, never a bare 500
    res.json({ cert_id: certId, explanation: fallback, source: "fallback" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
