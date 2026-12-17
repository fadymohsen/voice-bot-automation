import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRequest, UserRequestStatus } from './entities/user-request.entity';

@Injectable()
export class UserRequestsService {
  constructor(
    @InjectRepository(UserRequest)
    private readonly repo: Repository<UserRequest>,
  ) {}

  create(data: { firstName: string; lastName: string; email: string; role: string }) {
    const req = this.repo.create(data);
    return this.repo.save(req);
  }

  findAll() {
    return this.repo.find({ order: { createdAt: 'DESC' } });
  }

  async updateStatus(id: string, status: UserRequestStatus) {
    await this.repo.update(id, { status });
    return this.repo.findOneByOrFail({ id });
  }

  async remove(id: string) {
    await this.repo.delete(id);
  }
}
