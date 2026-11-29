const API_BASE = '/api/v1';

let sessionId = null;
let turns = [];
let systemStatus = { api_key_configured: false, mode: 'demo', notice: '' };
let predefinedQuestions = [];
let selectedCategory = 'general';
let lastVariantIdx = {};
let activeAudioCleanup = null;
let playingPredefId = null;
let playingTurnId = null;
let editingTurnId = null;
let confirmCallback = null;
let secondaryCallback = null;

// Automated Demo state
let isDemoRunning = false;
let demoRunToken = 0;

// Web Audio & Wispr Flow Visualizer state
let audioCtx = null;
let analyserNode = null;
let vizRafId = null;
let simPhase = 0;

// Live Microphone 16kHz WAV Recorder state
let micStream = null;
let micSourceNode = null;
let micProcessorNode = null;
let micSampleChunks = [];
let micInputSampleRate = 48000;
let recordingSpeaker = null; // 'patient' | 'doctor' | null
let recordTimer = null;
let recordSeconds = 15;

const CATEGORIES = [
  { key: 'general', label: 'General' },
  { key: 'vital_symptoms', label: 'Vital Signs' },
  { key: 'symptom_detail', label: 'Symptom Detail' },
  { key: 'neuro', label: 'Neuro' },
  { key: 'history', label: 'Medical History' },
  { key: 'safety', label: 'Red Flags & Safety' },
];

const PRIORITY_ORDER = { Q02: 1, Q01: 2, Q18: 3, Q20: 4, Q12: 5, Q16: 6 };

const SVG_MIC = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`;
const SVG_SPIN = `<svg class="spin-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56" stroke-linecap="round"/></svg>`;
const SVG_PATIENT = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
const SVG_DOCTOR = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"/><path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4"/><circle cx="20" cy="10" r="2"/></svg>`;
const SVG_SPEAKER = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
const SVG_EDIT = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>`;
const SVG_SUMMARY = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`;
const SVG_PLAY = `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
const SVG_CHECK_SM = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
const SVG_ALERT_SM = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
const SVG_MODAL_KEY = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>`;
const SVG_MODAL_INFO = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
const SVG_MODAL_RESET = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`;
const SVG_MODAL_TRASH = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;
const HTML_BTN_WF = `<span class="btn-wf-bars" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></span>`;

// ── Viewport Switcher (Mobile / Tablet / Desktop Full-Screen) ───────────────
function setViewMode(mode) {
  const wrap = document.getElementById('stage-wrap');
  wrap.classList.remove('view-mobile', 'view-tablet', 'view-desktop');
  wrap.classList.add(`view-${mode}`);
  ['mobile', 'tablet', 'desktop'].forEach((m) => {
    const btn = document.getElementById(`btn-view-${m}`);
    if (btn) btn.classList.toggle('active', m === mode);
  });
}

// ── Circle ? Tooltip Control ──────────────────────────────────────────────────
function toggleDemoTooltip(e) {
  if (e) e.stopPropagation();
  const wrap = document.getElementById('demo-tooltip-wrap');
  const card = document.getElementById('demo-tooltip-card');
  const btn = document.getElementById('demo-tooltip-btn');
  const isOpen = wrap.classList.toggle('is-open');
  card.classList.toggle('hidden', !isOpen);
  if (btn) btn.setAttribute('aria-expanded', String(isOpen));
}

document.addEventListener('click', (e) => {
  const wrap = document.getElementById('demo-tooltip-wrap');
  const card = document.getElementById('demo-tooltip-card');
  const btn = document.getElementById('demo-tooltip-btn');
  if (wrap && card && !wrap.contains(e.target)) {
    wrap.classList.remove('is-open');
    card.classList.add('hidden');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const wrap = document.getElementById('demo-tooltip-wrap');
    const card = document.getElementById('demo-tooltip-card');
    const btn = document.getElementById('demo-tooltip-btn');
    if (wrap && card) {
      wrap.classList.remove('is-open');
      card.classList.add('hidden');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  }
});

// ── Initialization ────────────────────────────────────────────────────────────
async function initApp() {
  await Promise.all([fetchSystemStatus(), loadPredefinedQuestions(), ensureSession()]);
  setTimeout(() => {
    const splash = document.getElementById('splash-overlay');
    if (splash) splash.classList.add('fade-out');
  }, 600);
}

async function fetchSystemStatus() {
  try {
    const res = await fetch(`${API_BASE}/system/status`);
    if (res.ok) {
      systemStatus = await res.json();
    }
  } catch {
    systemStatus = {
      api_key_configured: false,
      mode: 'demo',
      notice: 'SARVAM_API_KEY not set.',
    };
  }
  updateStatusIndicators();
}

function updateStatusIndicators(customLabel = null, state = null) {
  const badge = document.getElementById('demo-live-badge');
  if (!badge) return;

  if (customLabel) {
    badge.textContent = customLabel;
    badge.className = `demo-live-badge ${state === 'live' ? 'done' : ''}`;
    badge.classList.remove('hidden');
  } else {
    badge.textContent = '';
    badge.className = 'demo-live-badge hidden';
  }
}

async function ensureSession() {
  if (sessionId) return sessionId;
  const res = await fetch(`${API_BASE}/session/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ patient_label: 'OPD Consultation' }),
  });
  const data = await res.json();
  sessionId = data.session_id;
  return sessionId;
}

async function loadPredefinedQuestions() {
  try {
    const res = await fetch(`${API_BASE}/questions/predefined`);
    const data = await res.json();
    predefinedQuestions = (data.questions || []).map((q) => {
      let cat = q.category || 'general';
      if (cat === 'intake' || cat === 'fallback') cat = 'general';
      return { ...q, category: cat };
    });
  } catch (e) {
    console.warn('Predefined questions load error:', e);
  }
}

// ── Web Audio Context & Audio-Synced Wispr Flow Visualizer ────────────────────
function ensureAudioContext() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function showFlowBar({ role = 'doctor', speakerLabel = 'Speaking', stateLabel = 'Listening…', mode = 'speaking' }) {
  const container = document.getElementById('flow-voice-bar');
  const pill = container.querySelector('.flow-pill');
  const badge = document.getElementById('flow-speaker-badge');
  const lbl = document.getElementById('flow-speaker-label');
  const st = document.getElementById('flow-state-text');

  container.classList.remove('hidden');
  badge.className = `flow-brand-badge ${role}`;
  lbl.textContent = speakerLabel;
  st.textContent = stateLabel;
  pill.classList.toggle('processing', mode === 'processing');
}

