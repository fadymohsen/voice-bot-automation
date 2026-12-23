import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as XLSX from 'xlsx';
import { TestCase, TestCaseScore } from './entities/test-case.entity';
import { KbParserService } from './services/kb-parser.service';
import { TestCaseGeneratorService, GeneratedTestCase } from './services/test-case-generator.service';
import { CallSimulatorService } from './services/call-simulator.service';
import { ScorerService } from './services/scorer.service';
import { FileReaderService } from './services/file-reader.service';
import { TestRunsService } from '../test-runs/test-runs.service';
import { KnowledgeBaseService } from '../knowledge-base/knowledge-base.service';
import { TestRunStatus } from '../test-runs/entities/test-run.entity';
import { ReportsService } from '../reports/reports.service';

@Injectable()
export class PipelineService {
  private readonly logger = new Logger(PipelineService.name);

  constructor(
    @InjectRepository(TestCase)
    private readonly testCaseRepo: Repository<TestCase>,
    private readonly kbParser: KbParserService,
    private readonly testCaseGenerator: TestCaseGeneratorService,
    private readonly callSimulator: CallSimulatorService,
    private readonly scorer: ScorerService,
    private readonly fileReader: FileReaderService,
    private readonly testRunsService: TestRunsService,
    private readonly kbService: KnowledgeBaseService,
    private readonly reportsService: ReportsService,
  ) {}

  // ── Step 2: Generate test cases from KB files + user guidelines ──────────

  async generateTestCasesForKb(
    kbId: string,
    guidelines?: string,
  ): Promise<{ testRunId: string; testCases: GeneratedTestCase[] }> {
    this.logger.log(`Generating test cases for KB ${kbId}`);

    const kb = await this.kbService.findOne(kbId);

    // Extract text from all uploaded files
    const kbText = await this.fileReader.extractTextFromFiles(kb.files ?? []);
    if (!kbText.trim()) {
      throw new BadRequestException('Could not extract any text from the uploaded files');
    }

    // Parse Q&A pairs from the KB text
    const qaPairs = await this.kbParser.extractQaPairs(kbText);
    this.logger.log(`Extracted ${qaPairs.length} Q&A pairs`);

    // Create a TestRun to hold the generated test cases
    const testRun = await this.testRunsService.create({
      knowledgeBaseId: kbId,
      knowledgeBaseName: kb.name,
    });

    // Generate test cases (with optional user guidelines)
    const generatedCases = await this.testCaseGenerator.generate(qaPairs, guidelines);
    this.logger.log(`Generated ${generatedCases.length} test cases`);

    // Persist to DB
    await this.testCaseRepo.save(
      generatedCases.map((c) =>
        this.testCaseRepo.create({
          testRunId: testRun.id,
          testName: c.testName,
          description: c.description,
          question: c.question,
          expectedAnswer: c.expectedAnswer,
          isEdgeCase: c.isEdgeCase,
          isOutOfScope: c.isOutOfScope,
        }),
      ),
    );

    await this.testRunsService.update(testRun.id, { totalCases: generatedCases.length });
    await this.kbService.markReady(kbId, qaPairs.length, generatedCases.length);

    return { testRunId: testRun.id, testCases: generatedCases };
  }

  // ── Step 2 (alt): Import test cases from uploaded file ───────────────────

