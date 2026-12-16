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
} from '@nestjs/common';
import { Response } from 'express';
import { PipelineService } from './pipeline.service';
import { StartPipelineDto } from './dto/start-pipeline.dto';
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
   * Returns all test cases for a given run (for the report view).
   */
  @Get('test-cases/:testRunId')
  getTestCases(@Param('testRunId', ParseUUIDPipe) testRunId: string) {
    return this.service.getTestCasesForRun(testRunId);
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
