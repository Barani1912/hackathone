import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import assert from 'node:assert/strict';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'src');

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function getAllFiles(dir, exts = ['.ts', '.tsx']) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...getAllFiles(full, exts));
    else if (exts.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

function httpJson(url, method = 'GET', bodyObj = null) {
  return new Promise((resolve, reject) => {
    const data = bodyObj ? Buffer.from(JSON.stringify(bodyObj), 'utf8') : null;
    const req = https.request(
      url,
      {
        method,
        headers: data
          ? {
              'Content-Type': 'application/json; charset=utf-8',
              'Content-Length': data.length,
            }
          : {},
        timeout: 30000,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          try {
            resolve({ status: res.statusCode, json: JSON.parse(text) });
          } catch {
            resolve({ status: res.statusCode, raw: text });
          }
        });
      },
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error(`Timeout calling ${url}`));
    });
    if (data) req.write(data);
    req.end();
  });
}

console.log('=== 1. Frontend Static UI/UX & Asset Audit ===');

// 1a. Verify app.json assets exist & are non-empty PNGs
const appJson = JSON.parse(read('app.json'));
const iconPaths = [
  appJson.expo.icon,
  appJson.expo.android.adaptiveIcon.foregroundImage,
  appJson.expo.android.adaptiveIcon.backgroundImage,
  appJson.expo.android.adaptiveIcon.monochromeImage,
  appJson.expo.web.favicon,
  appJson.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-splash-screen')?.[1]?.image,
].filter(Boolean);

for (const rel of iconPaths) {
  const abs = path.join(ROOT, rel);
  assert.ok(fs.existsSync(abs), `Missing app.json asset: ${rel}`);
  const buf = fs.readFileSync(abs);
  assert.ok(buf.length > 100, `Asset too small: ${rel}`);
  assert.equal(buf.subarray(1, 4).toString('ascii'), 'PNG', `Not a valid PNG: ${rel}`);
}
console.log(`✓ Verified all ${iconPaths.length} PNG icon/splash assets in app.json`);

// 1b. Verify all predefined questions & audio map entries + zero mojibake
const pqContent = read('src/constants/predefinedQuestions.ts');
const audioMapContent = read('src/constants/predefinedAudioMap.ts');
assert.ok(!pqContent.includes('à®') && !pqContent.includes('à¯'), 'Detected UTF-8 mojibake in predefinedQuestions.ts');

const audioRefs = [...pqContent.matchAll(/audio_filename[s]?(?::|\s*=\s*)[\s\S]*?(q\d+_[a-z0-9_]+\.mp3)/g)];
const allMp3Matches = [...pqContent.matchAll(/"(q\d+_[a-z0-9_]+\.mp3)"/g)].map((m) => m[1]);
assert.ok(allMp3Matches.length >= 60, `Expected >= 60 predefined mp3 refs, found ${allMp3Matches.length}`);

for (const mp3 of allMp3Matches) {
  assert.ok(audioMapContent.includes(`'${mp3}'`), `Missing ${mp3} in predefinedAudioMap.ts`);
  const diskFile = path.join(ROOT, 'assets', 'audio', 'predefined', mp3);
  assert.ok(fs.existsSync(diskFile), `Missing MP3 file on disk: ${mp3}`);
  assert.ok(fs.statSync(diskFile).size > 1024, `Corrupt/empty MP3 file: ${mp3}`);
}
console.log(`✓ Verified ${allMp3Matches.length} predefined question MP3 references & audio files`);

