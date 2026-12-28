import { Injectable } from '@nestjs/common';

// TypeScript port of scoring.js from the Voice Bot Tester extension

const DIAC = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const STOP = new Set([
  'هل', 'لديك', 'استفسار', 'اخر', 'آخر', 'في', 'من', 'على', 'الى', 'إلى', 'عن',
  'و', 'او', 'أو', 'ان', 'أن',
  'the', 'a', 'an', 'is', 'are', 'of', 'to', 'and', 'or', 'in', 'for',
  'do', 'you', 'have', 'any', 'other', 'question', 'questions', 'anything', 'else',
]);

const HANDOVER = /تحويلكم|تحويلك|ساحول|سأحول|احولكم|أحولكم|بحولك|بتحويل|يرجى الانتظار|transferr|i(?:'ll| will)[^.]{0,20}(?:transfer|connect)|connecting you|please (?:hold|wait)/i;
const NOT_UNDERSTOOD = /(لم (اتمكن|استطع) (من )?(فهم|ربط)|ما فهمت|لم افهم|could ?n.?o?t (match|understand|catch)|didn.t (understand|catch))/i;

export interface StepResult {
  status: 'Pass' | 'Review' | 'Fail';
  score: number | null;
  reason: string;
}

@Injectable()
export class ScoringService {
  norm(s: string): string {
    return String(s ?? '')
      .toLowerCase()
      .replace(DIAC, '')
      .replace(/[إأآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/هل لديك استفسار اخر\??|is there anything else[^.?]*[.?]?/g, ' ')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  tokens(s: string): string[] {
    return this.norm(s)
      .split(' ')
      .filter((t) => t && !STOP.has(t))
      .map((t) => (t.length > 4 && t.startsWith('ال') ? t.slice(2) : t));
  }

  // Share of expected answer words that appear in the bot reply
  score(expected: string, actual: string): number | null {
    const e = [...new Set(this.tokens(expected))];
    if (!e.length) return null;
    const a = new Set(this.tokens(actual));
    return e.filter((t) => a.has(t)).length / e.length;
  }

  handover(t: string): boolean {
    return HANDOVER.test(String(t ?? '').replace(DIAC, '')) &&
      !/\?|؟|would you like|هل (تود|ترغب|تريد|تبي)/i.test(String(t ?? ''));
  }

  notUnderstood(t: string): boolean {
    return NOT_UNDERSTOOD.test(this.norm(t) + ' ' + String(t ?? ''));
  }

  // Judge a single FAQ step (question → bot reply)
  judgeStep(expectedAnswer: string, botReply: string, isOutOfScope = false): StepResult {
    if (!botReply) {
      return { status: 'Fail', score: null, reason: 'No bot reply captured' };
    }

    if (isOutOfScope) {
      return { status: 'Review', score: null, reason: 'Out-of-scope question — check bot behaviour manually' };
    }

    if (this.handover(botReply)) {
      return { status: 'Review', score: null, reason: 'Bot transferred the call — check if expected' };
    }

    if (this.notUnderstood(botReply)) {
      return { status: 'Fail', score: null, reason: 'Bot said it did not understand the customer' };
    }

    if (!expectedAnswer) {
      return { status: 'Review', score: null, reason: 'No expected answer to compare — review manually' };
    }

    const s = this.score(expectedAnswer, botReply);
    if (s === null) return { status: 'Review', score: null, reason: 'Expected answer has no scoreable words' };

    if (s >= 0.6) return { status: 'Pass', score: s, reason: `Matches expected answer (${Math.round(s * 100)}% keyword match)` };
    if (s >= 0.35) return { status: 'Review', score: s, reason: `Partial match (${Math.round(s * 100)}%) — review the bot reply` };
    return { status: 'Fail', score: s, reason: `Does not match expected answer (${Math.round(s * 100)}% keyword match)` };
  }
}