function hideFlowBar() {
  stopVisualizerLoop();
  const container = document.getElementById('flow-voice-bar');
  const pill = container.querySelector('.flow-pill');
  container.classList.add('hidden');
  pill.classList.remove('processing');
}

function startVisualizerLoop(analyser = null, activeSpeakerBtn = null) {
  stopVisualizerLoop();
  const bars = Array.from(document.querySelectorAll('#flow-bars .wf-bar'));
  const badgeBars = Array.from(document.querySelectorAll('#flow-speaker-badge .wf-mini-logo span'));
  const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

  const renderFrame = () => {
    simPhase += 0.18;
    const btnBars = activeSpeakerBtn
      ? Array.from(document.querySelectorAll(`#${activeSpeakerBtn} .btn-wf-bars span`))
      : [];

    if (analyser && freqData) {
      analyser.getByteFrequencyData(freqData);
    }

    // Read real audio energy across low-to-mid voice frequency bins
    let totalEnergy = 0;
    if (freqData) {
      for (let i = 1; i < Math.min(18, freqData.length); i++) totalEnergy += freqData[i];
    }
    const hasSignal = freqData && totalEnergy > 12;

    bars.forEach((bar, idx) => {
      // Symmetrical envelope weighting so center bars rise taller like Wispr Flow
      const centerDist = Math.abs(idx - (bars.length - 1) / 2) / ((bars.length - 1) / 2);
      const envelope = 1 - centerDist * 0.42;
      let level = 0;
      if (hasSignal) {
        const binIdx = Math.min(freqData.length - 1, 1 + Math.floor((idx * 14) / bars.length));
        level = Math.min(1, (freqData[binIdx] / 215) * envelope);
      } else if (analyser) {
        // Gentle quiet baseline when paused between spoken syllables
        level = 0.08 + 0.05 * Math.sin(simPhase + idx * 0.7) * envelope;
      } else {
        // Clean harmonic fallback only when WebAudio analyser is unavailable (e.g. muted headless)
        level = Math.max(0.12, (0.35 + 0.5 * Math.abs(Math.sin(simPhase + idx * 0.65))) * envelope);
      }
      const px = Math.round(4 + Math.max(0, level) * 18);
      bar.style.height = `${px}px`;
    });

    const syncMini = (list, maxH, minH) => {
      list.forEach((b, i) => {
        const refBar = bars[Math.min(bars.length - 1, i * 2 + 1)];
        const refH = refBar ? parseFloat(refBar.style.height) || 6 : 6;
        const scaled = minH + ((refH - 4) / 18) * (maxH - minH);
        b.style.height = `${Math.round(Math.max(minH, Math.min(maxH, scaled)))}px`;
      });
    };

    const predefBars = Array.from(document.querySelectorAll('.q-row.active .q-play-circle .btn-wf-bars span'));
    syncMini(badgeBars, 14, 4);
    syncMini(btnBars, 16, 4);
    syncMini(predefBars, 15, 4);

    vizRafId = requestAnimationFrame(renderFrame);
  };

  vizRafId = requestAnimationFrame(renderFrame);
}

function stopVisualizerLoop() {
  if (vizRafId) {
    cancelAnimationFrame(vizRafId);
    vizRafId = null;
  }
  document.querySelectorAll('#flow-bars .wf-bar').forEach((b) => {
    b.style.height = '5px';
  });
}

function stopCurrentAudio() {
  if (activeAudioCleanup) {
    try {
      activeAudioCleanup();
    } catch {}
    activeAudioCleanup = null;
  }
}

async function playAudioUrlWithVisualizer(
  url,
  { role = 'doctor', speakerLabel = 'Speaking', stateLabel = 'Playing', activeBtnId = null, keepFlowBar = false, showBar = true } = {},
) {
  stopCurrentAudio();
  if (showBar) {
    showFlowBar({ role, speakerLabel, stateLabel, mode: 'speaking' });
  }

  const ctx = ensureAudioContext();
  if (ctx) {
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('Audio fetch failed');
      const arrBuf = await resp.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(arrBuf);

      const srcNode = ctx.createBufferSource();
      srcNode.buffer = audioBuf;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.65;
      srcNode.connect(analyser);
      analyser.connect(ctx.destination);

      return await new Promise((resolve) => {
        let finished = false;
        const finish = (ok = true) => {
          if (finished) return;
          finished = true;
          activeAudioCleanup = null;
          stopVisualizerLoop();
          if (!keepFlowBar) hideFlowBar();
          resolve(ok);
        };
        activeAudioCleanup = () => {
          try { srcNode.stop(); } catch {}
          finish(false);
        };
        srcNode.onended = () => finish(true);
        startVisualizerLoop(analyser, activeBtnId);
        srcNode.start(0);
      });
    } catch {
      // Fallback gracefully to HTMLAudioElement if decodeAudioData fails
    }
  }

  return await new Promise((resolve) => {
    const audio = new Audio(url);
    let finished = false;
    const finish = (ok = true) => {
      if (finished) return;
      finished = true;
      activeAudioCleanup = null;
      stopVisualizerLoop();
      if (!keepFlowBar) hideFlowBar();
      resolve(ok);
    };
    activeAudioCleanup = () => {
      try { audio.pause(); audio.currentTime = 0; } catch {}
      finish(false);
    };
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    startVisualizerLoop(null, activeBtnId);
    audio.play().catch(() => finish(false));
  });
}

async function playBase64AudioWithVisualizer(b64, mime = 'audio/wav', opts = {}) {
  if (!b64) return false;
  return playAudioUrlWithVisualizer(`data:${mime};base64,${b64}`, opts);
}

