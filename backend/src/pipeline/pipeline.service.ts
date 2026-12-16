import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TestCase, TestCaseScore } from './entities/test-case.entity';
import { KbParserService } from './services/kb-parser.service';
import { TestCaseGeneratorService } from './services/test-case-generator.service';
import { CallSimulatorService } from './services/call-simulator.service';
import { ScorerService } from './services/scorer.service';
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
    private readonly testRunsService: TestRunsService,
    private readonly kbService: KnowledgeBaseService,
    private readonly reportsService: ReportsService,
  ) {}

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
