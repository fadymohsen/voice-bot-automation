import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  Res,
  ParseUUIDPipe,
  HttpCode,
  BadRequestException,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { PipelineService } from './pipeline.service';
import { StartPipelineDto } from './dto/start-pipeline.dto';
import { GenerateTestCasesDto } from './dto/generate-test-cases.dto';
import { Public } from '../auth/public.decorator';

@Controller('pipeline')
export class PipelineController {
  constructor(private readonly service: PipelineService) {}

  /**
   * Kick off the full pipeline asynchronously.
   * Returns 202 immediately — poll GET /api/test-runs/:id for status.
   */
  @Post('start')
  @HttpCode(202)
  async start(@Body() dto: StartPipelineDto) {
    // Fire and forget — do not await
    this.service
      .startPipeline(dto.testRunId, dto.kbText)
      .catch((err) => console.error('Pipeline error', err));

    return {
      message: 'Pipeline started',
      testRunId: dto.testRunId,
      pollUrl: `/api/test-runs/${dto.testRunId}`,
    };
  }

  /**
   * Generate test cases from an uploaded KB + user guidelines.
   * Creates a TestRun (status PENDING) and persists the generated cases.
   * Public — called from the Step 2 page (no auth token yet).
   */
  @Public()
  @Post('generate-test-cases')
  async generateTestCases(@Body() dto: GenerateTestCasesDto) {
    return this.service.generateTestCasesForKb(dto.kbId, dto.guidelines);
  }

  /**
   * Import test cases from an uploaded XLSX / CSV / JSON file.
   * Public — called from the Step 2 "Upload Test Cases" tab.
   */
  @Public()
  @Post('upload-test-cases')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }))
  async uploadTestCases(
    @UploadedFile() file: Express.Multer.File,
    @Body('kbName') kbName?: string,
  ) {
    if (!file) throw new BadRequestException('No file provided');
    return this.service.uploadTestCasesFromFile(file.buffer, file.originalname, kbName);
  }

  /**
   * Run all test cases through Claude acting as the bot — no Kore needed.
   * Returns 202 immediately; poll GET /api/pipeline/run-status/:id for completion.
   */
  @Public()
  @Post('simulate-claude/:testRunId')
  @HttpCode(202)
  simulateClaude(@Param('testRunId', ParseUUIDPipe) testRunId: string) {
    this.service
      .runClaudeSimulation(testRunId)
      .catch(err => console.error('Claude simulation error', err));
    return { message: 'Claude simulation started', testRunId };
  }

  /**
   * Download scored results (transcript + score + reason) as Excel.
   */
  @Public()
  @Get('test-cases/:testRunId/scored-export')
  async exportScoredReport(
    @Param('testRunId', ParseUUIDPipe) testRunId: string,
    @Res() res: Response,
  ) {
    const buffer = await this.service.exportScoredReport(testRunId);
    (res as unknown as import('express').Response)
      .set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .set('Content-Disposition', `attachment; filename="scored-report-${testRunId.slice(0, 8)}.xlsx"`)
      .send(buffer);
  }

  /**
   * Returns the status of a run (for polling from Step 3).
   */
  @Public()
  @Get('run-status/:testRunId')
  runStatus(@Param('testRunId', ParseUUIDPipe) testRunId: string) {
    return this.service.getRunStatus(testRunId);
  }

  /**
   * Returns all test cases for a given run (for the report view).
   */
  @Public()
  @Get('test-cases/:testRunId')
  getTestCases(@Param('testRunId', ParseUUIDPipe) testRunId: string) {
    return this.service.getTestCasesForRun(testRunId);
  }

  /**
   * Download test cases for a run as an Excel file.
   * Public — accessible from the Step 2 download button.
   */
  @Public()
  @Get('test-cases/:testRunId/export')
  async exportTestCases(
    @Param('testRunId', ParseUUIDPipe) testRunId: string,
    @Res() res: Response,
  ) {
    const buffer = await this.service.exportTestCasesToExcel(testRunId);
    res.set(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.set(
      'Content-Disposition',
      `attachment; filename="test-cases-${testRunId.slice(0, 8)}.xlsx"`,
    );
    res.send(buffer);
  }

  /**
   * Download test cases formatted for the Voice Bot Tester Chrome extension (FAQ mode).
   * Sheet name "Test Cases" with the exact column headers the extension expects.
   */
  @Public()
  @Get('test-cases/:testRunId/extension-export')
  async exportForExtension(
    @Param('testRunId', ParseUUIDPipe) testRunId: string,
    @Query('lang') lang: string,
    @Res() res: Response,
  ) {
    const buffer = await this.service.exportForExtension(testRunId, lang ?? 'ar');
    (res as unknown as import('express').Response)
      .set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .set('Content-Disposition', `attachment; filename="vbt-test-cases-${testRunId.slice(0, 8)}.xlsx"`)
      .send(buffer);
  }

  /**
   * Returns a voice_scenarios.json for the kore-xo-testing runner.
   * ?voice= overrides the default TTS voice (default: ar-AE-FatimaNeural).
   */
  @Public()
  @Get('kore-scenarios/:testRunId')
  async koreScenarios(
    @Param('testRunId', ParseUUIDPipe) testRunId: string,
    @Query('voice') voice: string,
    @Res() res: Response,
  ) {
    const scenarios = await this.service.getKoreScenarios(testRunId, voice);
    (res as unknown as import('express').Response)
      .set('Content-Type', 'application/json')
      .set('Content-Disposition', `attachment; filename="kore-scenarios-${testRunId.slice(0, 8)}.json"`)
      .send(JSON.stringify(scenarios, null, 2));
  }

  /**
   * Receives call results from the local kore runner, scores them, and finalises the run.
   * Body: { results: [{ testCaseId, connected, botMessages, koreSessionId?, durationSeconds }] }
   */
  @Public()
  @Post('kore-results/:testRunId')
  async koreResults(
    @Param('testRunId', ParseUUIDPipe) testRunId: string,
    @Body() body: { results: { testCaseId: string; connected: boolean; botMessages: string[]; koreSessionId?: string; durationSeconds: number }[] },
  ) {
    if (!Array.isArray(body?.results) || body.results.length === 0) {
      throw new BadRequestException('results array is required');
    }
    return this.service.submitKoreResults(testRunId, body.results);
  }

  /**
   * Twilio webhook — returns TwiML to speak the question and record the response.
   */
  @Public()
  @Post('twiml')
  twiml(@Query('question') question: string, @Res() res: Response) {
    res.set('Content-Type', 'text/xml');
    res.send(this.service.buildTwiml(question ?? ''));
  }

  /**
   * Twilio status callback — receives call completion status.
   */
  @Public()
  @Post('call-status')
  @HttpCode(204)
  callStatus(@Body() body: Record<string, string>) {
    // Twilio posts call status here; transcript arrives via RecordingStatusCallback
    console.log('Call status callback:', body);
  }
}