// ── Automated 8-Turn Demo Conversation Flow ───────────────────────────────────
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function setSpeakerBtnVisual(speaker, mode) {
  const patBtn = document.getElementById('btn-patient-mic');
  const docBtn = document.getElementById('btn-doctor-mic');
  const patIcon = document.getElementById('icon-patient-mic');
  const docIcon = document.getElementById('icon-doctor-mic');
  const patLbl = document.getElementById('label-patient-mic');
  const docLbl = document.getElementById('label-doctor-mic');
  const patSub = document.getElementById('sub-patient-mic');
  const docSub = document.getElementById('sub-doctor-mic');

  // Reset all first
  patBtn.classList.remove('recording', 'processing', 'speaking');
  docBtn.classList.remove('recording', 'processing', 'speaking');
  patIcon.innerHTML = SVG_MIC;
  docIcon.innerHTML = SVG_MIC;
  patLbl.textContent = 'Patient Speaking';
  docLbl.textContent = 'Doctor Speaking';
  patSub.textContent = 'Tamil → English';
  docSub.textContent = 'English → Tamil';

  if (!mode) return;

  const isPat = speaker === 'patient';
  const activeBtn = isPat ? patBtn : docBtn;
  const activeIcon = isPat ? patIcon : docIcon;
  const activeLbl = isPat ? patLbl : docLbl;
  const activeSub = isPat ? patSub : docSub;

  if (mode === 'recording' || mode === 'speaking') {
    activeBtn.classList.add(mode);
    activeIcon.innerHTML = HTML_BTN_WF;
    activeLbl.textContent = mode === 'recording' ? 'Stop Recording' : (isPat ? 'Patient Speaking…' : 'Doctor Speaking…');
    activeSub.textContent = mode === 'recording' ? 'Tap to complete' : 'Audio active';
  } else if (mode === 'processing') {
    activeBtn.classList.add('processing');
    activeIcon.innerHTML = SVG_SPIN;
    activeLbl.textContent = 'Processing…';
    activeSub.textContent = isPat ? 'Translating & verifying' : 'Generating Tamil voice';
  }
}

function appendTurnObj(t) {
  turns.push({
    turn_id: t.turn_id,
    speaker: t.speaker,
    source_text: t.source_text,
    target_text: t.target_text,
    verification_status: t.verification_status || 'PASS',
    flags: Array.isArray(t.flags) ? t.flags : [],
    tts_audio_b64: t.tts_audio_b64 || '',
    target_audio_url: t.target_audio_url || '',
    audio_mime: t.audio_mime || 'audio/mpeg',
    cost_inr: Number(t.cost_inr || 0),
    is_manually_corrected: false,
    timestamp: new Date().toISOString(),
  });
  renderTurns();
}

async function handleDemoToggleChange(checked) {
  if (checked) {
    ensureAudioContext();
    await startAutomatedDemo();
  } else {
    abortAutomatedDemo();
  }
}

function abortAutomatedDemo() {
  demoRunToken += 1;
  isDemoRunning = false;
  const toggle = document.getElementById('toggle-demo-conv');
  if (toggle) toggle.checked = false;
  stopCurrentAudio();
  hideFlowBar();
  setSpeakerBtnVisual(null, null);
  playingTurnId = null;
  playingPredefId = null;
  document.getElementById('predefined-drawer').classList.add('hidden');
  document.getElementById('btn-open-predefined').classList.remove('demo-highlight');
  document.getElementById('btn-generate-summary').classList.remove('demo-highlight');
  document.getElementById('btn-patient-mic').disabled = false;
  document.getElementById('btn-doctor-mic').disabled = false;
  renderTurns();
  updateStatusIndicators();
}

async function startAutomatedDemo() {
  const token = ++demoRunToken;
  isDemoRunning = true;

  // Return to consultation screen and clear any stale conversation
  showConsultationScreen();
  await resetConsultation({ preserveDemoToken: true });
  if (token !== demoRunToken) return;

  updateStatusIndicators('Loading Demo Consultation…', 'running');

  let demoData = null;
  try {
    const res = await fetch(`${API_BASE}/demo/conversation`);
    if (!res.ok) throw new Error('Demo endpoint unavailable');
    demoData = await res.json();
  } catch {
    abortAutomatedDemo();
    showNoticeModal('Demo Unavailable', 'Could not load the demo consultation audio data.');
    return;
  }

  if (token !== demoRunToken) return;
  const demoTurns = demoData.turns || [];

  // Prevent accidental mic taps during automated demo playback
  document.getElementById('btn-patient-mic').disabled = true;
  document.getElementById('btn-doctor-mic').disabled = true;

  for (let i = 0; i < demoTurns.length; i++) {
    if (token !== demoRunToken) return;
    const t = demoTurns[i];
    updateStatusIndicators(`Turn ${i + 1} / ${demoTurns.length}`, 'running');

    if (t.mode === 'predefined') {
      // Visual choreography: highlight Predefined Questions button, open drawer, pick Safety -> Q08, speak with Zarina!
      const preBtn = document.getElementById('btn-open-predefined');
      preBtn.classList.add('demo-highlight');
      await sleep(450);
      if (token !== demoRunToken) return;

      preBtn.classList.remove('demo-highlight');
      selectedCategory = t.question_category || 'safety';
      playingPredefId = t.question_id || 'Q08';
      openPredefinedDrawer();
      await sleep(550);
      if (token !== demoRunToken) return;

      await playAudioUrlWithVisualizer(t.target_audio_url, {
        role: 'zarina',
        speakerLabel: 'Zarina · Predefined',
        stateLabel: 'Speaking Tamil…',
        keepFlowBar: false,
        showBar: false,
      });
      if (token !== demoRunToken) return;

      playingPredefId = null;
      document.getElementById('predefined-drawer').classList.add('hidden');
      appendTurnObj(t);
      await sleep(480);
    } else {
      // Standard Mic Turn choreography
      const isPatient = t.speaker === 'patient';
      const btnId = isPatient ? 'btn-patient-mic' : 'btn-doctor-mic';

      // 1. Speaker mic speaking live audio with Wispr Flow synced bars
      setSpeakerBtnVisual(t.speaker, 'speaking');
      await playAudioUrlWithVisualizer(t.source_audio_url, {
        role: t.speaker,
        speakerLabel: isPatient ? 'Patient · Tamil' : 'Doctor · English',
        stateLabel: 'Speaking…',
        activeBtnId: btnId,
        keepFlowBar: true,
      });
      if (token !== demoRunToken) return;

      // 2. Processing / Translation wave animation
      setSpeakerBtnVisual(t.speaker, 'processing');
      showFlowBar({
        role: t.speaker,
        speakerLabel: isPatient ? 'Patient · Verifying' : 'Nalampesu · Translating',
        stateLabel: isPatient ? 'Translating & checking…' : 'Translating to Tamil…',
        mode: 'processing',
      });
      await sleep(600);
      if (token !== demoRunToken) return;

      // 3. Render Turn Card in feed
      setSpeakerBtnVisual(null, null);
      appendTurnObj(t);

      // 4. For Doctor turns, speak Tamil translation aloud & wait until audio ends
      if (!isPatient && t.target_audio_url) {
        playingTurnId = t.turn_id;
        renderTurns();
        await playAudioUrlWithVisualizer(t.target_audio_url, {
          role: 'zarina',
          speakerLabel: 'Doctor → Tamil Audio',
          stateLabel: 'Speaking Tamil…',
          keepFlowBar: false,
        });
        playingTurnId = null;
        renderTurns();
      } else {
        hideFlowBar();
      }
      if (token !== demoRunToken) return;

      // Extra pause on flagged safety turn so judges clearly inspect the Clinical Safety highlight
      await sleep(t.verification_status === 'FLAGGED' ? 900 : 480);
    }
  }

  if (token !== demoRunToken) return;

  // 5. Highlight Generate Clinical Summary button and open Summary screen cleanly
  updateStatusIndicators('Generating Clinical Summary…', 'running');
  const sumBtn = document.getElementById('btn-generate-summary');
  sumBtn.classList.add('demo-highlight');
  await sleep(650);
  if (token !== demoRunToken) return;
  sumBtn.classList.remove('demo-highlight');

  await handleGenerateSummary();
  if (token !== demoRunToken) return;

  // Cleanly complete the automated playback while keeping the Clinical Summary open for inspection
  isDemoRunning = false;
  const toggle = document.getElementById('toggle-demo-conv');
  if (toggle) toggle.checked = false;
  document.getElementById('btn-patient-mic').disabled = false;
  document.getElementById('btn-doctor-mic').disabled = false;
  hideFlowBar();
  updateStatusIndicators('Demo Complete', 'live');
}

