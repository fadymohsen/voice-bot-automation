import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum KBStatus {
  PROCESSING = 'processing',
  READY = 'ready',
  FAILED = 'failed',
}

@Entity('knowledge_bases')
export class KnowledgeBase {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'enum', enum: KBStatus, default: KBStatus.PROCESSING })
  status: KBStatus;

  @Column({ type: 'int', default: 0 })
  fileCount: number;

  @Column({ type: 'int', default: 0 })
  extractedQaPairs: number;

  @Column({ type: 'int', default: 0 })
  generatedTestCases: number;

  @Column({ type: 'jsonb', nullable: true })
  files: { name: string; size: number; type: string; path?: string }[];

  @Column({ nullable: true })
  uploadDir: string;

  @Column({ nullable: true })
  uploadedById: string;

  @Column({ nullable: true })
  uploadedByName: string;

  @Column({ nullable: true })
  uploadedByRole: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
