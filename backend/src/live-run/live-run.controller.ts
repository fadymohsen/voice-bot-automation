import {
  Controller,
  Post,
  Param,
  Body,
  HttpCode,
  BadRequestException,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Public } from '../auth/public.decorator';
import { LiveRunService } from './live-run.service';

@Controller('live-run')
export class LiveRunController {
  constructor(private readonly service: LiveRunService) {}

  /**
   * Start a live Playwright run for an existing test run.
   * Returns 202 immediately — progress streams via WebSocket.
   */
  @Public()
  @Post('start/:testRunId')
  @HttpCode(202)
  async start(
    @Param('testRunId', ParseUUIDPipe) testRunId: string,
    @Body() body: { lang?: 'ar' | 'en' },
  ) {
    if (this.service.isRunning()) {
      throw new BadRequestException('A live run is already in progress. Stop it first or wait for it to finish.');
    }
    await this.service.startRun(testRunId, body?.lang ?? 'ar');
    return { message: 'Live run started', testRunId };
  }

  /**
   * Request a graceful stop after the current test case finishes.
   */
  @Public()
  @Post('stop/:testRunId')
  @HttpCode(200)
  stop(@Param('testRunId', ParseUUIDPipe) testRunId: string) {
    this.service.stopRun(testRunId);
    return { message: 'Stop requested — will stop after current test case' };
  }

  /**
   * Check if a run is currently active.
   */
  @Public()
  @Post('status')
  @HttpCode(200)
  status() {
    return { running: this.service.isRunning() };
  }
}