// ── Clean 16kHz Mono WAV Mic Recording (No Broken WebM / No Fake Fallbacks) ───
async function handleMicClick(speaker) {
  if (isDemoRunning) return;

  if (recordingSpeaker && recordingSpeaker === speaker) {
    stopMicCapture();
    return;
  }
  if (recordingSpeaker && recordingSpeaker !== speaker) {
    return;
  }

  // Strictly show "SARVAM_API_KEY Not Set" when key is unconfigured and Demo Toggle is OFF
  if (!systemStatus.api_key_configured) {
    openKeyMissingModal();
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showNoticeModal(
      'Microphone Unavailable',
      'Browser microphone capture requires HTTPS or localhost. Turn on the Demo Conversation switch at the top to run the voice demo.',
    );
    return;
  }

  try {
    const ctx = ensureAudioContext();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    micStream = stream;
    micSampleChunks = [];
    micInputSampleRate = ctx ? ctx.sampleRate : 48000;
    recordingSpeaker = speaker;

    const source = ctx.createMediaStreamSource(stream);
    micSourceNode = source;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.65;
    source.connect(analyser);

    // ScriptProcessorNode encodes clean PCM samples across every browser without WebM codec quirks
    const processor = ctx.createScriptProcessor(4096, 1, 1);
    micProcessorNode = processor;
    processor.onaudioprocess = (e) => {
      if (!recordingSpeaker) return;
      const ch0 = e.inputBuffer.getChannelData(0);
      micSampleChunks.push(new Float32Array(ch0));
    };

    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(ctx.destination);

    startMicTimer(speaker, analyser);
  } catch (err) {
    cleanupMicNodes();
    recordingSpeaker = null;
    showNoticeModal(
      'Microphone Permission Needed',
      'Could not access the microphone. Allow microphone access in browser settings, or turn on the Demo Conversation switch above.',
    );
  }
}

let toastTimer = null;

function showToast(title, subtitle = '', durationMs = 4200) {
  const banner = document.getElementById('toast-banner');
  const titleEl = document.getElementById('toast-title');
  const subEl = document.getElementById('toast-sub');
  const track = document.querySelector('.demo-switch-track');
  if (!banner) return;

  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }

  titleEl.textContent = title;
  subEl.textContent = subtitle;
  subEl.classList.toggle('hidden', !subtitle);
  banner.classList.remove('hidden');

  if (track) {
    track.classList.add('nudge');
    setTimeout(() => track.classList.remove('nudge'), 1400);
  }

  toastTimer = setTimeout(() => {
    hideToast();
  }, durationMs);
}

function hideToast() {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  const banner = document.getElementById('toast-banner');
  if (banner) banner.classList.add('hidden');
}

function openKeyMissingModal() {
  showToast('API key not set', 'Use Demo Conversation above to preview.');
}

function cleanupMicNodes() {
  try {
    if (micProcessorNode) {
      micProcessorNode.disconnect();
      micProcessorNode.onaudioprocess = null;
    }
    if (micSourceNode) micSourceNode.disconnect();
    if (micStream) micStream.getTracks().forEach((t) => t.stop());
  } catch {}
  micProcessorNode = null;
  micSourceNode = null;
  micStream = null;
}

async function stopMicCapture() {
  if (!recordingSpeaker) return;
  const sp = recordingSpeaker;
  recordingSpeaker = null;
  clearMicTimer();
  cleanupMicNodes();

  const wavBlob = encodeMonoWav16k(micSampleChunks, micInputSampleRate);
  micSampleChunks = [];

  if (!wavBlob || wavBlob.size < 2000) {
    hideFlowBar();
    setSpeakerBtnVisual(null, null);
    showNoticeModal('Too Short', 'Please speak clearly into the microphone and try again.');
    return;
  }

  setSpeakerBtnVisual(sp, 'processing');
  showFlowBar({
    role: sp,
    speakerLabel: sp === 'patient' ? 'Patient · Transcribing' : 'Doctor · Translating',
    stateLabel: 'Processing speech…',
    mode: 'processing',
  });
  document.getElementById('btn-patient-mic').disabled = true;
  document.getElementById('btn-doctor-mic').disabled = true;

  try {
    await submitAudioBlob(sp, wavBlob);
  } finally {
    document.getElementById('btn-patient-mic').disabled = false;
    document.getElementById('btn-doctor-mic').disabled = false;
    setSpeakerBtnVisual(null, null);
  }
}

