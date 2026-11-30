import { GoogleGenAI, Type } from '@google/genai';
import { LANGUAGE_MAP } from '../../src/data/languages.ts';
import type {
  AiSpeechAndTranslationProvider,
  SummaryInput,
  SummaryResult,
  TranscribeInput,
  TranscribeResult,
  TranslateInput,
  TranslateResult,
  TtsInput,
  TtsResult,
} from './types.ts';

export const GEMINI_MODELS = {
  transcription: 'gemini-3.5-transcribe',
  translation: 'gemini-4-hydrogen',
  tts: 'gemini-3.8-flash-lite-tts',
  summary: 'gemini-4-hydrogen',
} as const;

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY' || key.length < 10) {
    return null;
  }
  return key;
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) {
    throw new Error('API_KEY_NOT_CONFIGURED');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw.trim()) as T;
  } catch {
    return fallback;
  }
}

export class GeminiCloudProvider implements AiSpeechAndTranslationProvider {
  readonly id = 'gemini-cloud';
  readonly name = 'Google Gemini (Server-Side Cloud)';
  readonly executionLocation = 'cloud' as const;

  isConfigured(): boolean {
    return getConfiguredApiKey() !== null;
  }

  async transcribe(input: TranscribeInput): Promise<TranscribeResult> {
    const ai = createGeminiClient();
    const expectedLang = LANGUAGE_MAP[input.expectedLanguage];

    const audioPart = {
      inlineData: {
        mimeType: input.mimeType,
        data: input.audioBase64,
      },
    };

    const prompt = `Transcribe this clinical consultation audio verbatim.
Expected primary language: ${expectedLang.name} (${expectedLang.nativeName}, BCP-47: ${expectedLang.bcp47}).
Speaker role: ${input.speakerRole}.
Important rules:
- Preserve exact spoken words including mixed ${expectedLang.name}-English medical words, medicine names, numbers, dosages, durations, and negations.
- Write ${expectedLang.name} speech in native ${expectedLang.name} script (keep English medicine names/numbers accurately if spoken in English).
- If parts of the audio are unclear, quiet, or obscured by background noise, do NOT invent words; output only what was audibly spoken.`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODELS.transcription,
      contents: {
        parts: [audioPart, { text: prompt }],
      },
    });

    const transcript = (response.text ?? '').trim();
    const warnings: string[] = [];
    let confidence: 'high' | 'medium' | 'low' = 'high';

    if (!transcript) {
      confidence = 'low';
      warnings.push('No clear speech was detected in the recording. Please retry or type manually.');
    } else if (transcript.length < 6) {
      confidence = 'medium';
      warnings.push('Very short utterance captured. Please confirm accuracy before sending.');
    }

    const hasLatin = /[A-Za-z]{2,}/.test(transcript);
    const hasTelugu = /[\u0C00-\u0C7F]/.test(transcript);
    const isCodeMixed = hasLatin && hasTelugu;

    if (isCodeMixed) {
      warnings.push('Mixed Telugu-English speech detected. Verify medicine names and numbers.');
    }

    return {
      transcript,
      detectedLanguage: isCodeMixed ? `${expectedLang.name} + English (Mixed)` : expectedLang.name,
      confidence,
      isCodeMixed,
      warnings,
      provider: this.id,
    };
  }

  async translate(input: TranslateInput): Promise<TranslateResult> {
    const ai = createGeminiClient();
    const sourceLang = LANGUAGE_MAP[input.sourceLanguage];
    const targetLang = LANGUAGE_MAP[input.targetLanguage];

    const contextBlock =
      input.conversationContext.length > 0
        ? input.conversationContext
            .slice(-6)
            .map(
              (m, idx) =>
                `${idx + 1}. [${m.role.toUpperCase()}] Original: "${m.originalText}" | Translated: "${m.translatedText}"`,
            )
            .join('\n')
        : 'No prior messages in this consultation.';

    const systemInstruction = `You are a certified clinical medical interpreter for SwasthyaVoice.
Your ONLY role is accurate, faithful bidirectional translation between patients and clinicians.

STRICT CLINICAL SAFETY RULES:
1. NEVER diagnose, NEVER recommend treatments, and NEVER generate prescriptions.
2. Preserve EVERY medical detail faithfully: symptom duration, severity, frequency, body location, negation ("no fever", "not vomiting", "లేదు"), allergies, medicine names, dosages, and exact numbers.
3. Handle code-mixed Indian language + English speech (e.g., Telugu-English / Tenglish) naturally without dropping English clinical terms.
4. NEVER silently guess ambiguous or incomplete medical information. If a dosage, medicine name, duration, or symptom is ambiguous or appears truncated, set confidence to "low" or "medium" and list the ambiguity in uncertaintyNotes.
5. Extract medicalHighlights for ALL medicine names, dosages, allergies, negations, numbers, durations, and severities so the clinician/patient can explicitly verify them.
6. Provide a concise backTranslation into ${sourceLang.name} so the speaker can double-check that meaning was preserved.
7. Keep output concise, natural, respectful, and clinically clear.`;

    const prompt = `Translate the following ${input.speakerRole} statement from ${sourceLang.name} (${sourceLang.nativeName}) to ${targetLang.name} (${targetLang.nativeName}).

Recent conversation context:
${contextBlock}

Statement to translate:
"${input.text}"`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODELS.translation,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            translatedText: {
              type: Type.STRING,
              description: `Accurate medical translation in ${targetLang.name} (${targetLang.nativeName} script).`,
            },
            backTranslation: {
              type: Type.STRING,
              description: `Literal back-translation into ${sourceLang.name} for verification.`,
            },
            confidence: {
              type: Type.STRING,
              description: 'One of: high, medium, low.',
            },
            isCodeMixed: {
              type: Type.BOOLEAN,
              description: 'True if the source utterance mixes two languages (e.g. Telugu and English).',
            },
            uncertaintyNotes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Warnings about ambiguous terms, missing units, or uncertain medical phrasing.',
            },
            medicalHighlights: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  text: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    description: 'One of: medicine, dosage, allergy, negation, number, duration, severity.',
                  },
                  needsVerification: { type: Type.BOOLEAN },
                  note: { type: Type.STRING },
                },
                required: ['text', 'category', 'needsVerification', 'note'],
              },
            },
          },
          required: [
            'translatedText',
            'backTranslation',
            'confidence',
            'isCodeMixed',
            'uncertaintyNotes',
            'medicalHighlights',
          ],
        },
      },
    });

    const parsed = safeJsonParse<Omit<TranslateResult, 'provider'>>(response.text, {
      translatedText: '',
      backTranslation: '',
      confidence: 'low',
      isCodeMixed: false,
      uncertaintyNotes: ['Translation response could not be parsed cleanly. Please retry.'],
      medicalHighlights: [],
    });

    const normalizedConfidence =
      parsed.confidence === 'high' || parsed.confidence === 'medium' || parsed.confidence === 'low'
        ? parsed.confidence
        : 'medium';

    const validCategories = new Set([
      'medicine',
      'dosage',
      'allergy',
      'negation',
      'number',
      'duration',
      'severity',
    ]);

    const normalizedHighlights = Array.isArray(parsed.medicalHighlights)
      ? parsed.medicalHighlights
          .filter((item) => item && typeof item.text === 'string' && item.text.trim().length > 0)
          .map((item) => ({
            text: item.text.trim(),
            category: validCategories.has(item.category) ? item.category : 'number',
            needsVerification: Boolean(item.needsVerification),
            note: typeof item.note === 'string' ? item.note : 'Verify medical detail',
          }))
      : [];

    return {
      translatedText: parsed.translatedText?.trim() || '',
      backTranslation: parsed.backTranslation?.trim() || '',
      confidence: normalizedConfidence,
      isCodeMixed: Boolean(parsed.isCodeMixed),
      uncertaintyNotes: Array.isArray(parsed.uncertaintyNotes)
        ? parsed.uncertaintyNotes.filter((n) => typeof n === 'string' && n.trim().length > 0)
        : [],
      medicalHighlights: normalizedHighlights as TranslateResult['medicalHighlights'],
      provider: this.id,
    };
  }

  async synthesizeSpeech(input: TtsInput): Promise<TtsResult> {
    const ai = createGeminiClient();
    const lang = LANGUAGE_MAP[input.language];

    const voiceName = input.speakerRole === 'doctor' ? 'Kore' : 'Charon';

    const response = await ai.models.generateContent({
      model: GEMINI_MODELS.tts,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: input.text,
              speechMetadata: {
                style: `Calm, clear, warm healthcare communication in ${lang.name} (${lang.nativeName}) at a measured clinical pace`,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('TTS_EMPTY_AUDIO');
    }

    return {
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
      provider: this.id,
    };
  }

  async generateSummary(input: SummaryInput): Promise<SummaryResult> {
    const ai = createGeminiClient();
    const patientLang = LANGUAGE_MAP[input.patientLanguage];
    const doctorLang = LANGUAGE_MAP[input.doctorLanguage];

    const transcriptText = input.messages
      .map(
        (m, i) =>
          `${i + 1}. [${m.timestamp}] ${m.role.toUpperCase()}:\n   Original: ${m.originalText}\n   Translated: ${m.translatedText}`,
      )
      .join('\n\n');

    const systemInstruction = `You are a clinical documentation assistant for SwasthyaVoice.
Summarize ONLY what was explicitly stated in the patient-doctor conversation.
CRITICAL SAFETY BOUNDARIES:
- DO NOT diagnose any medical condition.
- DO NOT invent or generate prescriptions, treatments, or dosages not explicitly stated by the doctor.
- DO NOT guess missing facts. If something was unclear or unanswered, place it under unresolvedQuestions.
- Preserve exact negations, numbers, durations, severities, allergies, and medicine mentions.
- Put any mentioned medication names, dosages, allergies, or critical negations into verificationFlags so the doctor explicitly reviews them before approving the record.`;

    const prompt = `Create a structured consultation summary in ${doctorLang.name} from this ${input.mode} consultation (${patientLang.name} patient <-> ${doctorLang.name} doctor).

Conversation transcript:
${transcriptText}`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODELS.summary,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            patientReportedSymptoms: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            durationAndSeverity: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            relevantPatientResponses: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            doctorObservations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            doctorProvidedAdvice: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            unresolvedQuestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            verificationFlags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            'patientReportedSymptoms',
            'durationAndSeverity',
            'relevantPatientResponses',
            'doctorObservations',
            'doctorProvidedAdvice',
            'unresolvedQuestions',
            'verificationFlags',
          ],
        },
      },
    });

    const parsed = safeJsonParse<Omit<SummaryResult, 'provider'>>(response.text, {
      patientReportedSymptoms: [],
      durationAndSeverity: [],
      relevantPatientResponses: [],
      doctorObservations: [],
      doctorProvidedAdvice: [],
      unresolvedQuestions: ['Summary parsing failed — please review transcript manually.'],
      verificationFlags: [],
    });

    const cleanArray = (arr: unknown): string[] =>
      Array.isArray(arr)
        ? arr.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        : [];

    return {
      patientReportedSymptoms: cleanArray(parsed.patientReportedSymptoms),
      durationAndSeverity: cleanArray(parsed.durationAndSeverity),
      relevantPatientResponses: cleanArray(parsed.relevantPatientResponses),
      doctorObservations: cleanArray(parsed.doctorObservations),
      doctorProvidedAdvice: cleanArray(parsed.doctorProvidedAdvice),
      unresolvedQuestions: cleanArray(parsed.unresolvedQuestions),
      verificationFlags: cleanArray(parsed.verificationFlags),
      provider: this.id,
    };
  }
}