// 1c. Verify UI hygiene (no Patient #1, no 0 Cost, no console.log, no raw [QUANTITY], safe toFixed)
const sourceFiles = getAllFiles(SRC);
const forbiddenCopy = ['Patient #', '(0 Cost)', '0 cost', 'Clinical Safety Verification Mismatch', 'None specifically noted'];
for (const file of sourceFiles) {
  const rel = path.relative(ROOT, file);
  const code = fs.readFileSync(file, 'utf8');

  for (const bad of forbiddenCopy) {
    assert.ok(!code.includes(bad), `Forbidden copy "${bad}" found in ${rel}`);
  }
  assert.ok(!/console\.log\(/.test(code), `Stray console.log found in ${rel}`);

  // Check every .toFixed call is guarded or on a safe literal/Number()
  for (const match of code.matchAll(/([a-zA-Z0-9_?.]+)\.toFixed\(/g)) {
    const target = match[1];
    assert.ok(
      code.includes(`Number(${target}`) || target.includes('Number(') || target === 'cost_inr' || target === 'Number',
      `Potentially unguarded .toFixed() on "${target}" in ${rel}`,
    );
  }
}
console.log(`✓ Audited ${sourceFiles.length} frontend source files for UI copy, logs, and .toFixed guards`);

// 1d. Verify SplashIntro layout keeps logo strictly centered & ConsultationScreen has no duplicate emptyLogo
const splashCode = read('src/components/SplashIntro.tsx');
assert.ok(splashCode.includes('logoCenterWrap'), 'SplashIntro missing locked centered logo wrapper');
assert.ok(!splashCode.includes('logoScale'), 'SplashIntro should not scale-jump the centered logo');
const consultCode = read('src/screens/ConsultationScreen.tsx');
assert.ok(!consultCode.includes('emptyLogo'), 'ConsultationScreen must not render duplicate splash logo');
assert.ok(consultCode.includes('KeyboardAvoidingView'), 'Edit Turn modal missing KeyboardAvoidingView');
console.log('✓ Verified SplashIntro center-lock and ConsultationScreen UX guards');

console.log('\n=== 2. Live Render Backend End-to-End API Smoke Check ===');
const BASE = 'https://hackathone-q8to.onrender.com';

const health = await httpJson(`${BASE}/health`);
assert.equal(health.status, 200, `Render /health failed: ${health.status}`);
assert.equal(health.json.status, 'healthy');
console.log(`✓ Render /health OK (${health.json.service} v${health.json.version})`);

const qs = await httpJson(`${BASE}/api/v1/questions/predefined`);
assert.equal(qs.status, 200);
assert.equal(qs.json.total_questions, 22);
console.log('✓ GET /api/v1/questions/predefined -> 22 questions');

const start = await httpJson(`${BASE}/api/v1/session/start`, 'POST', { patient_label: 'QA Smoke' });
assert.equal(start.status, 200);
const sid = start.json.session_id;
assert.ok(sid, 'Missing session_id from /session/start');
console.log(`✓ POST /api/v1/session/start -> ${sid}`);

const dummyWavB64 = Buffer.from('RIFF' + ' '.repeat(64), 'ascii').toString('base64');
const doc = await httpJson(`${BASE}/api/v1/doctor/speech`, 'POST', {
  session_id: sid,
  audio_data: dummyWavB64,
  mime_type: 'audio/wav',
});
assert.equal(doc.status, 200);
assert.ok(doc.json.tamil_text && doc.json.tamil_text.length > 0, 'Empty tamil_text from /doctor/speech');
assert.ok(doc.json.tts_audio_b64 && doc.json.tts_audio_b64.length > 1000, 'Empty tts_audio_b64 from /doctor/speech');
const wavBytes = Buffer.from(doc.json.tts_audio_b64, 'base64');
assert.equal(wavBytes.subarray(0, 4).toString('ascii'), 'RIFF', 'Doctor TTS audio is not RIFF WAV');
console.log(`✓ POST /api/v1/doctor/speech -> Tamil text + ${wavBytes.length} bytes RIFF WAV audio`);

const corr = await httpJson(`${BASE}/api/v1/turn/correct`, 'POST', {
  session_id: sid,
  turn_id: doc.json.turn_id,
  corrected_text: 'Please take rest for three days and drink water.',
  target_language: 'ta',
  regenerate_audio: true,
});
assert.equal(corr.status, 200);
assert.ok(corr.json.updated_text !== 'Please take rest for three days and drink water.', 'Turn edit was not translated to Tamil');
assert.ok(corr.json.tts_audio_b64 && corr.json.tts_audio_b64.length > 1000, 'Corrected turn did not regenerate Tamil TTS audio');
console.log(`✓ POST /api/v1/turn/correct -> re-translated to Tamil + regenerated TTS`);

const sum = await httpJson(`${BASE}/api/v1/session/summary`, 'POST', { session_id: sid });
assert.equal(sum.status, 200);
assert.ok(sum.json.clinical_summary.chief_complaint, 'Missing chief_complaint in /session/summary');
console.log(`✓ POST /api/v1/session/summary -> Chief Complaint: "${sum.json.clinical_summary.chief_complaint}"`);

const end = await httpJson(`${BASE}/api/v1/session/end`, 'POST', { session_id: sid });
assert.equal(end.status, 200);
assert.equal(end.json.status, 'PURGED');
console.log('✓ POST /api/v1/session/end -> Session purged cleanly');

console.log('\nALL QA AUDIT CHECKS PASSED!');
