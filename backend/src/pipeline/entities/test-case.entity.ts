import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { TestRun } from '../../test-runs/entities/test-run.entity';

export enum TestCaseScore {
  CORRECT = 'correct',
  PARTIAL = 'partial',
  WRONG = 'wrong',
  PENDING = 'pending',
}

@Entity('test_cases')
export class TestCase {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  testRunId: string;

  @ManyToOne(() => TestRun)
  @JoinColumn({ name: 'testRunId' })
  testRun: TestRun;

  @Column({ nullable: true })
  testName: string;

  @Column({ nullable: true, type: 'text' })
  description: string;

  @Column()
  question: string;

  @Column({ type: 'text' })
  expectedAnswer: string;

  @Column({ nullable: true, type: 'text' })
  actualTranscript: string;

  @Column({ type: 'enum', enum: TestCaseScore, default: TestCaseScore.PENDING })
  score: TestCaseScore;

  @Column({ nullable: true, type: 'text' })
  scoreReason: string;

  @Column({ nullable: true })
  callSid: string;

  @Column({ nullable: true })
  callDurationSeconds: number;

  @Column({ nullable: true })
  audioUrl: string;

  @Column({ nullable: true })
  koreSessionId: string;

  @Column({ default: false })
  isEdgeCase: boolean;

  @Column({ default: false })
  isOutOfScope: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
