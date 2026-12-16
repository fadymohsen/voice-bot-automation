import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TestRun, TestRunStatus } from './entities/test-run.entity';
import { CreateTestRunDto } from './dto/create-test-run.dto';
import { UpdateTestRunDto } from './dto/update-test-run.dto';

@Injectable()
export class TestRunsService {
  constructor(
    @InjectRepository(TestRun)
    private readonly repo: Repository<TestRun>,
  ) {}

  async create(dto: CreateTestRunDto): Promise<TestRun> {
    const run = this.repo.create({
      ...dto,
      status: TestRunStatus.PENDING,
    });
    return this.repo.save(run);
  }

  findAll(): Promise<TestRun[]> {
    return this.repo.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<TestRun> {
    const run = await this.repo.findOneBy({ id });
    if (!run) throw new NotFoundException(`Test run ${id} not found`);
    return run;
  }

  async update(id: string, dto: UpdateTestRunDto): Promise<TestRun> {
    const run = await this.findOne(id);
    const updated = this.repo.merge(run, {
      ...dto,
      passRate:
        dto.totalCases && dto.passedCases
          ? (dto.passedCases / dto.totalCases) * 100
          : run.passRate,
    });
    return this.repo.save(updated);
  }

  async remove(id: string): Promise<void> {
    const run = await this.findOne(id);
    await this.repo.remove(run);
  }

  async getStats() {
    const total = await this.repo.count();
    const passed = await this.repo.count({ where: { status: TestRunStatus.PASSED } });
    const failed = await this.repo.count({ where: { status: TestRunStatus.FAILED } });
    const running = await this.repo.count({ where: { status: TestRunStatus.RUNNING } });

    const avgPassRate = await this.repo
      .createQueryBuilder('run')
      .select('AVG(run.passRate)', 'avg')
      .getRawOne();

    return {
      totalRuns: total,
      passed,
      failed,
      running,
      avgPassRate: parseFloat(avgPassRate?.avg ?? '0').toFixed(1),
    };
  }
}
