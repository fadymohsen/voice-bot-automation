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

  async extractQaPairs(kbText: string): Promise<QaPair[]> {
    this.logger.log('Extracting Q&A pairs from KB text...');

    const response = await this.claude.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 8192,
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
      return this.extractJsonArray<QaPair>(text);
    } catch (err) {
      this.logger.error('Failed to parse Q&A extraction response', err);
      this.logger.error(text.slice(0, 500));
      return [];
    }
  }
}