  async uploadTestCasesFromFile(
    fileBuffer: Buffer,
    originalName: string,
    kbName?: string,
  ): Promise<{ testRunId: string; testCases: GeneratedTestCase[] }> {
    const ext = originalName.split('.').pop()?.toLowerCase() ?? '';
    let rows: Record<string, string>[] = [];

    if (ext === 'json') {
      const parsed: unknown = JSON.parse(fileBuffer.toString('utf-8'));
      rows = Array.isArray(parsed) ? parsed as Record<string, string>[] : [];
    } else if (ext === 'csv') {
      const wb = XLSX.read(fileBuffer, { type: 'buffer' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: '' });
    } else if (ext === 'xlsx' || ext === 'xls') {
      const wb = XLSX.read(fileBuffer, { type: 'buffer' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: '' });
    } else {
      throw new BadRequestException('Unsupported file type. Upload .xlsx, .csv, or .json');
    }

    if (!rows.length) throw new BadRequestException('File contains no rows');

    // Normalize headers — accept multiple aliases
    const pick = (row: Record<string, string>, ...keys: string[]): string => {
      for (const k of keys) {
        const v = row[k] ?? row[k.toLowerCase()] ?? row[k.toUpperCase()];
        if (v !== undefined && v !== null) return String(v).trim();
      }
      return '';
    };

    const bool = (v: string) => {
      const s = v.toLowerCase();
      return s === 'true' || s === 'yes' || s === '1' || s === 'x';
    };

    const cases: GeneratedTestCase[] = rows
      .map(r => {
        const question = pick(r, 'question', 'Question', 'Steps / Question', 'steps', 'utterance');
        if (!question) return null;
        const typeStr = pick(r, 'type', 'Type').toLowerCase();
        return {
          testName:      pick(r, 'testName', 'Test Name', 'name', 'Title', 'TC-ID') || question.slice(0, 40),
          description:   pick(r, 'description', 'Description') || '',
          question,
          expectedAnswer: pick(r, 'expectedAnswer', 'Expected Answer', 'Expected Result / Answer', 'expected', 'Expected') || '',
          isEdgeCase:    bool(pick(r, 'isEdgeCase', 'Is Edge Case', 'edge')) || typeStr.includes('edge'),
          isOutOfScope:  bool(pick(r, 'isOutOfScope', 'Is Out Of Scope', 'outofscope')) || typeStr.includes('out'),
        } satisfies GeneratedTestCase;
      })
      .filter((c): c is GeneratedTestCase => c !== null);

    if (!cases.length) throw new BadRequestException('No valid test cases found. Make sure the file has a "question" column.');

    const testRun = await this.testRunsService.create({
      knowledgeBaseId: 'uploaded',
      knowledgeBaseName: kbName || originalName.replace(/\.[^.]+$/, ''),
    });

    await this.testCaseRepo.save(
      cases.map(c =>
        this.testCaseRepo.create({
          testRunId: testRun.id,
          testName: c.testName,
          description: c.description,
          question: c.question,
          expectedAnswer: c.expectedAnswer,
          isEdgeCase: c.isEdgeCase,
          isOutOfScope: c.isOutOfScope,
        }),
      ),
    );

    await this.testRunsService.update(testRun.id, { totalCases: cases.length });
    this.logger.log(`Imported ${cases.length} test cases from ${originalName} → run ${testRun.id}`);

    return { testRunId: testRun.id, testCases: cases };
  }

  // ── Export test cases as Excel ────────────────────────────────────────────

