import { Controller, Get, Post, Param, ParseUUIDPipe } from '@nestjs/common';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Post('generate/:testRunId')
  generate(@Param('testRunId', ParseUUIDPipe) testRunId: string) {
    return this.service.generateForRun(testRunId);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(id);
  }

  @Get('by-run/:testRunId')
  findByTestRun(@Param('testRunId', ParseUUIDPipe) testRunId: string) {
    return this.service.findByTestRun(testRunId);
  }
}
