import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Report } from './entities/report.entity';
import { TestRunsService } from '../test-runs/test-runs.service';

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Report)
    private readonly repo: Repository<Report>,
    private readonly testRunsService: TestRunsService,
  ) {}

  async generateForRun(testRunId: string): Promise<Report> {
    const run = await this.testRunsService.findOne(testRunId);

    const existing = await this.repo.findOneBy({ testRunId });
    if (existing) return existing;

    const report = this.repo.create({
      testRunId,
      totalCases: run.totalCases,
      passedCases: run.passedCases,
      failedCases: run.failedCases,
      passRate: run.passRate ?? 0,
      retestQueued: run.failedCases > 0,
    });

    return this.repo.save(report);
  }

  findAll(): Promise<Report[]> {
    return this.repo.find({ order: { generatedAt: 'DESC' } });
  }

  async findOne(id: string): Promise<Report> {
    const report = await this.repo.findOneBy({ id });
    if (!report) throw new NotFoundException(`Report ${id} not found`);
    return report;
  }

  async findByTestRun(testRunId: string): Promise<Report> {
    const report = await this.repo.findOneBy({ testRunId });
    if (!report) throw new NotFoundException(`No report for test run ${testRunId}`);
    return report;
  }
}