  async exportTestCasesToExcel(testRunId: string): Promise<Buffer> {
    const testCases = await this.testCaseRepo.find({
      where: { testRunId },
      order: { createdAt: 'ASC' },
    });

    const rows: (string | number)[][] = [
      ['TC-ID', 'Test Name', 'Description', 'Steps / Question', 'Expected Result / Answer / Comments'],
      ...testCases.map((tc, i) => {
        const tcId = `TC-${String(i + 1).padStart(3, '0')}`;
        const type = tc.isOutOfScope ? 'Out of Scope' : tc.isEdgeCase ? 'Edge Case' : 'In Scope';
        return [
          tcId,
          tc.testName ?? '',
          tc.description ?? '',
          tc.question,
          `${tc.expectedAnswer}\n\n[${type}]`,
        ];
      }),
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(rows);

    // Column widths
    ws['!cols'] = [
      { wch: 8 },
      { wch: 35 },
      { wch: 45 },
      { wch: 50 },
      { wch: 70 },
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'Test Cases');
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  // ── Export test cases for the Voice Bot Tester Chrome extension ──────────

  async exportForExtension(testRunId: string, lang: string): Promise<Buffer> {
    const testCases = await this.testCaseRepo.find({
      where: { testRunId },
      order: { createdAt: 'ASC' },
    });

    // Format matches scoring.js header aliases expected by the extension:
    // TC ID, Language, DTMF, Step, Step Type, Customer utterance, Audio, Expected answer
    const rows: (string | number)[][] = [
      ['TC ID', 'Language', 'DTMF', 'Step', 'Step Type', 'Customer utterance', 'Audio', 'Expected answer'],
      ...testCases.map((tc, i) => {
        const tcId = `TC-${String(i + 1).padStart(3, '0')}`;
        return [
          tcId,
          lang || 'ar',
          'none',
          1,
          'Knowledge base',
          tc.question,
          tcId,
          tc.expectedAnswer,
        ];
      }),
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [
      { wch: 8 }, { wch: 12 }, { wch: 6 }, { wch: 6 },
      { wch: 16 }, { wch: 55 }, { wch: 12 }, { wch: 70 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Test Cases');
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  // ── Entry point ───────────────────────────────────────────────────────────

  async startPipeline(testRunId: string, kbText: string): Promise<void> {
    this.logger.log(`Starting pipeline for run ${testRunId}`);

    // Mark run as running
    await this.testRunsService.update(testRunId, { status: TestRunStatus.RUNNING });

    try {
      // Step 1 — Parse KB
      this.logger.log('[1/4] Parsing KB...');
      const qaPairs = await this.kbParser.extractQaPairs(kbText);
      this.logger.log(`Extracted ${qaPairs.length} Q&A pairs`);

      // Step 2 — Generate test cases
      this.logger.log('[2/4] Generating test cases...');
      const generatedCases = await this.testCaseGenerator.generate(qaPairs);
      this.logger.log(`Generated ${generatedCases.length} test cases`);

      // Persist test cases
      const testCases = await this.testCaseRepo.save(
        generatedCases.map((c) =>
          this.testCaseRepo.create({
            testRunId,
            question: c.question,
            expectedAnswer: c.expectedAnswer,
            isEdgeCase: c.isEdgeCase,
            isOutOfScope: c.isOutOfScope,
          }),
        ),
      );

      await this.testRunsService.update(testRunId, { totalCases: testCases.length });

      // Step 3 — Simulate calls
      this.logger.log('[3/4] Simulating calls...');
      const run = await this.testRunsService.findOne(testRunId);

      // Run calls in batches of 5 (parallel)
      const BATCH = 5;
      for (let i = 0; i < testCases.length; i += BATCH) {
        const batch = testCases.slice(i, i + BATCH);
        await Promise.all(
          batch.map(async (tc) => {
            try {
              const result = await this.callSimulator.simulateCall(
                run.botPhoneNumber ?? '+15005550006', // Twilio test number fallback
                tc.question,
                testRunId,
                tc.id,
              );
              tc.callSid = result.callSid;
              tc.actualTranscript = result.transcript;
              tc.callDurationSeconds = result.durationSeconds;
              await this.testCaseRepo.save(tc);
            } catch (err) {
              this.logger.error(`Call failed for test case ${tc.id}`, err);
              tc.actualTranscript = '';
              await this.testCaseRepo.save(tc);
            }
          }),
        );
      }

      // Step 4 — Score all transcripts
      this.logger.log('[4/4] Scoring transcripts...');
      let passed = 0;
      let failed = 0;
      let totalDuration = 0;

      for (const tc of testCases) {
        const fresh = await this.testCaseRepo.findOneBy({ id: tc.id });
        const result = await this.scorer.score(
          fresh!.question,
          fresh!.expectedAnswer,
          fresh!.actualTranscript ?? '',
          fresh!.isOutOfScope,
        );

        fresh!.score = result.score;
        fresh!.scoreReason = result.reason;
        await this.testCaseRepo.save(fresh!);

        if (result.score === TestCaseScore.CORRECT) passed++;
        else failed++;

        totalDuration += fresh!.callDurationSeconds ?? 0;

        // Halt on critical failure (wrong answer on a non-edge-case in-scope question)
        if (
          result.score === TestCaseScore.WRONG &&
          !fresh!.isEdgeCase &&
          !fresh!.isOutOfScope
        ) {
          this.logger.warn(`Critical failure on test case ${tc.id} — halting run`);
          await this.testRunsService.update(testRunId, {
            status: TestRunStatus.FAILED,
            passedCases: passed,
            failedCases: failed,
            totalCases: testCases.length,
            avgCallDurationSeconds: totalDuration / testCases.length,
          });
          await this.reportsService.generateForRun(testRunId);
          return;
        }
      }

      const finalStatus = failed === 0 ? TestRunStatus.PASSED : TestRunStatus.FAILED;

      await this.testRunsService.update(testRunId, {
        status: finalStatus,
        passedCases: passed,
        failedCases: failed,
        totalCases: testCases.length,
        avgCallDurationSeconds: testCases.length > 0 ? totalDuration / testCases.length : 0,
      });

      await this.reportsService.generateForRun(testRunId);

      this.logger.log(
        `Pipeline complete for ${testRunId}: ${passed} passed, ${failed} failed (${finalStatus})`,
      );
    } catch (err) {
      this.logger.error(`Pipeline crashed for run ${testRunId}`, err);
      await this.testRunsService.update(testRunId, { status: TestRunStatus.FAILED });
    }
  }

  // ── Claude simulation (no Kore needed) ───────────────────────────────────

  /** Run all test cases through Claude acting as the bot, then score and finalise. */
  async runClaudeSimulation(testRunId: string): Promise<void> {
    this.logger.log(`[Claude simulation] Starting for run ${testRunId}`);
    await this.testRunsService.update(testRunId, { status: TestRunStatus.RUNNING });

    try {
      const testCases = await this.testCaseRepo.find({
        where: { testRunId },
        order: { createdAt: 'ASC' },
      });

      if (!testCases.length) {
        this.logger.warn(`No test cases found for run ${testRunId}`);
        await this.testRunsService.update(testRunId, { status: TestRunStatus.FAILED });
        return;
      }

      // Build KB context from all in-scope expected answers
      const kbContext = testCases
        .filter(tc => !tc.isOutOfScope)
        .map(tc => `Q: ${tc.question}\nA: ${tc.expectedAnswer}`)
        .join('\n\n');

      this.logger.log(`Built KB context from ${testCases.length} test cases`);

      let passed = 0;
      let failed = 0;
      let totalDuration = 0;
      const BATCH = 5;

      for (let i = 0; i < testCases.length; i += BATCH) {
        const batch = testCases.slice(i, i + BATCH);
        await Promise.all(batch.map(async (tc) => {
          const t0 = Date.now();
          try {
            const transcript = await this.callSimulator.simulateWithClaude(
              tc.question,
              kbContext,
              tc.isOutOfScope,
            );
            const durationSeconds = Math.round((Date.now() - t0) / 1000);
            tc.actualTranscript = transcript;
            tc.callDurationSeconds = durationSeconds;
            tc.callSid = `CLAUDE_${Date.now()}`;

            const result = await this.scorer.score(
              tc.question,
              tc.expectedAnswer,
              transcript,
              tc.isOutOfScope,
            );
            tc.score = result.score;
            tc.scoreReason = result.reason;
            await this.testCaseRepo.save(tc);

            if (result.score === TestCaseScore.CORRECT) passed++;
            else failed++;
            totalDuration += durationSeconds;
          } catch (err) {
            this.logger.error(`Simulation failed for test case ${tc.id}`, err);
            failed++;
          }
        }));
        this.logger.log(`[Claude simulation] Batch ${Math.ceil((i + BATCH) / BATCH)} done — ${Math.min(i + BATCH, testCases.length)}/${testCases.length} cases`);
      }

      const finalStatus = failed === 0 ? TestRunStatus.PASSED : TestRunStatus.FAILED;
      await this.testRunsService.update(testRunId, {
        status: finalStatus,
        passedCases: passed,
        failedCases: failed,
        totalCases: testCases.length,
        avgCallDurationSeconds: testCases.length > 0 ? totalDuration / testCases.length : 0,
      });

      await this.reportsService.generateForRun(testRunId);
      this.logger.log(`[Claude simulation] Complete — ${passed} passed, ${failed} failed`);
    } catch (err) {
      this.logger.error(`[Claude simulation] Crashed for run ${testRunId}`, err);
      await this.testRunsService.update(testRunId, { status: TestRunStatus.FAILED });
    }
  }

  // ── Scored report export ─────────────────────────────────────────────────

  async exportScoredReport(testRunId: string): Promise<Buffer> {
    const testCases = await this.testCaseRepo.find({
      where: { testRunId },
      order: { createdAt: 'ASC' },
    });

    const rows: (string | number)[][] = [
      ['TC-ID', 'Test Name', 'Type', 'Steps / Question', 'Expected Answer', 'Actual Bot Response', 'Score', 'Score Reason', 'Kore Session ID'],
      ...testCases.map((tc, i) => {
        const tcId = `TC-${String(i + 1).padStart(3, '0')}`;
        const type = tc.isOutOfScope ? 'Out of Scope' : tc.isEdgeCase ? 'Edge Case' : 'In Scope';
        return [
          tcId,
          tc.testName ?? '',
          type,
          tc.question,
          tc.expectedAnswer,
          tc.actualTranscript ?? '',
          tc.score ?? 'pending',
          tc.scoreReason ?? '',
          tc.koreSessionId ?? '',
        ];
      }),
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [
      { wch: 8 }, { wch: 32 }, { wch: 12 }, { wch: 45 },
      { wch: 45 }, { wch: 55 }, { wch: 10 }, { wch: 50 }, { wch: 30 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Scored Results');
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  // ── Kore XO integration ──────────────────────────────────────────────────

  /** Convert a test run's cases to a voice_scenarios.json for run_voice.mjs */
  async getKoreScenarios(testRunId: string, voice = 'ar-AE-FatimaNeural'): Promise<object> {
    const testCases = await this.testCaseRepo.find({
      where: { testRunId },
      order: { createdAt: 'ASC' },
    });

    if (!testCases.length) {
      throw new BadRequestException(`No test cases found for run ${testRunId}`);
    }

    return {
      voices: { DEFAULT: voice },
      scenarios: testCases.map((tc, i) => ({
        id: `TC-${String(i + 1).padStart(3, '0')}`,
        testCaseId: tc.id,
        title: tc.testName ?? tc.question.slice(0, 60),
        voice: 'DEFAULT',
        turns: [{ say: tc.question }],
        expect: { hears: [] },
      })),
    };
  }

  /** Accept call results from the local kore runner, score each, then finalize the run */
  async submitKoreResults(
    testRunId: string,
    results: {
      testCaseId: string;
      connected: boolean;
      botMessages: string[];
      koreSessionId?: string;
      durationSeconds: number;
    }[],
  ): Promise<{ scored: number; passed: number; failed: number }> {
    let passed = 0;
    let failed = 0;
    let totalDuration = 0;

    for (const r of results) {
      const tc = await this.testCaseRepo.findOneBy({ id: r.testCaseId });
      if (!tc) continue;

      const transcript = r.connected
        ? r.botMessages.join(' ')
        : '[call did not connect]';

      tc.actualTranscript = transcript;
      tc.callDurationSeconds = r.durationSeconds;
      if (r.koreSessionId) tc.koreSessionId = r.koreSessionId;

      const result = await this.scorer.score(
        tc.question,
        tc.expectedAnswer,
        transcript,
        tc.isOutOfScope,
      );
      tc.score = result.score;
      tc.scoreReason = result.reason;

      await this.testCaseRepo.save(tc);

      if (result.score === TestCaseScore.CORRECT) passed++;
      else failed++;
      totalDuration += r.durationSeconds;
    }

    const totalCases = results.length;
    const finalStatus = failed === 0 ? TestRunStatus.PASSED : TestRunStatus.FAILED;

    await this.testRunsService.update(testRunId, {
      status: finalStatus,
      passedCases: passed,
      failedCases: failed,
      totalCases,
      avgCallDurationSeconds: totalCases > 0 ? totalDuration / totalCases : 0,
    });

    await this.reportsService.generateForRun(testRunId);

    return { scored: totalCases, passed, failed };
  }

  async getRunStatus(testRunId: string) {
    const run = await this.testRunsService.findOne(testRunId);
    return {
      status: run.status,
      totalCases: run.totalCases,
      passedCases: run.passedCases,
      failedCases: run.failedCases,
      passRate: run.passRate,
      avgCallDurationSeconds: run.avgCallDurationSeconds,
    };
  }

  getTestCasesForRun(testRunId: string): Promise<TestCase[]> {
    return this.testCaseRepo.find({
      where: { testRunId },
      order: { createdAt: 'ASC' },
    });
  }

  buildTwiml(question: string): string {
    return this.callSimulator.buildTwiml(question);
  }
}
