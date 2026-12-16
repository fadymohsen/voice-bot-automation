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

  async extractQaPairs(kbText: string): Promise<QaPair[]> {
    this.logger.log('Extracting Q&A pairs from KB text...');

    const response = await this.claude.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: `You are a test engineer analyzing a knowledge base document.
Extract all question-and-answer pairs from the following KB content.
Also generate 3 out-of-scope questions that the bot should NOT know (mark isOutOfScope: true).

Return a valid JSON array of objects with this exact shape:
[{ "question": "...", "answer": "...", "isOutOfScope": false }]

KB CONTENT:
---
${kbText.slice(0, 50000)}
---

Return ONLY the JSON array, no other text.`,
        },
      ],
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';

    try {
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (!jsonMatch) throw new Error('No JSON array found in response');
      return JSON.parse(jsonMatch[0]) as QaPair[];
    } catch (err) {
      this.logger.error('Failed to parse Q&A extraction response', err);
      return [];
    }
  }
}
