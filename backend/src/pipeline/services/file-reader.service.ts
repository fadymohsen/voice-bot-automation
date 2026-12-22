import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class FileReaderService {
  private readonly logger = new Logger(FileReaderService.name);

  private resolvePath(filePath: string): string {
    return path.isAbsolute(filePath)
      ? filePath
      : path.join(process.cwd(), filePath);
  }

  async extractText(
    filePath: string,
    originalName: string,
  ): Promise<string> {
    const text = await this.parseFile(filePath, originalName);
    // Postgres jsonb rejects NUL characters
    return text.replace(/\u0000/g, '');
  }

  private async parseFile(
    filePath: string,
    originalName: string,
  ): Promise<string> {
    const resolved = this.resolvePath(filePath);
    const ext = path.extname(originalName).toLowerCase();

    if (!fs.existsSync(resolved)) {
      this.logger.warn(`File not found: ${resolved}`);
      return '';
    }

    const buffer = fs.readFileSync(resolved);

    if (ext === '.txt' || ext === '.csv' || ext === '.md') {
      return buffer.toString('utf-8');
    }

    if (ext === '.pdf') {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const pdfParse = require('pdf-parse');
        const data = await pdfParse(new Uint8Array(buffer)); // copy: pooled Buffers break parsing
        return data.text as string;
      } catch (err) {
        this.logger.error(`PDF parse failed for ${originalName}`, err);
        return '';
      }
    }

    if (ext === '.docx' || ext === '.doc') {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const mammoth = require('mammoth');
        const result = await mammoth.extractRawText({ buffer });
        return result.value as string;
      } catch (err) {
        this.logger.error(`DOCX parse failed for ${originalName}`, err);
        return '';
      }
    }

    if (ext === '.xlsx') {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const XLSX = require('xlsx');
        const workbook = XLSX.read(buffer, { type: 'buffer' });
        return (workbook.SheetNames as string[])
          .map((name) => {
            const sheet = workbook.Sheets[name];
            return `[Sheet: ${name}]\n${XLSX.utils.sheet_to_csv(sheet)}`;
          })
          .join('\n\n');
      } catch (err) {
        this.logger.error(`XLSX parse failed for ${originalName}`, err);
        return '';
      }
    }

    this.logger.warn(`Unknown extension ${ext} — reading as plain text`);
    return buffer.toString('utf-8');
  }

  async extractTextFromFiles(
    files: { path?: string; name: string; type?: string; content?: string }[],
  ): Promise<string> {
    const parts: string[] = [];
    for (const file of files) {
      // Prefer stored content (survives redeployments); fall back to reading from disk
      if (file.content?.trim()) {
        parts.push(`=== ${file.name} ===\n${file.content.trim()}`);
        continue;
      }
      if (!file.path) continue;
      try {
        const text = await this.extractText(file.path, file.name);
        if (text.trim()) {
          parts.push(`=== ${file.name} ===\n${text.trim()}`);
        }
      } catch (err) {
        this.logger.error(`Failed to read ${file.name}`, err);
      }
    }
    return parts.join('\n\n');
  }
}
