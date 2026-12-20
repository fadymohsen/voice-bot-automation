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

  async generate(qaPairs: QaPair[], guidelines?: string): Promise<GeneratedTestCase[]> {
    this.logger.log(`Generating test cases from ${qaPairs.length} Q&A pairs...`);

    // Cap tightly to avoid token truncation (8 pairs × 2 cases × ~150 tokens = ~2400 tokens output)
    const MAX_PAIRS = 8;
    const inScopePairs = qaPairs.filter((p) => !p.isOutOfScope).slice(0, MAX_PAIRS);
    const outOfScopePairs = qaPairs.filter((p) => p.isOutOfScope).slice(0, 2);

    const guidelinesSection = guidelines?.trim()
      ? `\n\nADDITIONAL GUIDELINES FROM THE QA TEAM:\n${guidelines.trim()}\n`
      : '';

    const response = await this.claude.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 8192,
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
      this.logger.warn(`Response was TRUNCATED (hit max_tokens). Trying to salvage partial JSON...`);
      // Attempt to close the truncated array and parse what we have
      const truncationFix = text.replace(/,\s*\{[^}]*$/, '').trimEnd();
      const closed = truncationFix.endsWith(']') ? truncationFix : truncationFix + ']';
      try {
        const partial = JSON.parse(closed) as GeneratedTestCase[];
        this.logger.warn(`Salvaged ${partial.length} test cases from truncated response`);
        return partial;
      } catch { /* fall through to normal parsing */ }
    }

    try {
      return this.extractJsonArray<GeneratedTestCase>(text);
    } catch (err) {
      this.logger.error('Failed to parse test case generation response', err);
      this.logger.error(text.slice(0, 500));
      return [];
    }
  }
}
