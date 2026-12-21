import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

export type UserRequestStatus = 'pending' | 'approved' | 'rejected';

@Entity('user_requests')
export class UserRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  firstName: string;

  @Column()
  lastName: string;

  @Column()
  email: string;

  @Column()
  role: string;

  @Column({ nullable: true, type: 'text' })
  notes: string;

  @Column({ default: 'pending' })
  status: UserRequestStatus;

  @CreateDateColumn()
  createdAt: Date;
}
