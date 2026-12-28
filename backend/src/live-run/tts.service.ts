import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// Arabic and English voices from Google Cloud TTS
const VOICES: Record<string, { languageCode: string; name: string }> = {
  ar: { languageCode: 'ar-XA', name: 'ar-XA-Wavenet-B' },
  en: { languageCode: 'en-US', name: 'en-US-Neural2-C' },
};

@Injectable()
export class TtsService {
  private readonly logger = new Logger(TtsService.name);
  private readonly apiKey: string;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('GOOGLE_TTS_KEY') ||
                  this.config.get<string>('GEMINI_API_KEY') || '';
  }

  /**
   * Synthesize text to speech using Google Cloud TTS.
   * Returns base64-encoded MP3 audio that the browser's Web Audio API can decode.
   */
  async synthesize(text: string, lang: 'ar' | 'en' = 'ar'): Promise<string> {
    if (!this.apiKey) {
      throw new Error('No TTS API key set. Add GOOGLE_TTS_KEY or GEMINI_API_KEY to Railway env vars.');
    }

    const voice = VOICES[lang] ?? VOICES.ar;

    const response = await fetch(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${this.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: { text },
          voice,
          audioConfig: {
            audioEncoding: 'MP3',
            speakingRate: 0.95,
            pitch: 0,
          },
        }),
      },
    );

    if (!response.ok) {
      const err = await response.text();
      this.logger.error(`TTS API error ${response.status}: ${err}`);
      throw new Error(`TTS API error ${response.status}: ${err.slice(0, 200)}`);
    }

    const data = await response.json() as { audioContent?: string };
    if (!data.audioContent) {
      throw new Error('TTS API returned no audio content');
    }

    this.logger.debug(`TTS synthesized "${text.slice(0, 40)}" (${lang})`);
    return data.audioContent; // base64 MP3
  }
}
