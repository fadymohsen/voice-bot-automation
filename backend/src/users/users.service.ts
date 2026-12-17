import {
  Injectable,
  ConflictException,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService implements OnModuleInit {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
  ) {}

  /** Seed the initial admin user from env vars on startup */
  async onModuleInit() {
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) return;

    const exists = await this.repo.findOneBy({ email });
    if (exists) {
      // Ensure the seed admin always has system_admin role
      if (exists.role !== UserRole.SYSTEM_ADMIN) {
        await this.repo.save({ ...exists, role: UserRole.SYSTEM_ADMIN });
        console.log(`[UsersService] Admin role updated to system_admin: ${email}`);
      }
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = this.repo.create({
      email,
      name: process.env.ADMIN_NAME ?? 'Admin',
      role: UserRole.SYSTEM_ADMIN,
      passwordHash,
    });
    await this.repo.save(admin);
    console.log(`[UsersService] Admin user seeded: ${email}`);
  }

  findAll(): Promise<User[]> {
    return this.repo.find({ order: { createdAt: 'DESC' } });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.repo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();
  }

  async findOne(id: string): Promise<User> {
    const user = await this.repo.findOneBy({ id });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  async create(dto: CreateUserDto): Promise<User> {
    const exists = await this.repo.findOneBy({ email: dto.email });
    if (exists) throw new ConflictException('Email already in use');
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = this.repo.create({
      email: dto.email,
      name: dto.name,
      role: dto.role ?? UserRole.QUALITY_CONTROL_ENGINEER,
      passwordHash,
    });
    return this.repo.save(user);
  }

  async update(id: string, updates: Partial<{ name: string; role: string; isActive: boolean }>): Promise<User> {
    const user = await this.findOne(id);
    return this.repo.save({ ...user, ...updates });
  }

  async remove(id: string): Promise<void> {
    const user = await this.findOne(id);
    await this.repo.remove(user);
  }

  async verifyPassword(user: User, password: string): Promise<boolean> {
    return bcrypt.compare(password, user.passwordHash);
  }
}
