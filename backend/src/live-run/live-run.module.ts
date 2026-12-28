import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TestCase } from '../pipeline/entities/test-case.entity';
import { TestRunsModule } from '../test-runs/test-runs.module';
import { TtsService } from './tts.service';
import { ScoringService } from './scoring.service';
import { PlaywrightRunnerService } from './playwright-runner.service';
import { LiveRunGateway } from './live-run.gateway';
import { LiveRunService } from './live-run.service';
import { LiveRunController } from './live-run.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([TestCase]),
    TestRunsModule,
  ],
  providers: [
    TtsService,
    ScoringService,
    PlaywrightRunnerService,
    LiveRunGateway,
    LiveRunService,
  ],
  controllers: [LiveRunController],
})
export class LiveRunModule {}
