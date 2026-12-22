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

  @Column({
    type: 'jsonb',
    nullable: true,
    transformer: {
      to: (value: unknown) => {
        if (!value) return value;
        // Strip lone surrogates & NUL bytes before Postgres receives the JSON
        const clean = (s: string) =>
          s.replace(/\u0000/g, '').replace(/[\uD800-\uDFFF]/g, '');
        try {
          return JSON.parse(clean(JSON.stringify(value)));
        } catch {
          return value;
        }
      },
      from: (value: unknown) => value,
    },
  })
  files: { name: string; size: number; type: string; path?: string; content?: string }[];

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
