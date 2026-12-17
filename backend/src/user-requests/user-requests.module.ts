import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserRequest } from './entities/user-request.entity';
import { UserRequestsService } from './user-requests.service';
import { UserRequestsController } from './user-requests.controller';

@Module({
  imports: [TypeOrmModule.forFeature([UserRequest])],
  providers: [UserRequestsService],
  controllers: [UserRequestsController],
})
export class UserRequestsModule {}
