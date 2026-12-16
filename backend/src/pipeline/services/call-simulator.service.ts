import { Injectable, Logger } from '@nestjs/common';
import twilio from 'twilio';

export interface CallResult {
  callSid: string;
  transcript: string;
  durationSeconds: number;
  audioUrl: string | null;
  mock: boolean;
}

@Injectable()
export class CallSimulatorService {
  private readonly logger = new Logger(CallSimulatorService.name);
  private readonly twilioClient: ReturnType<typeof twilio> | null;
  private readonly isMock: boolean;

  constructor() {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    this.isMock = !accountSid || !authToken;

    if (!this.isMock) {
      this.twilioClient = twilio(accountSid, authToken);
      this.logger.log('Twilio client initialized (live mode)');
    } else {
      this.twilioClient = null;
      this.logger.warn('Twilio credentials not set — running in mock mode');
    }
  }

  async simulateCall(
    botPhoneNumber: string,
    question: string,
    testRunId: string,
    testCaseId: string,
  ): Promise<CallResult> {
    if (this.isMock) {
      return this.mockCall(question);
    }

    return this.liveCall(botPhoneNumber, question, testRunId, testCaseId);
  }

  private async mockCall(question: string): Promise<CallResult> {
    // Simulate a 2-4 second call delay
    await new Promise((r) => setTimeout(r, 2000 + Math.random() * 2000));

    return {
      callSid: `MOCK_${Date.now()}`,
      transcript: `[Mock response to: "${question}"] — This is a simulated bot response for testing purposes.`,
      durationSeconds: Math.round(3 + Math.random() * 5),
      audioUrl: null,
      mock: true,
    };
  }

  private async liveCall(
    botPhoneNumber: string,
    question: string,
    testRunId: string,
    testCaseId: string,
  ): Promise<CallResult> {
    const webhookBase = process.env.WEBHOOK_BASE_URL ?? process.env.RAILWAY_PUBLIC_DOMAIN
      ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
      : 'https://voice-bot-api-production.up.railway.app';

    const twimlUrl = `${webhookBase}/api/pipeline/twiml?question=${encodeURIComponent(question)}&testCaseId=${testCaseId}`;
    const statusCallbackUrl = `${webhookBase}/api/pipeline/call-status?testRunId=${testRunId}&testCaseId=${testCaseId}`;

    const call = await this.twilioClient!.calls.create({
      to: botPhoneNumber,
      from: process.env.TWILIO_PHONE_NUMBER!,
      url: twimlUrl,
      statusCallback: statusCallbackUrl,
      statusCallbackMethod: 'POST',
      record: true,
      timeout: 30,
    });

    this.logger.log(`Call initiated: ${call.sid} → ${botPhoneNumber}`);

    // Poll for completion (max 60s)
    let status = call.status;
    let attempts = 0;
    while (!['completed', 'failed', 'busy', 'no-answer'].includes(status) && attempts < 20) {
      await new Promise((r) => setTimeout(r, 3000));
      const updated = await this.twilioClient!.calls(call.sid).fetch();
      status = updated.status;
      attempts++;
    }

    const finalCall = await this.twilioClient!.calls(call.sid).fetch();

    // Fetch recording if available
    const recordings = await this.twilioClient!.recordings.list({ callSid: call.sid, limit: 1 });
    const audioUrl = recordings[0]
      ? `https://api.twilio.com${recordings[0].uri.replace('.json', '.mp3')}`
      : null;

    return {
      callSid: call.sid,
      transcript: '',
      durationSeconds: parseInt(finalCall.duration ?? '0'),
      audioUrl,
      mock: false,
    };
  }

  buildTwiml(question: string): string {
    const voiceUrl = `${
      process.env.ELEVENLABS_TTS_URL ?? ''
    }`;

    // Use ElevenLabs voice if configured, otherwise fall back to Twilio's TTS
    if (voiceUrl) {
      return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Play>${voiceUrl}?text=${encodeURIComponent(question)}</Play>
  <Record maxLength="30" transcribe="true" timeout="5" />
</Response>`;
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">${question}</Say>
  <Record maxLength="30" transcribe="true" timeout="5" />
</Response>`;
  }
}
