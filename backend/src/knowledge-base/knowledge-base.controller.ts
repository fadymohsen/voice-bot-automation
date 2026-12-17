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
  Req,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import * as jwt from 'jsonwebtoken';
import { Request } from 'express';
import { KnowledgeBaseService } from './knowledge-base.service';
import { CreateKnowledgeBaseDto } from './dto/create-knowledge-base.dto';
import { Public } from '../auth/public.decorator';

function isSysAdmin(role: string) {
  return role === 'system_admin' || role === 'admin';
}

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
    @Req() req: Request,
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

    // Optionally track who uploaded — extract JWT if present (endpoint is public)
    let uploader: { id: string; name: string; role: string } | null = null;
    const authHeader = req.headers['authorization'];
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const secret = process.env.JWT_SECRET ?? 'changeme';
        const payload = jwt.verify(authHeader.slice(7), secret) as {
          sub: string; name?: string; email: string; role: string;
        };
        uploader = { id: payload.sub, name: payload.name ?? payload.email, role: payload.role };
      } catch { /* invalid token — treat as anonymous */ }
    }

    return this.service.createFromUpload(kbName, files, uploader);
  }

  @Post()
  create(@Body() dto: CreateKnowledgeBaseDto) {
    return this.service.create(dto);
  }

  @Get()
  findAll(@Req() req: Request) {
    const user = (req as any).user as { sub: string; role: string } | undefined;
    if (user && !isSysAdmin(user.role)) {
      return this.service.findByUploader(user.sub);
    }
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
