#!/usr/bin/env node
/**
 * Bridge: voice-bot-automation ↔ kore-xo-testing
 *
 * Usage:
 *   node scripts/run-kore-calls.mjs \
 *     --testRunId <uuid> \
 *     --flow "Main Voice Flow" \
 *    [--api  https://voice-bot-api-production.up.railway.app] \
 *    [--kore ~/.claude/skills/kore-xo-testing] \
 *    [--run  smoke_1221] \
 *    [--port 9333] \
 *    [--voice ar-AE-FatimaNeural] \
 *    [--only TC-001,TC-002]
 *
 * What it does:
 *   1. Fetches scenarios.json from the backend for the given testRunId
 *   2. Runs run_voice.mjs (kore-xo-testing) to place real calls via Chrome
 *   3. Reads per-call JSON output
 *   4. POSTs results (bot messages + session ids) back to the backend
 *   5. Backend scores each call and finalises the run
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { homedir, tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

// ── CLI args ──────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };

const TEST_RUN_ID = arg('testRunId');
const FLOW        = arg('flow');
const API         = (arg('api', 'https://voice-bot-api-production.up.railway.app')).replace(/\/$/, '');
const KORE_SKILL  = resolve(arg('kore', join(homedir(), '.claude', 'skills', 'kore-xo-testing')));
const RUN_NAME    = arg('run', `run_${Date.now()}`);
const PORT        = arg('port', '9333');
const VOICE       = arg('voice', 'ar-AE-FatimaNeural');
const ONLY        = arg('only');

if (!TEST_RUN_ID || !FLOW) {
  console.error('Usage: node run-kore-calls.mjs --testRunId <uuid> --flow "<flow name>" [options]');
  process.exit(1);
}

// ── Validate kore skill path ──────────────────────────────────────────────────
const RUN_VOICE = join(KORE_SKILL, 'scripts', 'voice', 'run_voice.mjs');
if (!existsSync(RUN_VOICE)) {
  console.error(`kore-xo-testing skill not found at: ${KORE_SKILL}`);
  console.error('Install it with:');
  console.error(`  cp -r /path/to/kore-xo-testing ~/.claude/skills/kore-xo-testing`);
  process.exit(1);
}

// ── 1. Fetch scenarios from backend ──────────────────────────────────────────
console.log(`Fetching scenarios for run ${TEST_RUN_ID} from ${API}...`);
let scenarios;
try {
  const url = `${API}/api/pipeline/kore-scenarios/${TEST_RUN_ID}?voice=${encodeURIComponent(VOICE)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  scenarios = await res.json();
} catch (err) {
  console.error('Failed to fetch scenarios:', err.message);
  process.exit(1);
}

console.log(`Got ${scenarios.scenarios.length} scenario(s)`);

// Save testCaseId → scenarioId mapping before writing (run_voice.mjs doesn't know about testCaseId)
const idMap = {}; // scenarioId → testCaseId
for (const s of scenarios.scenarios) {
  idMap[s.id] = s.testCaseId;
  delete s.testCaseId; // run_voice.mjs doesn't need it
}

// Write scenarios.json to a temp file
const scenariosPath = join(tmpdir(), `kore-scenarios-${TEST_RUN_ID.slice(0, 8)}.json`);
writeFileSync(scenariosPath, JSON.stringify(scenarios, null, 2));
console.log(`Scenarios written to ${scenariosPath}`);

// ── 2. Run kore-xo-testing ────────────────────────────────────────────────────
const runsDir = join(homedir(), '.kore-xo-testing', 'runs', RUN_NAME);
mkdirSync(runsDir, { recursive: true });

const koreArgs = [
  RUN_VOICE,
  scenariosPath,
  '--run', RUN_NAME,
  '--flow', FLOW,
  '--port', PORT,
];
if (ONLY) koreArgs.push('--only', ONLY);

console.log(`\nStarting kore runner (run: ${RUN_NAME})...`);
console.log(`  node ${koreArgs.join(' ')}\n`);

const result = spawnSync('node', koreArgs, { stdio: 'inherit', encoding: 'utf8' });
if (result.status !== 0) {
  console.error('run_voice.mjs exited with error. Check output above.');
  // Don't exit — still try to submit whatever results were written
}

// ── 3. Read per-call JSON output ─────────────────────────────────────────────
console.log(`\nReading call results from ${runsDir}...`);

const callResults = [];
for (const [scenarioId, testCaseId] of Object.entries(idMap)) {
  const callFile = join(runsDir, `${scenarioId}.json`);
  if (!existsSync(callFile)) {
    console.warn(`  No output file for ${scenarioId} — skipping`);
    continue;
  }

  let callData;
  try {
    callData = JSON.parse(readFileSync(callFile, 'utf8'));
  } catch {
    console.warn(`  Failed to parse ${callFile} — skipping`);
    continue;
  }

  const botMessages = (callData.stream?.botMessages ?? [])
    .filter(m => typeof m === 'string' && m.trim());

  // Fallback: extract bot text from entries if stream is empty
  const fallbackText = botMessages.length === 0
    ? (callData.entries ?? []).map(e => e.body).filter(Boolean)
    : [];

  callResults.push({
    testCaseId,
    connected: !!callData.connected,
    botMessages: botMessages.length ? botMessages : fallbackText,
    koreSessionId: callData.koreUserId ?? callData.callId ?? null,
    durationSeconds: callData.wallSec ?? 0,
  });

  console.log(`  ${scenarioId}: ${callData.connected ? 'connected' : 'NOT CONNECTED'} | ${botMessages.length} bot message(s)`);
}

if (callResults.length === 0) {
  console.error('No results to submit. Exiting.');
  process.exit(1);
}

// ── 4. POST results back to backend ──────────────────────────────────────────
console.log(`\nSubmitting ${callResults.length} result(s) to ${API}...`);

try {
  const res = await fetch(`${API}/api/pipeline/kore-results/${TEST_RUN_ID}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ results: callResults }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  const summary = await res.json();
  console.log(`\nDone. Scored: ${summary.scored} | Passed: ${summary.passed} | Failed: ${summary.failed}`);
} catch (err) {
  console.error('Failed to submit results:', err.message);
  process.exit(1);
}
