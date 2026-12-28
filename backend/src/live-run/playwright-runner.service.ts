import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';

export interface RunEvent {
  type: 'progress' | 'tc-result' | 'complete' | 'error' | 'log';
  testRunId: string;
  data: Record<string, unknown>;
}

export interface TcResult {
  tcId: string;
  question: string;
  botReply: string;
  status: 'Pass' | 'Review' | 'Fail' | 'Error';
  score: number | null;
  reason: string;
  durationMs: number;
}

const SPRINKLR_URL = 'https://space-prod17.sprinklr.com';
const IVR_FLOW_URL = `${SPRINKLR_URL}/care/voice/ivr-flow`;
const FLOW_NAME = 'DO NOT USE - Copy of Redirect to Voice Bot';
const FLOW_VARIANT = 'Voicebot Flow';

// Chromium flags required for Web Audio + fake microphone + WebRTC
const BROWSER_ARGS = [
  '--use-fake-audio-for-media-stream',
  '--use-fake-ui-for-media-stream',
  '--autoplay-policy=no-user-gesture-required',
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--disable-dev-shm-usage',
  '--disable-gpu',
  '--allow-running-insecure-content',
];

@Injectable()
export class PlaywrightRunnerService {
  private readonly logger = new Logger(PlaywrightRunnerService.name);
  private readonly engineCode: string;
  private readonly email: string;
  private readonly password: string;

  // Per-run stop signals
  private readonly stopFlags = new Map<string, boolean>();
  // Session storage path for cookie persistence
  private readonly sessionPath: string;

  constructor(private readonly config: ConfigService) {
    this.engineCode = fs.readFileSync(
      path.join(__dirname, 'engine.js'),
      'utf-8',
    );
    this.email = this.config.get<string>('SPRINKLR_EMAIL') ?? '';
    this.password = this.config.get<string>('SPRINKLR_PASSWORD') ?? '';
    this.sessionPath = path.join('/tmp', 'sprinklr-session.json');
  }

  requestStop(testRunId: string) {
    this.stopFlags.set(testRunId, true);
  }

  private shouldStop(testRunId: string): boolean {
    return this.stopFlags.get(testRunId) === true;
  }

  // ── Core engine call helper ───────────────────────────────────────────────

  private async eng(page: Page, cmd: string, args: Record<string, unknown> = {}): Promise<unknown> {
    return page.evaluate(
      async ({ cmd, args, TAG }) => {
        return new Promise((resolve, reject) => {
          const id = Math.random().toString(36).slice(2);
          const timer = setTimeout(() => {
            window.removeEventListener('message', handler);
            reject(new Error(`Engine timeout: ${cmd}`));
          }, 60_000);
          function handler(e: MessageEvent) {
            if (e.data?.tag === TAG && e.data?.dir === 'res' && e.data?.id === id) {
              clearTimeout(timer);
              window.removeEventListener('message', handler);
              if (e.data.error) reject(new Error(e.data.error));
              else resolve(e.data.result);
            }
          }
          window.addEventListener('message', handler);
          window.postMessage({ tag: TAG, dir: 'req', id, cmd, args }, '*');
        });
      },
      { cmd, args, TAG: 'VBT_ENGINE' },
    );
  }

  // ── Browser lifecycle ─────────────────────────────────────────────────────

  private async launchBrowser(): Promise<{ browser: Browser; context: BrowserContext }> {
    const browser = await chromium.launch({
      headless: true,
      args: BROWSER_ARGS,
    });

    // Load saved cookies if they exist
    let storageState: Parameters<typeof browser.newContext>[0]['storageState'];
    if (fs.existsSync(this.sessionPath)) {
      try {
        storageState = JSON.parse(fs.readFileSync(this.sessionPath, 'utf-8'));
        this.logger.log('Loaded saved Sprinklr session');
      } catch {
        this.logger.warn('Could not load session file — will log in fresh');
      }
    }

    const context = await browser.newContext({
      storageState,
      viewport: { width: 1280, height: 900 },
      ignoreHTTPSErrors: true,
    });

    // Inject engine.js into every page before scripts run
    await context.addInitScript({ content: this.engineCode });

    return { browser, context };
  }

  private async saveSession(context: BrowserContext) {
    try {
      const state = await context.storageState();
      fs.writeFileSync(this.sessionPath, JSON.stringify(state));
      this.logger.log('Sprinklr session saved');
    } catch (e) {
      this.logger.warn('Could not save session: ' + String(e));
    }
  }

  // ── Sprinklr login ────────────────────────────────────────────────────────

  private async loginIfNeeded(page: Page): Promise<void> {
    await page.goto(SPRINKLR_URL, { waitUntil: 'domcontentloaded', timeout: 30_000 });

    // If we're already in the app, skip login
    if (!page.url().includes('login') && !page.url().includes('accounts') && !page.url().includes('auth/')) {
      this.logger.log('Already logged in to Sprinklr');
      return;
    }

    this.logger.log('Logging in to Sprinklr...');

    // Wait for email field (Sprinklr login form)
    const emailSel = 'input[type="email"], input[name="email"], input[placeholder*="email" i], input[placeholder*="user" i]';
    await page.waitForSelector(emailSel, { timeout: 15_000 });
    await page.fill(emailSel, this.email);

    // Some flows show email then password on next page
    const nextBtn = page.locator('button:has-text("Next"), button:has-text("Continue"), button[type="submit"]').first();
    if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextBtn.click();
      await page.waitForTimeout(1500);
    }

