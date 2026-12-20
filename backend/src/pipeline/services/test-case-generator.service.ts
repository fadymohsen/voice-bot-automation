import { Injectable, Logger } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { QaPair } from './kb-parser.service';

export interface GeneratedTestCase {
  testName: string;
  description: string;
  question: string;
  expectedAnswer: string;
  isEdgeCase: boolean;
  isOutOfScope: boolean;
}

@Injectable()
export class TestCaseGeneratorService {
  private readonly logger = new Logger(TestCaseGeneratorService.name);
  private readonly claude: Anthropic;

  constructor() {
    this.claude = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }

  private extractJsonArray<T>(raw: string): T[] {
    let text = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    try { return JSON.parse(text) as T[]; } catch { /* continue */ }
    const match = text.match(/\[[\s\S]*\]/);
    if (match) {
      try { return JSON.parse(match[0]) as T[]; } catch { /* continue */ }
    }
    throw new Error('No JSON array in response');
  }

  private async generateBatch(
    inScopePairs: QaPair[],
    outOfScopePairs: QaPair[],
    guidelinesSection: string,
    batchIndex: number,
  ): Promise<GeneratedTestCase[]> {
    const response = await this.claude.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: `You are a QA engineer building test cases for a voice bot. Be concise — keep every field under 20 words.

In-scope Q&A pairs:
${JSON.stringify(inScopePairs)}

Out-of-scope topics (bot should refuse):
${JSON.stringify(outOfScopePairs)}
${guidelinesSection}
For each in-scope pair generate 2 test cases: (1) direct question as-is, (2) rephrased variation (isEdgeCase:true).
For each out-of-scope pair generate 1 test case (isOutOfScope:true).

Fields (all required, all concise):
- testName: short unique title (≤8 words)
- description: one short sentence
- question: exact utterance to send
- expectedAnswer: key points the bot must cover (≤15 words)
- isEdgeCase: boolean
- isOutOfScope: boolean

Return ONLY a JSON array, no markdown fences, no extra text:
[{"testName":"...","description":"...","question":"...","expectedAnswer":"...","isEdgeCase":false,"isOutOfScope":false}]`,
        },
      ],
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';

    if (response.stop_reason === 'max_tokens') {
      this.logger.warn(`Batch ${batchIndex} TRUNCATED — salvaging partial JSON...`);
      const truncationFix = text.replace(/,\s*\{[^}]*$/, '').trimEnd();
      const closed = truncationFix.endsWith(']') ? truncationFix : truncationFix + ']';
      try {
        const partial = JSON.parse(closed) as GeneratedTestCase[];
        this.logger.warn(`Batch ${batchIndex}: salvaged ${partial.length} test cases`);
        return partial;
      } catch { /* fall through */ }
    }

    try {
      return this.extractJsonArray<GeneratedTestCase>(text);
    } catch (err) {
      this.logger.error(`Batch ${batchIndex}: failed to parse response`, err);
      this.logger.error(text.slice(0, 500));
      return [];
    }
  }

  async generate(qaPairs: QaPair[], guidelines?: string): Promise<GeneratedTestCase[]> {
    this.logger.log(`Generating test cases from ${qaPairs.length} Q&A pairs...`);

    const BATCH_SIZE = 8;
    const inScopePairs = qaPairs.filter((p) => !p.isOutOfScope);
    const outOfScopePairs = qaPairs.filter((p) => p.isOutOfScope);

    const guidelinesSection = guidelines?.trim()
      ? `\n\nADDITIONAL GUIDELINES FROM THE QA TEAM:\n${guidelines.trim()}\n`
      : '';

    // Split in-scope pairs into batches of BATCH_SIZE
    const batches: QaPair[][] = [];
    for (let i = 0; i < inScopePairs.length; i += BATCH_SIZE) {
      batches.push(inScopePairs.slice(i, i + BATCH_SIZE));
    }

    this.logger.log(`Processing ${batches.length} batch(es) of up to ${BATCH_SIZE} pairs each`);

    // Send out-of-scope pairs only in the first batch to avoid duplicate out-of-scope test cases
    const allResults: GeneratedTestCase[] = [];
    for (let i = 0; i < batches.length; i++) {
      this.logger.log(`Batch ${i + 1}/${batches.length}: ${batches[i].length} in-scope pairs`);
      const batchOutOfScope = i === 0 ? outOfScopePairs.slice(0, 3) : [];
      const results = await this.generateBatch(batches[i], batchOutOfScope, guidelinesSection, i + 1);
      this.logger.log(`Batch ${i + 1} produced ${results.length} test cases`);
      allResults.push(...results);
    }

    this.logger.log(`Total test cases generated: ${allResults.length}`);
    return allResults;
  }
}
