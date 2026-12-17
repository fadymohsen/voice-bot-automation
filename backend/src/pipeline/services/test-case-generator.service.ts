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

  async generate(qaPairs: QaPair[], guidelines?: string): Promise<GeneratedTestCase[]> {
    this.logger.log(`Generating test cases from ${qaPairs.length} Q&A pairs...`);

    const inScopePairs = qaPairs.filter((p) => !p.isOutOfScope);
    const outOfScopePairs = qaPairs.filter((p) => p.isOutOfScope);

    const guidelinesSection = guidelines?.trim()
      ? `\n\nADDITIONAL GUIDELINES FROM THE QA TEAM:\n${guidelines.trim()}\n`
      : '';

    const response = await this.claude.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 8192,
      messages: [
        {
          role: 'user',
          content: `You are a QA engineer building test cases for a voice bot.

Given these Q&A pairs from the knowledge base:
${JSON.stringify(inScopePairs, null, 2)}

And these out-of-scope topics (the bot should not know these):
${JSON.stringify(outOfScopePairs, null, 2)}
${guidelinesSection}
Generate a comprehensive set of test cases. For each in-scope pair:
1. Use the question as-is (direct test)
2. Create a dialect/phrasing variation (edge case)

For out-of-scope pairs:
1. Create questions that test the bot correctly refuses or says it doesn't know.

For every test case produce:
- testName: a short, unique identifier title (e.g. "Verify working hours response")
- description: one sentence explaining what this test case validates
- question: the exact utterance to send to the bot (the test step / input)
- expectedAnswer: the full expected bot response or key points it must contain
- isEdgeCase: true if this is a rephrased/dialect/edge variation
- isOutOfScope: true if the bot should refuse or redirect

Return a valid JSON array:
[{
  "testName": "...",
  "description": "...",
  "question": "...",
  "expectedAnswer": "...",
  "isEdgeCase": false,
  "isOutOfScope": false
}]

Return ONLY the JSON array, no other text.`,
        },
      ],
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';

    try {
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (!jsonMatch) throw new Error('No JSON array in response');
      return JSON.parse(jsonMatch[0]) as GeneratedTestCase[];
    } catch (err) {
      this.logger.error('Failed to parse test case generation response', err);
      return [];
    }
  }
}