function encodeMonoWav16k(chunks, inputSampleRate) {
  if (!chunks || chunks.length === 0) return null;
  let totalLen = 0;
  for (const c of chunks) totalLen += c.length;
  if (totalLen === 0) return null;

  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  const targetRate = 16000;
  const ratio = inputSampleRate / targetRate;
  const newLen = Math.max(1, Math.round(merged.length / ratio));
  const downsampled = new Int16Array(newLen);
  for (let i = 0; i < newLen; i++) {
    const srcIdx = Math.min(merged.length - 1, Math.floor(i * ratio));
    const s = Math.max(-1, Math.min(1, merged[srcIdx]));
    downsampled[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }

  const buffer = new ArrayBuffer(44 + downsampled.length * 2);
  const view = new DataView(buffer);
  const writeStr = (pos, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(pos + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + downsampled.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, downsampled.length * 2, true);

  let p = 44;
  for (let i = 0; i < downsampled.length; i++, p += 2) {
    view.setInt16(p, downsampled[i], true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

function startMicTimer(speaker, analyser = null) {
  recordSeconds = 15;
  const btnId = speaker === 'patient' ? 'btn-patient-mic' : 'btn-doctor-mic';
  setSpeakerBtnVisual(speaker, 'recording');

  showFlowBar({
    role: speaker,
    speakerLabel: speaker === 'patient' ? 'Patient · Listening (TA)' : 'Doctor · Listening (EN)',
    stateLabel: '15s',
    mode: 'speaking',
  });
  startVisualizerLoop(analyser, btnId);

  const timerBadge = document.getElementById('timer-badge');
  const timerText = document.getElementById('timer-text');
  timerBadge.classList.remove('hidden');
  timerText.textContent = `${recordSeconds}s`;

  recordTimer = setInterval(() => {
    recordSeconds -= 1;
    const rem = Math.max(0, recordSeconds);
    timerText.textContent = `${rem}s`;
    const flowSt = document.getElementById('flow-state-text');
    if (flowSt) flowSt.textContent = `${rem}s`;
    if (recordSeconds <= 0) {
      stopMicCapture();
    }
  }, 1000);
}

function clearMicTimer() {
  if (recordTimer) {
    clearInterval(recordTimer);
    recordTimer = null;
  }
  document.getElementById('timer-badge').classList.add('hidden');
  hideFlowBar();
  setSpeakerBtnVisual(null, null);
}

async function blobToBase64(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.readAsDataURL(blob);
  });
}

async function submitAudioBlob(speaker, blob) {
  const sid = await ensureSession();
  const audioBase64 = await blobToBase64(blob);
  const endpoint = speaker === 'patient' ? '/patient/speech' : '/doctor/speech';
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: sid,
      audio_data: audioBase64,
      mime_type: blob.type || 'audio/wav',
      strict_live: true,
    }),
  });
  if (!res.ok) {
    hideFlowBar();
    let msg = 'API key not set. Use Demo Conversation above to preview.';
    try {
      const errData = await res.json();
      if (errData && errData.detail) msg = errData.detail;
    } catch {}
    if (msg.toLowerCase().includes('not set') || msg.includes('403')) {
      systemStatus.api_key_configured = false;
      showToast('API key not set', 'Use Demo Conversation above to preview.');
    } else {
      showToast('Could not process audio', msg);
    }
    return;
  }
  const data = await res.json();
  hideFlowBar();
  await recordResponseAsTurn(speaker, data);
}

async function recordResponseAsTurn(speaker, data) {
  const turn = {
    turn_id: data.turn_id,
    speaker,
    source_text: speaker === 'patient' ? data.original_tamil : data.original_english,
    target_text: speaker === 'patient' ? data.english_text : data.tamil_text,
    verification_status: data.verification_status || 'VERIFIED',
    flags: Array.isArray(data.flags) ? data.flags : [],
    tts_audio_b64: data.tts_audio_b64 || '',
    target_audio_url: '',
    audio_mime: data.audio_mime || 'audio/wav',
    cost_inr: Number(data.cost_inr || 0),
    is_manually_corrected: false,
    timestamp: new Date().toISOString(),
  };
  turns.push(turn);
  renderTurns();
  if (speaker === 'doctor' && turn.tts_audio_b64) {
    playingTurnId = turn.turn_id;
    renderTurns();
    await playBase64AudioWithVisualizer(turn.tts_audio_b64, turn.audio_mime, {
      role: 'zarina',
      speakerLabel: 'Doctor → Tamil Audio',
      stateLabel: 'Speaking Tamil…',
    });
    playingTurnId = null;
    renderTurns();
  }
}

