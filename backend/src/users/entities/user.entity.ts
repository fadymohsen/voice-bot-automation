import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum UserRole {
  // New roles
  QUALITY_CONTROL_ENGINEER = 'quality_control_engineer',
  PROJECT_MANAGER = 'project_manager',
  DEVELOPER = 'developer',
  SYSTEM_ADMIN = 'system_admin',
  // Legacy — kept so existing DB rows remain valid
  ADMIN = 'admin',
  VIEWER = 'viewer',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  name: string;

  @Column({ default: UserRole.QUALITY_CONTROL_ENGINEER })
  role: string;

  @Column({ select: false })
  passwordHash: string;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