    const pwdSel = 'input[type="password"], input[name="password"]';
    await page.waitForSelector(pwdSel, { timeout: 15_000 });
    await page.fill(pwdSel, this.password);

    await page.keyboard.press('Enter');
    await page.waitForURL((url) => !url.toString().includes('login') && !url.toString().includes('accounts'), { timeout: 30_000 });

    this.logger.log('Logged in to Sprinklr successfully');
  }

  // ── Navigate to IVR flow and start the first test call ───────────────────

  private async startFirstCall(page: Page, emit: (e: RunEvent) => void, testRunId: string): Promise<void> {
    this.logger.log('Navigating to IVR flow page...');
    emit({ type: 'log', testRunId, data: { message: 'Navigating to IVR flow page...' } });

    await page.goto(IVR_FLOW_URL, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForTimeout(2000);

    // Find the specific flow row by name
    this.logger.log(`Looking for flow: "${FLOW_NAME}"`);
    emit({ type: 'log', testRunId, data: { message: `Locating flow: ${FLOW_NAME}` } });

    const flowRow = page.locator(`text="${FLOW_NAME}"`).first();
    await flowRow.waitFor({ timeout: 20_000 });
    await flowRow.click();
    await page.waitForTimeout(1500);

    // Choose "Voicebot Flow" variant if shown
    const variantBtn = page.locator(`text="${FLOW_VARIANT}"`).first();
    if (await variantBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await variantBtn.click();
      await page.waitForTimeout(1000);
    }

    // Click "Test" button to start the call
    emit({ type: 'log', testRunId, data: { message: 'Starting test call...' } });
    const testBtn = page.locator('button:has-text("Test"), button:has-text("Start Test"), [data-action="test"]').first();
    await testBtn.waitFor({ timeout: 10_000 });
    await testBtn.click();

    // Enable audio injection in the engine
    await this.eng(page, 'setEnabled', { on: true });

    // Wait for call to become active (up to 3 minutes)
    this.logger.log('Waiting for call to connect...');
    emit({ type: 'log', testRunId, data: { message: 'Waiting for call to connect...' } });

    const callConnected = await page.waitForFunction(
      () => {
        const btn = document.querySelector('svg[data-icon-name="SolidKeypad"]');
        return btn?.closest('button') !== null;
      },
      { timeout: 180_000 },
    ).then(() => true).catch(() => false);

    if (!callConnected) {
      throw new Error('Call did not connect within 3 minutes. Check Sprinklr IVR flow configuration.');
    }

    this.logger.log('Call connected');
    emit({ type: 'log', testRunId, data: { message: 'Call connected' } });
  }

  // ── Wait for the "Start Call Again" button to be ready ───────────────────

  private async startNextCall(page: Page): Promise<boolean> {
    const result = await this.eng(page, 'startCall') as { ok: boolean };
    if (result.ok) return true;
    // Wait up to 30s for button to appear
    const appeared = await page.waitForFunction(
      () => [...document.querySelectorAll('button')].some((b) => /Start Call Again/i.test(b.innerText || '')),
      { timeout: 30_000 },
    ).then(() => true).catch(() => false);
    if (!appeared) return false;
    const r2 = await this.eng(page, 'startCall') as { ok: boolean };
    return r2.ok;
  }

  // ── Extract bot reply from transcript rows ────────────────────────────────

  private extractBotReply(
    rows: { type: string; label: string; text: string }[],
    baseCount: number,
  ): string {
    const botRows = rows.filter(
      (r) => r.type === 'BrandMessage' && r.label === 'Bot Transcript' && r.text,
    );
    // Take only new bot rows since baseline
    return botRows.slice(baseCount).map((r) => r.text).join(' / ');
  }

  // ── Main run loop ─────────────────────────────────────────────────────────

  async runTestCases(
    testRunId: string,
    testCases: { id: string; question: string; expectedAnswer: string; isOutOfScope: boolean; lang?: string }[],
    ttsAudio: Map<string, string>,   // tcId → base64 MP3
    scoreFn: (tc: { expectedAnswer: string; isOutOfScope: boolean }, botReply: string) => { status: 'Pass' | 'Review' | 'Fail'; score: number | null; reason: string },
    emit: (e: RunEvent) => void,
  ): Promise<TcResult[]> {
    this.stopFlags.set(testRunId, false);
    const results: TcResult[] = [];

    let browser: Browser | null = null;
    let context: BrowserContext | null = null;
    let page: Page | null = null;

    try {
      ({ browser, context } = await this.launchBrowser());
      page = await context.newPage();

      // Login
      emit({ type: 'log', testRunId, data: { message: 'Logging in to Sprinklr...' } });
      await this.loginIfNeeded(page);
      await this.saveSession(context);

      // Start the first call
      await this.startFirstCall(page, emit, testRunId);

      // DTMF 2 for language selection
      await this.sleep(1000);
      const dtmfResult = await this.eng(page, 'dtmf', { digit: '2' });
      emit({ type: 'log', testRunId, data: { message: `DTMF 2 pressed: ${JSON.stringify(dtmfResult)}` } });

      // Wait for greeting
      emit({ type: 'log', testRunId, data: { message: 'Waiting for bot greeting...' } });
      await this.eng(page, 'waitBotTurn', { timeout: 30000, silenceMs: 1500, since: Date.now() });

      // Run each test case
      for (let i = 0; i < testCases.length; i++) {
        if (this.shouldStop(testRunId)) {
          emit({ type: 'log', testRunId, data: { message: 'Run stopped by user.' } });
          break;
        }

        const tc = testCases[i];
        const tcNum = `TC-${String(i + 1).padStart(3, '0')}`;
        const t0 = Date.now();

        emit({
          type: 'progress',
          testRunId,
          data: { tcId: tc.id, tcNum, index: i, total: testCases.length, message: `Running ${tcNum}...` },
        });

        try {
          // Get baseline bot row count before this turn
          const rowsBefore = await this.eng(page, 'rows') as { type: string; label: string; text: string }[];
          const baseBotCount = rowsBefore.filter(
            (r) => r.type === 'BrandMessage' && r.label === 'Bot Transcript' && r.text,
          ).length;

          // Play the customer's question audio
          const b64 = ttsAudio.get(tc.id);
          if (!b64) throw new Error(`No audio for ${tcNum}`);

          emit({ type: 'log', testRunId, data: { message: `${tcNum}: playing "${tc.question.slice(0, 60)}"` } });
          await this.eng(page, 'play', { b64, name: tc.question.slice(0, 40) });

          // Wait for bot reply (VAD-based)
          const turn = await this.eng(page, 'waitBotTurn', {
            timeout: 30000,
            silenceMs: 1500,
            since: Date.now(),
          }) as { ok: boolean; reason?: string };

          if (!turn.ok) {
            emit({ type: 'log', testRunId, data: { message: `${tcNum}: bot did not reply (${turn.reason ?? 'timeout'}) — falling back to transcript text` } });
          }

          // Wait for transcript text to appear (up to 5s after audio ends)
          await this.sleep(3000);
          const rowsAfter = await this.eng(page, 'rows') as { type: string; label: string; text: string }[];
          const botReply = this.extractBotReply(rowsAfter, baseBotCount);

          emit({ type: 'log', testRunId, data: { message: `${tcNum}: bot said "${botReply.slice(0, 100)}"` } });

          // Score
          const scored = scoreFn(tc, botReply);
          const durationMs = Date.now() - t0;

          const result: TcResult = {
            tcId: tc.id,
            question: tc.question,
            botReply,
            status: scored.status,
            score: scored.score,
            reason: scored.reason,
            durationMs,
          };
          results.push(result);

          emit({ type: 'tc-result', testRunId, data: { ...result, tcNum } });

          // End this call and start the next (unless last)
          if (i < testCases.length - 1 && !this.shouldStop(testRunId)) {
            await this.eng(page, 'endCall');
            await this.sleep(3000);
            const started = await this.startNextCall(page);
            if (!started) {
              emit({ type: 'log', testRunId, data: { message: 'Could not start next call — waiting for button...' } });
              await this.sleep(5000);
              await this.startNextCall(page);
            }
            // DTMF 2 again for language selection on the new call
            await this.sleep(1500);
            await this.eng(page, 'dtmf', { digit: '2' });
            await this.eng(page, 'waitBotTurn', { timeout: 30000, silenceMs: 1500, since: Date.now() });
          }
        } catch (err) {
          const msg = String((err as Error).message ?? err);
          this.logger.error(`${tcNum} failed: ${msg}`);
          emit({ type: 'log', testRunId, data: { message: `${tcNum} error: ${msg}` } });
          results.push({
            tcId: tc.id,
            question: tc.question,
            botReply: '',
            status: 'Error' as 'Fail',
            score: null,
            reason: `Runner error: ${msg}`,
            durationMs: Date.now() - t0,
          });
          emit({ type: 'tc-result', testRunId, data: { tcId: tc.id, tcNum, status: 'Fail', reason: msg } });
        }

        // Gap between calls
        if (i < testCases.length - 1) await this.sleep(2000);
      }

      // End the last call
      try { await this.eng(page, 'endCall'); } catch { /* ignore */ }

    } catch (err) {
      const msg = String((err as Error).message ?? err);
      this.logger.error(`Runner crashed: ${msg}`);
      emit({ type: 'error', testRunId, data: { message: msg } });
    } finally {
      this.stopFlags.delete(testRunId);
      try { await page?.close(); } catch { /* ignore */ }
      try { await context?.close(); } catch { /* ignore */ }
      try { await browser?.close(); } catch { /* ignore */ }
    }

    return results;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
  }
}