// ── Render Turn Feed ──────────────────────────────────────────────────────────
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderTurns() {
  const feedWrap = document.getElementById('turn-feed-wrap');
  const list = document.getElementById('turn-list');
  const empty = document.getElementById('empty-state');
  const newBtn = document.getElementById('btn-new-session');
  const alertBanner = document.getElementById('safety-alert-banner');
  const alertText = document.getElementById('safety-alert-text');

  if (turns.length === 0) {
    newBtn.classList.add('hidden');
    alertBanner.classList.add('hidden');
    list.innerHTML = '';
    list.classList.add('hidden');
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');
  list.classList.remove('hidden');
  newBtn.classList.remove('hidden');

  const flaggedCount = turns.filter((t) => t.verification_status === 'FLAGGED').length;
  if (flaggedCount > 0) {
    alertBanner.classList.remove('hidden');
    alertText.textContent = `${flaggedCount} turn${flaggedCount > 1 ? 's' : ''} flagged for clinical verification.`;
  } else {
    alertBanner.classList.add('hidden');
  }

  list.innerHTML = turns
    .map((t) => {
      const isPatient = t.speaker === 'patient';
      const isFlagged = t.verification_status === 'FLAGGED';
      const statusBadge = t.is_manually_corrected
        ? `<span class="badge corrected">${SVG_EDIT}<span>Corrected</span></span>`
        : isFlagged
        ? `<span class="badge flagged">${SVG_ALERT_SM}<span>Flagged</span></span>`
        : `<span class="badge verified">${SVG_CHECK_SM}<span>Verified</span></span>`;

      const flagsHtml =
        t.flags && t.flags.length > 0
          ? `<div class="flags-box">
               <div class="flags-title">Confirm with patient:</div>
               ${t.flags.map((f) => `<div class="flag-msg">• ${escapeHtml(f.message)}</div>`).join('')}
             </div>`
          : '';

      const replayBtn = !isPatient
        ? `<button type="button" class="btn-card btn-replay ${playingTurnId === t.turn_id ? 'playing' : ''}" onclick="replayTurn('${t.turn_id}')">
             ${SVG_SPEAKER}<span>${playingTurnId === t.turn_id ? 'Playing…' : 'Replay Tamil'}</span>
           </button>`
        : '';

      const timeStr = new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      return `
        <article class="turn-card ${isPatient ? 'patient' : 'doctor'} ${isFlagged ? 'flagged' : ''}">
          <div class="turn-header">
            <div class="speaker-row">
              <div class="speaker-circle ${isPatient ? 'patient' : 'doctor'}">${isPatient ? SVG_PATIENT : SVG_DOCTOR}</div>
              <span class="speaker-name ${isPatient ? 'patient' : 'doctor'}">
                ${isPatient ? 'Patient (Tamil)' : 'Doctor (English)'}
              </span>
            </div>
            ${statusBadge}
          </div>

          <div class="text-block">
            <div class="text-label">${isPatient ? 'Tamil (Patient Original)' : 'English (Doctor Original)'}</div>
            <div class="source-text">${escapeHtml(t.source_text)}</div>
          </div>

          <div class="text-block">
            <div class="text-label">${isPatient ? 'English Translation' : 'Tamil Translation'}</div>
            <div class="target-text">${escapeHtml(t.target_text)}</div>
          </div>

          ${flagsHtml}

          <div class="card-footer">
            <div class="card-actions">
              ${replayBtn}
              <button type="button" class="btn-card btn-edit" onclick="openEditTurn('${t.turn_id}')">${SVG_EDIT}<span>Edit Turn</span></button>
            </div>
            <span class="time-label">${timeStr}</span>
          </div>
        </article>`;
    })
    .join('');

  feedWrap.scrollTop = feedWrap.scrollHeight;
}

async function replayTurn(turnId) {
  const turn = turns.find((t) => t.turn_id === turnId);
  if (!turn || isDemoRunning) return;
  playingTurnId = turnId;
  renderTurns();
  try {
    if (turn.target_audio_url && !turn.is_manually_corrected) {
      await playAudioUrlWithVisualizer(turn.target_audio_url, {
        role: 'zarina',
        speakerLabel: 'Doctor → Tamil Audio',
        stateLabel: 'Replaying…',
      });
      return;
    }

    let b64 = turn.tts_audio_b64;
    let mime = turn.audio_mime || 'audio/wav';
    if (!b64 && turn.target_text) {
      const res = await fetch(`${API_BASE}/tts/speak`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: turn.target_text, language_code: 'ta-IN' }),
      });
      if (res.ok) {
        const d = await res.json();
        b64 = d.audio_b64 || '';
        mime = d.audio_mime || 'audio/wav';
        turn.tts_audio_b64 = b64;
        turn.audio_mime = mime;
      }
    }
    if (b64) {
      await playBase64AudioWithVisualizer(b64, mime, {
        role: 'zarina',
        speakerLabel: 'Doctor → Tamil Audio',
        stateLabel: 'Replaying…',
      });
    } else {
      showNoticeModal('Audio Unavailable', 'Could not load Tamil speech audio for this turn.');
    }
  } finally {
    playingTurnId = null;
    renderTurns();
  }
}

// ── Edit Turn ─────────────────────────────────────────────────────────────────
function openEditTurn(turnId) {
  const turn = turns.find((t) => t.turn_id === turnId);
  if (!turn || isDemoRunning) return;
  if (!systemStatus.api_key_configured) {
    showToast('API key not set', 'Use Demo Conversation above to preview.');
    return;
  }
  editingTurnId = turnId;
  document.getElementById('edit-modal-title').textContent =
    turn.speaker === 'doctor' ? 'Edit English Text' : 'Edit Tamil Text';
  document.getElementById('edit-modal-sub').textContent =
    turn.speaker === 'doctor'
      ? 'Updates the Tamil translation and plays corrected speech to the patient.'
      : 'Updates the English clinical translation.';
  document.getElementById('edit-textarea').value = turn.source_text;
  document.getElementById('edit-modal').classList.remove('hidden');
}

function closeEditModal() {
  editingTurnId = null;
  document.getElementById('edit-modal').classList.add('hidden');
}

async function saveTurnEdit() {
  const turn = turns.find((t) => t.turn_id === editingTurnId);
  const newText = document.getElementById('edit-textarea').value.trim();
  if (!turn || !newText) return;
  if (!systemStatus.api_key_configured) {
    closeEditModal();
    showToast('API key not set', 'Use Demo Conversation above to preview.');
    return;
  }
  if (newText === turn.source_text.trim()) {
    closeEditModal();
    return;
  }

  const btn = document.getElementById('btn-save-edit');
  btn.disabled = true;
  btn.textContent = 'Saving…';
  try {
    const sid = await ensureSession();
    const targetLang = turn.speaker === 'doctor' ? 'ta' : 'en';
    const res = await fetch(`${API_BASE}/turn/correct`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: sid,
        turn_id: turn.turn_id,
        corrected_text: newText,
        target_language: targetLang,
        regenerate_audio: targetLang === 'ta',
        strict_live: true,
      }),
    });
    if (!res.ok) {
      systemStatus.api_key_configured = false;
      closeEditModal();
      showToast('API key not set', 'Use Demo Conversation above to preview.');
      return;
    }
    const data = await res.json();
    turn.source_text = newText;
    turn.target_text = data.updated_text || turn.target_text;
    turn.verification_status = data.verification_status || turn.verification_status;
    turn.flags = data.flags || [];
    turn.tts_audio_b64 = data.tts_audio_b64 || turn.tts_audio_b64;
    turn.audio_mime = data.audio_mime || turn.audio_mime || 'audio/wav';
    turn.target_audio_url = '';
    turn.is_manually_corrected = true;
    closeEditModal();
    renderTurns();
    if (turn.speaker === 'doctor' && turn.tts_audio_b64) {
      await playBase64AudioWithVisualizer(turn.tts_audio_b64, turn.audio_mime, {
        role: 'zarina',
        speakerLabel: 'Doctor → Updated Audio',
        stateLabel: 'Speaking Tamil…',
      });
    }
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save & Re-translate';
  }
}

