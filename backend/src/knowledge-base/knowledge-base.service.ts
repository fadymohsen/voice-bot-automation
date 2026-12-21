import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import { KnowledgeBase, KBStatus } from './entities/knowledge-base.entity';
import { CreateKnowledgeBaseDto } from './dto/create-knowledge-base.dto';

@Injectable()
export class KnowledgeBaseService {
  private readonly logger = new Logger(KnowledgeBaseService.name);

  constructor(
    @InjectRepository(KnowledgeBase)
    private readonly repo: Repository<KnowledgeBase>,
  ) {}

  private readFileContent(filePath: string, originalName: string): string {
    try {
      if (!fs.existsSync(filePath)) return '';
      return fs.readFileSync(filePath, 'utf-8');
    } catch (err) {
      this.logger.warn(`Could not read file content for ${originalName}: ${err}`);
      return '';
    }
  }

  async createFromUpload(
    name: string,
    uploadedFiles: Express.Multer.File[],
    uploader?: { id: string; name: string; role: string } | null,
  ): Promise<KnowledgeBase> {
    const kb = this.repo.create({
      name,
      fileCount: uploadedFiles.length,
      status: KBStatus.PROCESSING,
      files: uploadedFiles.map((f) => ({
        name: f.originalname,
        size: f.size,
        type: f.mimetype,
        path: f.path,
        content: this.readFileContent(f.path, f.originalname),
      })),
      uploadDir: process.env.UPLOAD_DIR ?? './uploads',
      uploadedById: uploader?.id ?? null,
      uploadedByName: uploader?.name ?? null,
      uploadedByRole: uploader?.role ?? null,
    });
    return this.repo.save(kb);
  }

  async create(dto: CreateKnowledgeBaseDto): Promise<KnowledgeBase> {
    const kb = this.repo.create({
      ...dto,
      fileCount: dto.files?.length ?? 0,
      status: KBStatus.PROCESSING,
    });
    return this.repo.save(kb);
  }

  findAll(): Promise<KnowledgeBase[]> {
    return this.repo.find({ order: { createdAt: 'DESC' } });
  }

  findByUploader(uploadedById: string): Promise<KnowledgeBase[]> {
    return this.repo.find({ where: { uploadedById }, order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<KnowledgeBase> {
    const kb = await this.repo.findOneBy({ id });
    if (!kb) throw new NotFoundException(`Knowledge base ${id} not found`);
    return kb;
  }

  async markReady(
    id: string,
    extractedQaPairs: number,
    generatedTestCases: number,
  ): Promise<KnowledgeBase> {
    const kb = await this.findOne(id);
    return this.repo.save({
      ...kb,
      status: KBStatus.READY,
      extractedQaPairs,
      generatedTestCases,
    });
  }

  async remove(id: string): Promise<void> {
    const kb = await this.findOne(id);
    await this.repo.remove(kb);
  }
}
