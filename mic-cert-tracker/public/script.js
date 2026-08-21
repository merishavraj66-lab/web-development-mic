const API = ""; // same origin, since Express serves this file too

const domainPicker = document.getElementById("domain-picker");
const pathView = document.getElementById("path-view");
const domainTitle = document.getElementById("domain-title");
const certList = document.getElementById("cert-list");
const aiBox = document.getElementById("ai-box");
const aiText = document.getElementById("ai-text");

let currentDomain = null;
let previouslyAvailableIds = new Set();

// 1. Load domains and build picker buttons
async function loadDomains() {
  const res = await fetch(`${API}/api/domains`);
  const domains = await res.json();

  domainPicker.innerHTML = "";
  domains.forEach((domain) => {
    const btn = document.createElement("button");
    btn.className = "domain-btn";
    btn.textContent = domain.name;
    btn.onclick = () => selectDomain(domain.id, domain.name, btn);
    domainPicker.appendChild(btn);
  });
}

// 2. When a domain is picked, fetch its certs and render the path
async function selectDomain(domainId, domainName, btnEl) {
  currentDomain = domainId;
  previouslyAvailableIds = new Set();

  document.querySelectorAll(".domain-btn").forEach((b) => b.classList.remove("active"));
  btnEl.classList.add("active");

  domainTitle.textContent = `${domainName} Path`;
  pathView.classList.remove("hidden");
  aiBox.classList.add("hidden");

  await refreshCerts();
}

// 3. Fetch current cert states from backend and render cards
async function refreshCerts() {
  const res = await fetch(`${API}/api/domains/${currentDomain}/certs`);
  const certs = await res.json();
  renderCerts(certs);
}

function renderCerts(certs) {
  certList.innerHTML = "";

  certs.forEach((cert) => {
    const card = document.createElement("div");
    card.className = `cert-card ${cert.status}`;

    const info = document.createElement("div");
    info.innerHTML = `
      <div class="cert-name">${cert.name}</div>
      <div class="cert-status ${cert.status}">${cert.status}</div>
      <a class="cert-link" href="${cert.link}" target="_blank">View on Microsoft Learn &rarr;</a>
    `;
    card.appendChild(info);

    if (cert.status === "available") {
      const btn = document.createElement("button");
      btn.className = "complete-btn";
      btn.textContent = "Mark Complete";
      btn.onclick = () => completeCert(cert.id);
      card.appendChild(btn);
    }

    certList.appendChild(card);
  });
}

// 4. Mark a cert complete, then figure out the newly-unlocked step and ask AI to explain it
async function completeCert(certId) {
  const res = await fetch(`${API}/api/progress/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ domainId: currentDomain, certId })
  });

  if (!res.ok) {
    alert("Could not mark this complete. Try again.");
    return;
  }

  const updatedCerts = await res.json();
  renderCerts(updatedCerts);

  // Find a newly available cert (one that wasn't available/completed before)
  const newlyAvailable = updatedCerts.find((c) => c.status === "available");
  if (newlyAvailable) {
    explainNextStep(newlyAvailable.id);
  } else {
    aiBox.classList.add("hidden");
  }
}

// 5. Call the AI explanation endpoint, with loading + fallback handling
async function explainNextStep(certId) {
  aiBox.classList.remove("hidden");
  aiText.textContent = "Thinking about your next step...";

  try {
    const res = await fetch(`${API}/api/ai/explain`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domainId: currentDomain, certId })
    });

    const data = await res.json();
    aiText.textContent = data.explanation;
  } catch (err) {
    aiText.textContent =
      "This step builds on what you just completed — keep the momentum going!";
  }
}

loadDomains();
