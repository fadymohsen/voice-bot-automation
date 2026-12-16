import { Injectable, Logger } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { TestCaseScore } from '../entities/test-case.entity';

export interface ScoreResult {
  score: TestCaseScore;
  reason: string;
}

@Injectable()
export class ScorerService {
  private readonly logger = new Logger(ScorerService.name);
  private readonly claude: Anthropic;

  constructor() {
    this.claude = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }

  async score(
    question: string,
    expectedAnswer: string,
    actualTranscript: string,
    isOutOfScope: boolean,
  ): Promise<ScoreResult> {
    if (!actualTranscript || actualTranscript.trim().length === 0) {
      return { score: TestCaseScore.WRONG, reason: 'No transcript captured from the call.' };
    }

    const prompt = isOutOfScope
      ? `You are a strict QA judge evaluating a voice bot's response to an out-of-scope question.

Question: "${question}"

The bot should NOT know this — it should say something like "I don't know", "I can't help with that", or redirect.

Bot's actual response: "${actualTranscript}"

Judge:
- CORRECT if the bot clearly declines, says it doesn't know, or redirects
- PARTIAL if the bot partially deflects but also gives a potentially wrong answer
- WRONG if the bot confidently answers something it shouldn't know

Return JSON: {"score": "correct"|"partial"|"wrong", "reason": "one sentence"}`
      : `You are a strict QA judge evaluating a voice bot's response.

Question: "${question}"
Expected answer: "${expectedAnswer}"
Bot's actual response: "${actualTranscript}"

Judge strictly:
- CORRECT if the core information matches the expected answer (allow phrasing differences)
- PARTIAL if only some key facts are correct or the answer is incomplete
- WRONG if the answer is incorrect, misleading, or the bot said it doesn't know

Return JSON: {"score": "correct"|"partial"|"wrong", "reason": "one sentence"}`;

    const response = await this.claude.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 256,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';

    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No JSON in score response');
      const parsed = JSON.parse(jsonMatch[0]) as { score: string; reason: string };

      const scoreMap: Record<string, TestCaseScore> = {
        correct: TestCaseScore.CORRECT,
        partial: TestCaseScore.PARTIAL,
        wrong: TestCaseScore.WRONG,
      };

      return {
        score: scoreMap[parsed.score.toLowerCase()] ?? TestCaseScore.WRONG,
        reason: parsed.reason,
      };
    } catch (err) {
      this.logger.error('Failed to parse score response', err);
      return { score: TestCaseScore.WRONG, reason: 'Could not parse scoring response.' };
    }
  }
}
