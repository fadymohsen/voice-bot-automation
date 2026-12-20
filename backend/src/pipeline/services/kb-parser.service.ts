import { Injectable, Logger } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';

export interface QaPair {
  question: string;
  answer: string;
  isOutOfScope?: boolean;
}

@Injectable()
export class KbParserService {
  private readonly logger = new Logger(KbParserService.name);
  private readonly claude: Anthropic;

  constructor() {
    this.claude = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }

  private extractJsonArray<T>(raw: string): T[] {
    // Strip markdown code fences
    let text = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();

    // Try direct parse first
    try { return JSON.parse(text) as T[]; } catch { /* continue */ }

    // Regex: first [ to last ]
    const match = text.match(/\[[\s\S]*\]/);
    if (match) {
      try { return JSON.parse(match[0]) as T[]; } catch { /* continue */ }
    }

    throw new Error('No JSON array found in response');
  }

  private splitIntoChunks(text: string, maxChars: number): string[] {
    if (text.length <= maxChars) return [text];

    const chunks: string[] = [];
    // Split on section headers (## ) or blank lines as natural boundaries
    const lines = text.split('\n');
    let current = '';

    for (const line of lines) {
      const isNewSection = line.startsWith('## ') || line.startsWith('# ');
      if (isNewSection && current.length > maxChars / 2) {
        chunks.push(current.trim());
        current = line + '\n';
      } else {
        current += line + '\n';
        if (current.length >= maxChars) {
          // Force-cut at the last blank line before the limit
          const cutAt = current.lastIndexOf('\n\n');
          if (cutAt > maxChars / 3) {
            chunks.push(current.slice(0, cutAt).trim());
            current = current.slice(cutAt).trimStart();
          } else {
            chunks.push(current.trim());
            current = '';
          }
        }
      }
    }
    if (current.trim()) chunks.push(current.trim());
    return chunks;
  }

  private async extractFromChunk(chunk: string, chunkIndex: number): Promise<QaPair[]> {
    const response = await this.claude.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: `You are a test engineer analyzing a knowledge base document.
Extract ALL question-and-answer pairs from the following KB section. Do not skip any.

Return a valid JSON array:
[{ "question": "...", "answer": "...", "isOutOfScope": false }]

KB SECTION:
---
${chunk}
---

Return ONLY the JSON array, no other text.`,
        },
      ],
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';

    if (response.stop_reason === 'max_tokens') {
      this.logger.warn(`Chunk ${chunkIndex} truncated — salvaging partial JSON...`);
      const fix = text.replace(/,\s*\{[^}]*$/, '').trimEnd();
      const closed = fix.endsWith(']') ? fix : fix + ']';
      try { return JSON.parse(closed) as QaPair[]; } catch { /* fall through */ }
    }

    try {
      return this.extractJsonArray<QaPair>(text);
    } catch (err) {
      this.logger.error(`Chunk ${chunkIndex}: failed to parse`, err);
      return [];
    }
  }

  async extractQaPairs(kbText: string): Promise<QaPair[]> {
    this.logger.log(`Extracting Q&A pairs from KB text (${kbText.length} chars)...`);

    const CHUNK_SIZE = 12000; // ~3k tokens input per chunk, well within context
    const chunks = this.splitIntoChunks(kbText, CHUNK_SIZE);
    this.logger.log(`Split into ${chunks.length} chunk(s)`);

    const allPairs: QaPair[] = [];
    for (let i = 0; i < chunks.length; i++) {
      this.logger.log(`Parsing chunk ${i + 1}/${chunks.length} (${chunks[i].length} chars)`);
      const pairs = await this.extractFromChunk(chunks[i], i + 1);
      this.logger.log(`Chunk ${i + 1}: extracted ${pairs.length} Q&A pairs`);
      allPairs.push(...pairs);
    }

    // Deduplicate by question text
    const seen = new Set<string>();
    const unique = allPairs.filter((p) => {
      const key = p.question.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    this.logger.log(`Total unique Q&A pairs: ${unique.length}`);

    // Add out-of-scope pairs via a single lightweight call
    const outOfScope = await this.generateOutOfScopePairs(kbText.slice(0, 2000));
    return [...unique, ...outOfScope];
  }

  private async generateOutOfScopePairs(kbSample: string): Promise<QaPair[]> {
    const response = await this.claude.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 512,
      messages: [
        {
          role: 'user',
          content: `Based on this knowledge base excerpt, generate exactly 3 questions that are clearly OUT OF SCOPE (the bot should not know these).

KB excerpt:
${kbSample}

Return ONLY a JSON array:
[{ "question": "...", "answer": "Bot should decline to answer this topic.", "isOutOfScope": true }]`,
        },
      ],
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    try {
      return this.extractJsonArray<QaPair>(text);
    } catch {
      return [];
    }
  }
}
