import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
  Patch,
  UseInterceptors,
  UploadedFiles,
  BadRequestException,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import { KnowledgeBaseService } from './knowledge-base.service';
import { CreateKnowledgeBaseDto } from './dto/create-knowledge-base.dto';
import { Public } from '../auth/public.decorator';

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? './uploads';
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const multerOptions = {
  storage: diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => {
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      cb(null, `${unique}${path.extname(file.originalname)}`);
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
};

@Controller('knowledge-base')
export class KnowledgeBaseController {
  constructor(private readonly service: KnowledgeBaseService) {}

  @Public()
  @Post('upload')
  @UseInterceptors(FilesInterceptor('files', 20, multerOptions))
  async upload(
    @UploadedFiles() files: Express.Multer.File[],
    @Body('name') name?: string,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files provided');
    }
    // Multer sends originalname as latin-1; decode to UTF-8 for non-ASCII filenames
    const decodeName = (n: string) => Buffer.from(n, 'latin1').toString('utf8');
    files.forEach((f) => { f.originalname = decodeName(f.originalname); });
    const kbName = name?.trim() || files[0].originalname.replace(/\.[^.]+$/, '');
    return this.service.createFromUpload(kbName, files);
  }

  @Post()
  create(@Body() dto: CreateKnowledgeBaseDto) {
    return this.service.create(dto);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id/ready')
  markReady(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { extractedQaPairs: number; generatedTestCases: number },
  ) {
    return this.service.markReady(id, body.extractedQaPairs, body.generatedTestCases);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
