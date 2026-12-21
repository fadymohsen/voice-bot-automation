import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { UserRequestsService } from './user-requests.service';
import { Public } from '../auth/public.decorator';

@Controller('user-requests')
export class UserRequestsController {
  constructor(private readonly service: UserRequestsService) {}

  @Public()
  @Post()
  create(
    @Body()
    body: { firstName: string; lastName: string; email: string; role: string; notes?: string },
  ) {
    return this.service.create(body);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() body: { status: 'pending' | 'approved' | 'rejected' },
  ) {
    return this.service.updateStatus(id, body.status);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string) {
    await this.service.remove(id);
  }
}
