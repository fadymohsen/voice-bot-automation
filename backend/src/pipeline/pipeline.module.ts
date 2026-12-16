import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TestCase } from './entities/test-case.entity';
import { PipelineController } from './pipeline.controller';
import { PipelineService } from './pipeline.service';
import { KbParserService } from './services/kb-parser.service';
import { TestCaseGeneratorService } from './services/test-case-generator.service';
import { CallSimulatorService } from './services/call-simulator.service';
import { ScorerService } from './services/scorer.service';
import { FileReaderService } from './services/file-reader.service';
import { TestRunsModule } from '../test-runs/test-runs.module';
import { KnowledgeBaseModule } from '../knowledge-base/knowledge-base.module';
import { ReportsModule } from '../reports/reports.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([TestCase]),
    TestRunsModule,
    KnowledgeBaseModule,
    ReportsModule,
  ],
  controllers: [PipelineController],
  providers: [
    PipelineService,
    KbParserService,
    TestCaseGeneratorService,
    CallSimulatorService,
    ScorerService,
    FileReaderService,
  ],
  exports: [PipelineService],
})
export class PipelineModule {}
