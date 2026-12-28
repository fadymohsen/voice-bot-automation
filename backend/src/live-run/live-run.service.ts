import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TestCase, TestCaseScore } from '../pipeline/entities/test-case.entity';
import { TestRunsService } from '../test-runs/test-runs.service';
import { TestRunStatus } from '../test-runs/entities/test-run.entity';
import { TtsService } from './tts.service';
import { ScoringService } from './scoring.service';
import { PlaywrightRunnerService, RunEvent } from './playwright-runner.service';
import { LiveRunGateway } from './live-run.gateway';

// Active run guard: only one Playwright run at a time (single Sprinklr session)
let activeRunId: string | null = null;

@Injectable()
export class LiveRunService {
  private readonly logger = new Logger(LiveRunService.name);

  constructor(
    @InjectRepository(TestCase)
    private readonly testCaseRepo: Repository<TestCase>,
    private readonly testRunsService: TestRunsService,
    private readonly tts: TtsService,
    private readonly scoring: ScoringService,
    private readonly runner: PlaywrightRunnerService,
    private readonly gateway: LiveRunGateway,
  ) {}

  isRunning(): boolean {
    return activeRunId !== null;
  }

  stopRun(testRunId: string) {
    this.runner.requestStop(testRunId);
  }

  async startRun(testRunId: string, lang: 'ar' | 'en' = 'ar'): Promise<void> {
    if (activeRunId) {
      throw new Error(`Another live run (${activeRunId}) is already in progress. Wait for it to finish or stop it first.`);
    }

    const testCases = await this.testCaseRepo.find({
      where: { testRunId },
      order: { createdAt: 'ASC' },
    });

    if (!testCases.length) {
      throw new NotFoundException(`No test cases found for run ${testRunId}`);
    }

    // Fire and forget — do not await
    this.executeRun(testRunId, testCases, lang).catch((err) => {
      this.logger.error(`Live run ${testRunId} crashed`, err);
      this.gateway.emitError(testRunId, String(err?.message ?? err));
      activeRunId = null;
    });
  }

  private async executeRun(
    testRunId: string,
    testCases: TestCase[],
    lang: 'ar' | 'en',
  ): Promise<void> {
    activeRunId = testRunId;

    try {
      await this.testRunsService.update(testRunId, { status: TestRunStatus.RUNNING });

      // ── 1. Pre-generate TTS audio for every test case ──────────────────
      this.gateway.emitLog(testRunId, `Generating audio for ${testCases.length} test cases...`);
      const ttsAudio = new Map<string, string>();

      for (let i = 0; i < testCases.length; i++) {
        const tc = testCases[i];
        try {
          this.gateway.emitLog(testRunId, `TTS ${i + 1}/${testCases.length}: "${tc.question.slice(0, 50)}"`);
          const b64 = await this.tts.synthesize(tc.question, lang);
          ttsAudio.set(tc.id, b64);
        } catch (err) {
          this.gateway.emitLog(testRunId, `TTS failed for TC ${i + 1}: ${String(err)}`);
          this.logger.error(`TTS failed for ${tc.id}`, err);
        }
      }

      this.gateway.emitLog(testRunId, `Audio ready for ${ttsAudio.size}/${testCases.length} test cases. Launching browser...`);

      // ── 2. Run test cases via Playwright ───────────────────────────────
      const results = await this.runner.runTestCases(
        testRunId,
        testCases.map((tc) => ({
          id: tc.id,
          question: tc.question,
          expectedAnswer: tc.expectedAnswer,
          isOutOfScope: tc.isOutOfScope,
          lang,
        })),
        ttsAudio,
        (tc, botReply) => this.scoring.judgeStep(tc.expectedAnswer, botReply, tc.isOutOfScope),
        (event: RunEvent) => this.handleRunEvent(event),
      );

      // ── 3. Persist results to DB ────────────────────────────────────────
      let passed = 0;
      let failed = 0;

      for (const r of results) {
        const tc = testCases.find((x) => x.id === r.tcId);
        if (!tc) continue;

        tc.actualTranscript = r.botReply;
        tc.callDurationSeconds = Math.round(r.durationMs / 1000);
        tc.score = this.mapStatus(r.status);
        tc.scoreReason = r.reason;
        await this.testCaseRepo.save(tc);

        if (tc.score === TestCaseScore.CORRECT) passed++;
        else failed++;
      }

      const finalStatus = failed === 0 ? TestRunStatus.PASSED : TestRunStatus.FAILED;
      await this.testRunsService.update(testRunId, {
        status: finalStatus,
        passedCases: passed,
        failedCases: failed,
        totalCases: results.length,
      });

      // ── 4. Emit completion ──────────────────────────────────────────────
      this.gateway.emitComplete(testRunId, {
        total: results.length,
        passed,
        failed,
        passRate: results.length > 0 ? Math.round((passed / results.length) * 100) : 0,
        status: finalStatus,
      });

      this.logger.log(`Live run ${testRunId} complete: ${passed} passed, ${failed} failed`);
    } finally {
      activeRunId = null;
    }
  }

  private handleRunEvent(event: RunEvent) {
    const { testRunId, type, data } = event;
    switch (type) {
      case 'progress': this.gateway.emitProgress(testRunId, data); break;
      case 'tc-result': this.gateway.emitTcResult(testRunId, data); break;
      case 'log': this.gateway.emitLog(testRunId, String(data.message ?? '')); break;
      case 'error': this.gateway.emitError(testRunId, String(data.message ?? '')); break;
      case 'complete': this.gateway.emitComplete(testRunId, data); break;
    }
  }

  private mapStatus(status: string): TestCaseScore {
    if (status === 'Pass') return TestCaseScore.CORRECT;
    if (status === 'Review') return TestCaseScore.PARTIAL;
    return TestCaseScore.WRONG;
  }
}
