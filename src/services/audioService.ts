import { LANGUAGE_MAP } from '../data/languages.ts';
import type { LanguageCode } from '../types/consultation.ts';

export type MicPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface RecordingDiagnostics {
  peakLevel: number;
  averageLevel: number;
  ambientNoiseDetected: boolean;
  lowVolumeDetected: boolean;
  durationMs: number;
  warnings: string[];
}

export interface CapturedAudioResult {
  audioBase64: string;
  mimeType: string;
  interimTranscript: string;
  browserConfidence: number | null;
  diagnostics: RecordingDiagnostics;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionResultEvent {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string; confidence: number };
  }>;
}

function getSpeechRecognitionConstructor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export async function queryMicrophonePermission(): Promise<MicPermissionState> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'unsupported';
  }
  try {
    if (navigator.permissions?.query) {
      const result = await navigator.permissions.query({
        name: 'microphone' as PermissionName,
      });
      if (result.state === 'granted' || result.state === 'denied' || result.state === 'prompt') {
        return result.state;
      }
    }
  } catch {
    // Permissions API not available for microphone in some browsers
  }
  return 'prompt';
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      resolve(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl);
    };
    reader.onerror = () => reject(new Error('Failed to encode audio recording.'));
    reader.readAsDataURL(blob);
  });
}

export class ConsultationAudioRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private chunks: BlobPart[] = [];
  private recognition: BrowserSpeechRecognition | null = null;
  private latestTranscript = '';
  private bestConfidence: number | null = null;
  private startedAt = 0;
  private levelSamples: number[] = [];
  private peakLevel = 0;
  private highNoiseFrames = 0;
  private noiseSensitivity: 'standard' | 'high' = 'standard';

  async start(options: {
    language: LanguageCode;
    noiseSensitivity: 'standard' | 'high';
    onLevel: (level: number, noisyWarning: boolean) => void;
    onInterimTranscript: (text: string, confidence: number | null) => void;
  }): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('MIC_UNSUPPORTED');
    }

    this.noiseSensitivity = options.noiseSensitivity;
    this.chunks = [];
    this.latestTranscript = '';
    this.bestConfidence = null;
    this.levelSamples = [];
    this.peakLevel = 0;
    this.highNoiseFrames = 0;

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        throw new Error('MIC_PERMISSION_DENIED');
      }
      if (name === 'NotFoundError') {
        throw new Error('MIC_NOT_FOUND');
      }
      throw new Error('MIC_START_FAILED');
    }

    // Audio level & ambient noise monitoring
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      this.audioContext = new AudioCtx();
      const source = this.audioContext.createMediaStreamSource(this.stream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 1024;
      source.connect(this.analyser);

      const dataArray = new Uint8Array(this.analyser.fftSize);
      const noiseFloorThreshold = this.noiseSensitivity === 'high' ? 0.14 : 0.22;

      const sampleLoop = () => {
        if (!this.analyser) return;
        this.analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const centered = (dataArray[i] - 128) / 128;
          sumSq += centered * centered;
        }
        const rms = Math.sqrt(sumSq / dataArray.length);
        const normalized = Math.min(1, rms * 2.8);
        this.levelSamples.push(normalized);
        if (normalized > this.peakLevel) this.peakLevel = normalized;

        // Detect persistent ambient noise or clipping
        if (normalized > 0.85 || (this.levelSamples.length > 25 && rms > noiseFloorThreshold)) {
          this.highNoiseFrames += 1;
        }
        const noisy = normalized > 0.88 || this.highNoiseFrames > 45;
        options.onLevel(normalized, noisy);
        this.rafId = requestAnimationFrame(sampleLoop);
      };
      this.rafId = requestAnimationFrame(sampleLoop);
    }

    // MediaRecorder setup
    const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
    const supportedType = preferredTypes.find(
      (t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t),
    );
    this.mediaRecorder = supportedType
      ? new MediaRecorder(this.stream, { mimeType: supportedType })
      : new MediaRecorder(this.stream);

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };

    this.startedAt = Date.now();
    this.mediaRecorder.start(250);

    // Optional live browser SpeechRecognition preview for immediate feedback + confidence score
    const SpeechRec = getSpeechRecognitionConstructor();
    if (SpeechRec) {
      try {
        this.recognition = new SpeechRec();
        this.recognition.lang = LANGUAGE_MAP[options.language]?.bcp47 ?? 'te-IN';
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.maxAlternatives = 1;
        this.recognition.onresult = (event) => {
          let assembled = '';
          let confSum = 0;
          let confCount = 0;
          for (let i = 0; i < event.results.length; i++) {
            const alt = event.results[i][0];
            if (alt?.transcript) {
              assembled += (assembled ? ' ' : '') + alt.transcript.trim();
            }
            if (typeof alt?.confidence === 'number' && alt.confidence > 0) {
              confSum += alt.confidence;
              confCount += 1;
            }
          }
          this.latestTranscript = assembled.trim();
          this.bestConfidence = confCount > 0 ? confSum / confCount : null;
          options.onInterimTranscript(this.latestTranscript, this.bestConfidence);
        };
        this.recognition.onerror = () => {
          // Non-fatal: MediaRecorder still captures audio for server transcription
        };
        this.recognition.start();
      } catch {
        this.recognition = null;
      }
    }
  }

  async stop(): Promise<CapturedAudioResult> {
    const durationMs = Math.max(0, Date.now() - this.startedAt);

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore stop errors
      }
      this.recognition = null;
    }

    const mimeType = this.mediaRecorder?.mimeType || 'audio/webm';

    const audioBlob: Blob = await new Promise((resolve) => {
      if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
        resolve(new Blob(this.chunks, { type: mimeType }));
        return;
      }
      this.mediaRecorder.onstop = () => {
        resolve(new Blob(this.chunks, { type: mimeType }));
      };
      this.mediaRecorder.stop();
    });

    this.cleanupTracks();

    const avgLevel =
      this.levelSamples.length > 0
        ? this.levelSamples.reduce((acc, v) => acc + v, 0) / this.levelSamples.length
        : 0;

    const ambientNoiseDetected =
      this.highNoiseFrames > 40 || (avgLevel > 0.48 && this.peakLevel > 0.92);
    const lowVolumeDetected = this.peakLevel < 0.08 && durationMs > 600;

    const warnings: string[] = [];
    if (ambientNoiseDetected) {
      warnings.push(
        'High background noise or audio clipping was detected during recording. Please verify the transcript carefully.',
      );
    }
    if (lowVolumeDetected) {
      warnings.push(
        'Very low microphone input level detected. Move closer to the microphone or edit the transcript manually.',
      );
    }
    if (this.bestConfidence !== null && this.bestConfidence < 0.72) {
      warnings.push(
        `Low browser speech recognition confidence (${Math.round(this.bestConfidence * 100)}%). Review medical terms carefully.`,
      );
    }

    const audioBase64 = audioBlob.size > 0 ? await blobToBase64(audioBlob) : '';

    return {
      audioBase64,
      mimeType: mimeType.split(';')[0] || 'audio/webm',
      interimTranscript: this.latestTranscript,
      browserConfidence: this.bestConfidence,
      diagnostics: {
        peakLevel: this.peakLevel,
        averageLevel: avgLevel,
        ambientNoiseDetected,
        lowVolumeDetected,
        durationMs,
        warnings,
      },
    };
  }

  cancel(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {
        // Ignore
      }
      this.recognition = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore
      }
    }
    this.cleanupTracks();
  }

  private cleanupTracks(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.audioContext) {
      this.audioContext.close().catch(() => undefined);
      this.audioContext = null;
      this.analyser = null;
    }
    this.mediaRecorder = null;
  }
}

