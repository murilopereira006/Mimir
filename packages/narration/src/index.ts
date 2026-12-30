/**
 * Contracts of narration (docs/architecture/narration-providers.md). Types only: no provider exists
 * yet, and nothing here depends on one. Producing audio, getting audio that exists and aligning it
 * with the text are three separate jobs.
 */

/** How finely audio can be followed in the text. `NONE` is a valid answer: nothing is estimated. */
export type AlignmentLevel = 'WORD' | 'SENTENCE' | 'PARAGRAPH' | 'CHAPTER' | 'NONE';

export interface NarrationCapabilities {
  offline: boolean;
  streaming: boolean;
  wordTimestamps: boolean;
  sentenceTimestamps: boolean;
  voiceSelection: boolean;
  speedControl: boolean;
  supportsSSML: boolean;
  requiresNetwork: boolean;
  requiresCredentials: boolean;
}

export interface Voice {
  id: string;
  name: string;
  language: string;
}

/**
 * A passage in the text of the book (offsets of the content map) with what is spoken for it, which
 * normalization may have changed. Marks and positions always refer to the original offsets.
 */
export interface TextSegment {
  id: string;
  section: number;
  start: number;
  end: number;
  spoken: string;
}

/** A measured time span. Estimates are not represented. */
export interface TimedSegment {
  segmentId: string;
  startMs: number;
  endMs: number;
  words?: readonly { start: number; end: number; startMs: number; endMs: number }[];
}

export interface Alignment {
  level: AlignmentLevel;
  segments: readonly TimedSegment[];
}

export interface NarrationPermissions {
  offline: boolean;
  /** Whether the text may be sent to a service outside the user's own devices and servers. */
  externalProcessing: boolean;
}

/** A piece of audio by reference: whole files are not carried through memory. */
export interface NarrationAudio {
  audioId: string;
  /** Path or URL in the storage that holds it. */
  file: string;
  format: string;
  durationMs: number;
  sampleRate: number;
  language: string;
  /** `recorded` covers human narration and imported audiobooks, which no provider synthesized. */
  origin:
    | { kind: 'synthesized'; providerId: string; model: string; modelVersion: string; voiceId: string }
    | { kind: 'recorded'; source: string };
  permissions: NarrationPermissions;
}

export interface SynthesisRequest {
  editionId: string;
  language: string;
  voiceId: string;
  segments: readonly TextSegment[];
}

export interface SynthesisResult {
  audio: NarrationAudio;
  /** Absent when the provider gives no timestamps; an AlignmentProvider may supply them. */
  alignment?: Alignment;
}

export interface SpeechSynthesisProvider {
  readonly id: string;
  readonly capabilities: NarrationCapabilities;
  listVoices(): Promise<readonly Voice[]>;
  synthesize(request: SynthesisRequest, signal?: AbortSignal): Promise<SynthesisResult>;
}

/** Audio that can be played, whether it was generated or already existed. */
export interface AudioSourceProvider {
  readonly id: string;
  audioFor(editionId: string, section: number, signal?: AbortSignal): Promise<readonly NarrationAudio[]>;
  open(audioId: string, signal?: AbortSignal): Promise<Blob | null>;
}

export interface AlignmentProvider {
  readonly id: string;
  align(audio: NarrationAudio, segments: readonly TextSegment[], signal?: AbortSignal): Promise<Alignment>;
}