// ── Predefined Drawer ─────────────────────────────────────────────────────────
function openPredefinedDrawer() {
  renderDrawerTabs();
  renderDrawerQuestions();
  document.getElementById('predefined-drawer').classList.remove('hidden');
  requestAnimationFrame(() => {
    const activeTab = document.querySelector('#drawer-tabs .cat-tab.active');
    if (activeTab && typeof activeTab.scrollIntoView === 'function') {
      activeTab.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
    }
  });
}

function closePredefinedDrawer(e) {
  if (e && e.target !== document.getElementById('predefined-drawer')) return;
  if (isDemoRunning) return;
  stopCurrentAudio();
  playingPredefId = null;
  document.getElementById('predefined-drawer').classList.add('hidden');
}

function selectCategory(catKey) {
  selectedCategory = catKey;
  renderDrawerTabs();
  renderDrawerQuestions();
}

function renderDrawerTabs() {
  const el = document.getElementById('drawer-tabs');
  el.innerHTML = CATEGORIES.map(
    (c) => `
      <button type="button" class="cat-tab ${c.key === selectedCategory ? 'active' : ''}" onclick="selectCategory('${c.key}')">
        ${c.label}
      </button>`,
  ).join('');
  const activeTab = el.querySelector('.cat-tab.active');
  if (activeTab && typeof activeTab.scrollIntoView === 'function') {
    activeTab.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
  }
}

function renderDrawerQuestions() {
  const el = document.getElementById('drawer-questions');
  const items = predefinedQuestions
    .filter((q) => q.category === selectedCategory)
    .sort((a, b) => (PRIORITY_ORDER[a.id] ?? 99) - (PRIORITY_ORDER[b.id] ?? 99));

  el.innerHTML = items
    .map((q) => {
      const isPlaying = playingPredefId === q.id;
      return `
        <button type="button" class="q-row ${isPlaying ? 'active' : ''}" onclick="playPredefined('${q.id}')">
          <div style="flex:1">
            <div class="q-en">${escapeHtml(q.english_text)}</div>
          </div>
          <div class="q-play-circle">${isPlaying ? HTML_BTN_WF : SVG_PLAY}</div>
        </button>`;
    })
    .join('');
}

async function playPredefined(qId) {
  if (isDemoRunning || playingPredefId) return;
  const q = predefinedQuestions.find((item) => item.id === qId);
  if (!q) return;
  playingPredefId = qId;
  renderDrawerQuestions();

  const files = q.audio_filenames && q.audio_filenames.length > 0 ? q.audio_filenames : [q.audio_filename];
  const prev = lastVariantIdx[qId];
  let idx = Math.floor(Math.random() * files.length);
  if (files.length > 1 && idx === prev) {
    idx = (prev + 1) % files.length;
  }
  lastVariantIdx[qId] = idx;
  const filename = files[idx];
  const variations = q.tamil_native_text && q.tamil_native_text.length > 0 ? q.tamil_native_text : [q.tamil_text];
  const tamilText = variations[idx % variations.length] || q.tamil_text;
  let chosenUrl = `/assets/audio/char_zarina/${filename}`;

  try {
    let ok = await playAudioUrlWithVisualizer(chosenUrl, {
      role: 'zarina',
      speakerLabel: 'Zarina · Predefined',
      stateLabel: 'Speaking Tamil…',
      showBar: false,
    });
    if (!ok) {
      chosenUrl = `/assets/audio/predefined/${filename}`;
      await playAudioUrlWithVisualizer(chosenUrl, {
        role: 'zarina',
        speakerLabel: 'Zarina · Predefined',
        stateLabel: 'Speaking Tamil…',
        showBar: false,
      });
    }

    // Record the predefined question directly into the live consultation conversation
    let loggedTurnId = `predef_${q.id}_${Date.now()}`;
    try {
      const sid = await ensureSession();
      const res = await fetch(`${API_BASE}/session/predefined-turn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: sid,
          question_id: q.id,
          english_text: q.english_text,
          tamil_text: tamilText,
          audio_url: chosenUrl,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.turn_id) loggedTurnId = d.turn_id;
      }
    } catch {}

    appendTurnObj({
      turn_id: loggedTurnId,
      speaker: 'doctor',
      source_text: q.english_text,
      target_text: tamilText,
      verification_status: 'VERIFIED',
      flags: [],
      target_audio_url: chosenUrl,
      cost_inr: 0.0,
    });
  } finally {
    playingPredefId = null;
    renderDrawerQuestions();
    document.getElementById('predefined-drawer').classList.add('hidden');
  }
}

// ── Clinical Summary Screen ───────────────────────────────────────────────────
async function handleGenerateSummary() {
  if (turns.length === 0) {
    showNoticeModal(
      'No Turns Recorded',
      'Turn on Demo Conversation at the top or record a patient/doctor turn before generating a clinical summary.',
    );
    return;
  }
  const btn = document.getElementById('btn-generate-summary');
  btn.disabled = true;
  btn.innerHTML = `${SVG_SPIN}<span>Generating Clinical Summary…</span>`;
  try {
    const sid = await ensureSession();
    const res = await fetch(`${API_BASE}/session/summary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: sid,
        turns: turns.map((t) => ({
          turn_id: t.turn_id,
          speaker: t.speaker,
          source_text: t.source_text,
          target_text: t.target_text,
          verification_status: t.verification_status,
          flags: t.flags,
          is_manually_corrected: Boolean(t.is_manually_corrected),
          cost_inr: t.cost_inr,
        })),
      }),
    });
    if (!res.ok) {
      showNoticeModal('Summary Error', 'Could not generate clinical summary.');
      return;
    }
    const data = await res.json();
    renderSummary(data);
    document.getElementById('screen-consultation').classList.add('hidden');
    document.getElementById('screen-summary').classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.innerHTML = `${SVG_SUMMARY}<span>Generate Clinical Summary</span>`;
  }
}

