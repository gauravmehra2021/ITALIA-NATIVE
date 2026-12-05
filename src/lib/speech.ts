import Tts from 'react-native-tts';
import { mediaUrl } from './media';

/**
 * Italian pronunciation, same rules as the website (ITALIA-STUDENT/src/lib/speech.ts):
 * a recorded file (audioUrl) plays when a teacher uploaded one; otherwise the phone's Italian voice reads the text.
 * Only one sound plays at a time; starting a new one ends the previous one.
 */

type Pending = { resolve: () => void; utteranceId?: string | number; isFile: boolean };
let pending: Pending | null = null;
let ttsReady: Promise<boolean> | null = null;
let italianAvailable = true;

function settle(p: Pending | null) {
  if (p && pending === p) {
    pending = null;
    p.resolve();
  }
}

function onTtsEvent(event: { utteranceId?: string | number }) {
  if (pending && !pending.isFile && (event?.utteranceId === undefined || event.utteranceId === pending.utteranceId)) settle(pending);
}

function initTts(): Promise<boolean> {
  ttsReady ??= (async () => {
    try {
      await Tts.getInitStatus();
      try {
        await Tts.setDefaultLanguage('it-IT');
      } catch {
        italianAvailable = false;
      }
      Tts.addEventListener('tts-finish', onTtsEvent);
      Tts.addEventListener('tts-cancel', onTtsEvent);
      Tts.addEventListener('tts-error', onTtsEvent);
      return true;
    } catch {
      italianAvailable = false;
      return false;
    }
  })();
  return ttsReady;
}

/** Whether the phone has an Italian voice (known after the first attempt to speak). */
export const hasItalianVoice = () => italianAvailable;

// ── Recorded files play through the hidden player in AudioHost. ──
type AudioListener = (url: string | null, rate: number) => void;
let audioListener: AudioListener | null = null;
export function registerAudioHost(listener: AudioListener | null) {
  audioListener = listener;
}
/** Called by AudioHost when the file ended or failed. */
export function audioFinished() {
  if (pending?.isFile) settle(pending);
}

export function stopSpeaking() {
  const previous = pending;
  pending = null;
  previous?.resolve();
  if (ttsReady) Tts.stop().catch(() => undefined);
  if (previous?.isFile) audioListener?.(null, 1);
}

export async function speak(text: string, opts: { audioUrl?: string | null; slow?: boolean } = {}): Promise<void> {
  stopSpeaking();
  const file = mediaUrl(opts.audioUrl);
  if (file && audioListener) {
    return new Promise(resolve => {
      pending = { resolve, isFile: true };
      audioListener!(file, opts.slow ? 0.75 : 1);
    });
  }
  if (!text || !(await initTts())) return;
  // Speak only the Italian: drop dashes and ellipses used in the written form.
  const clean = text.replace(/[–—…]/g, ' ').replace(/\s+/g, ' ').trim();
  return new Promise(resolve => {
    const mine: Pending = { resolve, isFile: false };
    pending = mine;
    Tts.setDefaultRate(opts.slow ? 0.3 : 0.45).catch(() => undefined);
    try {
      mine.utteranceId = Tts.speak(clean);
    } catch {
      settle(mine);
    }
    // Some engines never report the end: never leave a caller waiting forever.
    setTimeout(() => settle(mine), 2500 + clean.length * 160);
  });
}
