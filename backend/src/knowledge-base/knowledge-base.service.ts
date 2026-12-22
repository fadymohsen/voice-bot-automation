import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { KnowledgeBase, KBStatus } from './entities/knowledge-base.entity';
import { CreateKnowledgeBaseDto } from './dto/create-knowledge-base.dto';
import { FileReaderService } from '../pipeline/services/file-reader.service';

@Injectable()
export class KnowledgeBaseService {
  constructor(
    @InjectRepository(KnowledgeBase)
    private readonly repo: Repository<KnowledgeBase>,
    private readonly fileReader: FileReaderService,
  ) {}

  async createFromUpload(
    name: string,
    uploadedFiles: Express.Multer.File[],
    uploader?: { id: string; name: string; role: string } | null,
  ): Promise<KnowledgeBase> {
    const kb = this.repo.create({
      name,
      fileCount: uploadedFiles.length,
      status: KBStatus.PROCESSING,
      files: await Promise.all(uploadedFiles.map(async (f) => ({
        name: f.originalname.replace(/\u0000/g, '').replace(/[\uD800-\uDFFF]/g, ''),
        size: f.size,
        type: f.mimetype,
        path: f.path,
        content: await this.fileReader.extractText(f.path, f.originalname),
      }))),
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
