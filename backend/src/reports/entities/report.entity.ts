import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { TestRun } from '../../test-runs/entities/test-run.entity';

@Entity('reports')
export class Report {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToOne(() => TestRun)
  @JoinColumn()
  testRun: TestRun;

  @Column()
  testRunId: string;

  @Column({ type: 'int' })
  totalCases: number;

  @Column({ type: 'int' })
  passedCases: number;

  @Column({ type: 'int' })
  failedCases: number;

  @Column({ type: 'float' })
  passRate: number;

  @Column({ type: 'jsonb', nullable: true })
  failedCaseDetails: {
    caseId: string;
    question: string;
    expectedAnswer: string;
    actualAnswer: string;
    score: 'partial' | 'wrong';
  }[];

  @Column({ type: 'boolean', default: false })
  retestQueued: boolean;

  @CreateDateColumn()
  generatedAt: Date;
}
