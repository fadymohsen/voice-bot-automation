import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum TestRunStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  PASSED = 'passed',
  FAILED = 'failed',
}

@Entity('test_runs')
export class TestRun {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  knowledgeBaseId: string;

  @Column()
  knowledgeBaseName: string;

  @Column({ type: 'enum', enum: TestRunStatus, default: TestRunStatus.PENDING })
  status: TestRunStatus;

  @Column({ type: 'int', default: 0 })
  totalCases: number;

  @Column({ type: 'int', default: 0 })
  passedCases: number;

  @Column({ type: 'int', default: 0 })
  failedCases: number;

  @Column({ type: 'float', nullable: true })
  passRate: number;

  @Column({ type: 'float', nullable: true })
  avgCallDurationSeconds: number;

  @Column({ nullable: true })
  botPhoneNumber: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