function showConsultationScreen() {
  document.getElementById('screen-summary').classList.add('hidden');
  document.getElementById('screen-consultation').classList.remove('hidden');
}

function renderSummary(data) {
  const cs = data.clinical_summary || {};
  const renderListCard = (title, items, extraClass = '', dotClass = '') =>
    items && items.length > 0
      ? `<div class="section-card ${extraClass}">
           <div class="section-head">${title}</div>
           ${items.map((x) => `<div class="bullet-row"><span class="bullet-dot ${dotClass}"></span><span>${escapeHtml(x)}</span></div>`).join('')}
         </div>`
      : '';

  const renderChipsCard = (title, items, chipClass = '', extraClass = '') =>
    items && items.length > 0
      ? `<div class="section-card ${extraClass}">
           <div class="section-head">${title}</div>
           <div class="chip-row">${items.map((x) => `<span class="chip ${chipClass}">${escapeHtml(x)}</span>`).join('')}</div>
         </div>`
      : '';

  const flags = (cs.flagged_verification_alerts || []).map((f) => f.warning || f.message).filter(Boolean);
  const negatives = (cs.pertinent_negatives || []).filter((n) => !n.toLowerCase().includes('none specifically'));

  document.getElementById('summary-content').innerHTML = `
    <div class="section-card highlight span-full">
      <div class="section-head">${SVG_DOCTOR}<span>Chief Complaint</span></div>
      <div class="chief-text">${escapeHtml(cs.chief_complaint || 'Consultation Recorded')}</div>
    </div>
    ${renderListCard('Key Takeaways', cs.key_points)}
    ${renderListCard('Plan & Next Steps', cs.doctor_plan)}
    ${renderChipsCard('Symptoms Mentioned', cs.reported_symptoms)}
    ${renderChipsCard('Affected Area', cs.affected_body_sides)}
    ${renderListCard('Patient Denied', negatives)}
    ${renderChipsCard('Confirmed Allergies', cs.known_allergies, 'allergy')}
    ${renderListCard(`${SVG_ALERT_SM}<span>Items to Confirm</span>`, flags, 'alert-card span-full', 'warn')}
    <div class="stats-row span-full">
      <div class="stat-box">
        <div class="stat-val">${data.total_turns ?? turns.length}</div>
        <div class="stat-lbl">Spoken Turns</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
        <div class="stat-lbl">Generated</div>
      </div>
    </div>
    <p class="summary-disclaimer span-full">
      Communication aid only • Verify clinical decisions directly with the patient
    </p>`;
}

// ── Custom Branded Modals ─────────────────────────────────────────────────────
function openConfirmModal({
  title,
  message,
  confirmText,
  secondaryText = null,
  cancelText = 'Cancel',
  destructive = true,
  showCompliance = true,
  icon = SVG_MODAL_TRASH,
  onConfirm,
  onSecondary = null,
}) {
  const emblem = document.getElementById('confirm-emblem');
  const okBtn = document.getElementById('confirm-ok-btn');
  const secBtn = document.getElementById('confirm-secondary-btn');
  const cancelBtn = document.getElementById('confirm-cancel-btn');
  const compPill = document.getElementById('confirm-compliance');

  emblem.className = `confirm-emblem ${destructive ? 'danger' : 'primary'}`;
  emblem.innerHTML = icon;
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-msg').innerHTML = escapeHtml(message).replace(/\n/g, '<br/>');
  okBtn.className = `btn-modal-primary ${destructive ? 'danger' : 'primary'}`;
  okBtn.textContent = confirmText;

  if (secondaryText && onSecondary) {
    secBtn.textContent = secondaryText;
    secBtn.classList.remove('hidden');
  } else {
    secBtn.classList.add('hidden');
  }

  if (cancelText) {
    cancelBtn.textContent = cancelText;
    cancelBtn.classList.remove('hidden');
  } else {
    cancelBtn.classList.add('hidden');
  }

  if (showCompliance) compPill.classList.remove('hidden');
  else compPill.classList.add('hidden');

  confirmCallback = onConfirm;
  secondaryCallback = onSecondary;

  okBtn.onclick = async () => {
    const fn = confirmCallback;
    closeConfirmModal();
    if (fn) await fn();
  };

  secBtn.onclick = async () => {
    const fn = secondaryCallback;
    closeConfirmModal();
    if (fn) await fn();
  };

  document.getElementById('confirm-modal').classList.remove('hidden');
}

function closeConfirmModal() {
  confirmCallback = null;
  secondaryCallback = null;
  document.getElementById('confirm-modal').classList.add('hidden');
}

function showNoticeModal(title, message) {
  openConfirmModal({
    title,
    message,
    confirmText: 'Got It',
    secondaryText: null,
    cancelText: null,
    destructive: false,
    showCompliance: false,
    icon: SVG_MODAL_INFO,
    onConfirm: null,
  });
}

function openResetConfirm() {
  openConfirmModal({
    title: 'Start New Consultation?',
    message: 'This will clear the current conversation from device memory.',
    confirmText: 'Clear & Reset',
    cancelText: 'Cancel',
    destructive: true,
    showCompliance: true,
    icon: SVG_MODAL_RESET,
    onConfirm: () => resetConsultation(),
  });
}

function openWipeConfirm() {
  openConfirmModal({
    title: 'Finish & Clear Consultation?',
    message: 'All conversation text and audio will be permanently wiped from device memory so you are ready for the next patient.',
    confirmText: 'Clear & Next Patient',
    cancelText: 'Cancel',
    destructive: true,
    showCompliance: true,
    icon: SVG_MODAL_TRASH,
    onConfirm: async () => {
      await resetConsultation();
      showConsultationScreen();
    },
  });
}

async function resetConsultation({ preserveDemoToken = false } = {}) {
  if (!preserveDemoToken && isDemoRunning) {
    abortAutomatedDemo();
  }
  stopCurrentAudio();
  const prevSid = sessionId;
  sessionId = null;
  turns = [];
  playingTurnId = null;
  renderTurns();
  if (!preserveDemoToken) {
    updateStatusIndicators();
  }
  if (prevSid) {
    fetch(`${API_BASE}/session/end`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: prevSid }),
    }).catch(() => {});
  }
  await ensureSession();
}

window.addEventListener('DOMContentLoaded', initApp);