let activeAudioElement: HTMLAudioElement | null = null;

export function stopActiveSpeechPlayback(): void {
  if (activeAudioElement) {
    activeAudioElement.pause();
    activeAudioElement.currentTime = 0;
    activeAudioElement = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function getBrowserVoiceAvailability(language: LanguageCode): {
  supported: boolean;
  hasMatchingLanguageVoice: boolean;
  voiceCount: number;
} {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { supported: false, hasMatchingLanguageVoice: false, voiceCount: 0 };
  }
  const voices = window.speechSynthesis.getVoices();
  const targetPrefix = LANGUAGE_MAP[language]?.code ?? 'en';
  const match = voices.some((v) => v.lang.toLowerCase().startsWith(targetPrefix));
  return {
    supported: true,
    hasMatchingLanguageVoice: match,
    voiceCount: voices.length,
  };
}

export function playBase64WavAudio(
  base64Wav: string,
  rate = 1,
): Promise<void> {
  stopActiveSpeechPlayback();
  return new Promise((resolve, reject) => {
    const audio = new Audio(`data:audio/wav;base64,${base64Wav}`);
    audio.playbackRate = Math.min(1.4, Math.max(0.7, rate));
    activeAudioElement = audio;
    audio.onended = () => {
      activeAudioElement = null;
      resolve();
    };
    audio.onerror = () => {
      activeAudioElement = null;
      reject(new Error('Could not play generated WAV audio.'));
    };
    audio.play().catch((err) => {
      activeAudioElement = null;
      reject(err);
    });
  });
}

export function speakWithBrowserSynthesis(
  text: string,
  language: LanguageCode,
  rate = 0.95,
): Promise<{ usedFallbackVoice: boolean }> {
  stopActiveSpeechPlayback();
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      reject(new Error('Browser speech synthesis is not supported on this device.'));
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    const bcp47 = LANGUAGE_MAP[language]?.bcp47 ?? 'en-IN';
    utterance.lang = bcp47;
    utterance.rate = Math.min(1.3, Math.max(0.7, rate));

    const voices = window.speechSynthesis.getVoices();
    const exactVoice =
      voices.find((v) => v.lang.toLowerCase() === bcp47.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(language.toLowerCase()));

    let usedFallbackVoice = false;
    if (exactVoice) {
      utterance.voice = exactVoice;
    } else {
      usedFallbackVoice = true;
    }

    utterance.onend = () => resolve({ usedFallbackVoice });
    utterance.onerror = () => reject(new Error('Browser speech playback was interrupted.'));

    window.speechSynthesis.speak(utterance);
  });
}
