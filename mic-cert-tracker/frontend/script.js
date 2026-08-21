// Change this if your backend runs on a different port
const API_BASE = 'http://localhost:5000/api';

let currentDomainId = null;

const domainButtonsEl = document.getElementById('domain-buttons');
const domainPickerEl = document.getElementById('domain-picker');
const pathViewEl = document.getElementById('path-view');
const pathTitleEl = document.getElementById('path-title');
const certListEl = document.getElementById('cert-list');
const backBtn = document.getElementById('back-btn');
const aiBox = document.getElementById('ai-box');
const aiLoading = document.getElementById('ai-loading');
const aiText = document.getElementById('ai-text');

// ---------- Load domains for the picker ----------
async function loadDomains() {
  try {
    const res = await fetch(`${API_BASE}/domains`);
    const domains = await res.json();
    domainButtonsEl.innerHTML = '';
    domains.forEach((domain) => {
      const btn = document.createElement('button');
      btn.className = 'domain-btn';
      btn.textContent = `${domain.name}\n"${domain.goal}"`;
      btn.style.whiteSpace = 'pre-line';
      btn.addEventListener('click', () => selectDomain(domain.id, domain.name));
      domainButtonsEl.appendChild(btn);
    });
  } catch (err) {
    domainButtonsEl.innerHTML = '<p>Could not reach the server. Make sure the backend is running.</p>';
    console.error(err);
  }
}

// ---------- Select a domain and load its path ----------
async function selectDomain(domainId, domainName) {
  currentDomainId = domainId;
  domainPickerEl.classList.add('hidden');
  pathViewEl.classList.remove('hidden');
  pathTitleEl.textContent = `${domainName} Path`;
  await loadCerts();
}

// ---------- Fetch certs + states for current domain ----------
async function loadCerts() {
  const res = await fetch(`${API_BASE}/domains/${currentDomainId}/certs`);
  const data = await res.json();
  renderCerts(data.certs);
}

// ---------- Render cert cards based on state ----------
function renderCerts(certs) {
  certListEl.innerHTML = '';
  certs.forEach((cert) => {
    const card = document.createElement('div');
    card.className = `cert-card ${cert.state}`;

    const info = document.createElement('div');
    info.className = 'cert-info';
    info.innerHTML = `<h3>${cert.name}</h3><p>${cert.description}</p>`;

    const actions = document.createElement('div');
    actions.className = 'cert-actions';

    const badge = document.createElement('span');
    badge.className = `badge ${cert.state}`;
    badge.textContent = cert.state.charAt(0).toUpperCase() + cert.state.slice(1);
    actions.appendChild(badge);

    if (cert.state === 'available') {
      const btn = document.createElement('button');
      btn.className = 'complete-btn';
      btn.textContent = 'Mark Complete';
      btn.addEventListener('click', () => markComplete(cert.id));
      actions.appendChild(btn);
    }

    const link = document.createElement('a');
    link.className = 'learn-link';
    link.href = cert.link;
    link.target = '_blank';
    link.textContent = 'View on Microsoft Learn →';
    actions.appendChild(link);

    card.appendChild(info);
    card.appendChild(actions);
    certListEl.appendChild(card);
  });
}

// ---------- Mark a cert complete, then show AI explanation for what's next ----------
async function markComplete(certId) {
  const res = await fetch(`${API_BASE}/progress/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ domainId: currentDomainId, certId }),
  });

  if (!res.ok) {
    const err = await res.json();
    alert(err.error || 'Something went wrong');
    return;
  }

  const data = await res.json();
  renderCerts(data.certs);

  // If a new step became available, ask AI to explain why it's next
  const nextCert = data.newlyAvailable.find((c) => c.id !== certId);
  if (nextCert) {
    showAiExplanation(nextCert.id);
  } else {
    aiBox.classList.add('hidden');
  }
}

// ---------- Call AI explanation endpoint with loading + fallback handling ----------
async function showAiExplanation(certId) {
  aiBox.classList.remove('hidden');
  aiLoading.classList.remove('hidden');
  aiText.textContent = '';

  try {
    const res = await fetch(`${API_BASE}/ai/explain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domainId: currentDomainId, certId }),
    });
    const data = await res.json();
    aiText.textContent = '✨ ' + data.explanation;
  } catch (err) {
    aiText.textContent = "✨ You're making great progress — keep going with the next step!";
    console.error(err);
  } finally {
    aiLoading.classList.add('hidden');
  }
}

// ---------- Back button ----------
backBtn.addEventListener('click', () => {
  pathViewEl.classList.add('hidden');
  domainPickerEl.classList.remove('hidden');
  aiBox.classList.add('hidden');
  currentDomainId = null;
});

// ---------- Init ----------
loadDomains();
