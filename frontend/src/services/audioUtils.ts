import {
  AudioModule,
  createAudioPlayer,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  setIsAudioActiveAsync,
  RecordingPresets,
} from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';

export interface RecordingResult {
  uri: string;
  base64: string;
  mimeType: string;
  durationMs: number;
}

let currentRecorder: any = null;
let currentPlayer: any = null;
let currentCancelFn: (() => void) | null = null;
let isStartingRecording = false;

/**
 * Configure Android/iOS audio session cleanly for loud speaker playback
 * (explicitly bypasses silent mode and earpiece routing after recording).
 */
const ensurePlaybackAudioMode = async (): Promise<void> => {
  try {
    await setIsAudioActiveAsync(true);
  } catch {}
  try {
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
      interruptionMode: 'doNotMix',
    });
  } catch {}
};

/**
 * Stop and natively release any currently active AudioPlayer so ExoPlayer
 * does not leak hardware AudioTrack / MediaSession instances across turns.
 */
const releaseCurrentPlayer = (): void => {
  if (currentCancelFn) {
    const cancel = currentCancelFn;
    currentCancelFn = null;
    try { cancel(); } catch {}
  }
  if (currentPlayer) {
    const p = currentPlayer;
    currentPlayer = null;
    try { p.pause(); } catch {}
    try { p.remove(); } catch {}
  }
};

/**
 * Wait for player completion/error while keeping a strong JS reference
 * so Hermes does not garbage-collect the SharedObject mid-playback.
 */
const awaitPlayback = (player: any, onFinally?: () => void): Promise<void> => {
  return new Promise<void>((resolve, reject) => {
    let settled = false;
    let subscription: { remove?: () => void } | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const cleanup = (err?: Error) => {
      if (settled) return;
      settled = true;
      if (timeoutId) clearTimeout(timeoutId);
      if (currentCancelFn === cancelHandler) {
        currentCancelFn = null;
      }
      try { subscription?.remove?.(); } catch {}
      if (currentPlayer === player) {
        currentPlayer = null;
        try { player.pause(); } catch {}
        try { player.remove(); } catch {}
      }
      onFinally?.();
      if (err) reject(err);
      else resolve();
    };

    const cancelHandler = () => cleanup();
    currentCancelFn = cancelHandler;

    try {
      subscription = player.addListener?.('playbackStatusUpdate', (status: any) => {
        if (status?.error) {
          cleanup(new Error(String(status.error)));
        } else if (status?.didJustFinish) {
          cleanup();
        }
      });
    } catch {}

    // Fallback ceiling in case OS drops completion event
    timeoutId = setTimeout(() => cleanup(), 30000);

    try {
      player.volume = 1.0;
      player.muted = false;
      player.play();
    } catch (err: any) {
      cleanup(err instanceof Error ? err : new Error(String(err)));
    }
  });
};

/**
 * Request microphone permission (must be called before first recording).
 */
export const requestMicPermission = async (): Promise<boolean> => {
  try {
    const { status } = await requestRecordingPermissionsAsync();
    return status === 'granted';
  } catch (err) {
    console.warn('Microphone permission request error:', err);
    return false;
  }
};

/**
 * Stop any active audio playback immediately (e.g. when closing modal sheets).
 */
export const stopAudio = (): void => {
  releaseCurrentPlayer();
};

/**
 * Start capturing audio. Returns the recorder instance.
 * Max recording time enforced externally via timer.
 */
export const startRecording = async (): Promise<any> => {
  if (isStartingRecording) return currentRecorder;
  isStartingRecording = true;

  try {
    releaseCurrentPlayer();

    if (currentRecorder) {
      await stopRecording();
    }

    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
      shouldRouteThroughEarpiece: false,
      interruptionMode: 'doNotMix',
    });

    const recorder = new AudioModule.AudioRecorder(RecordingPresets.HIGH_QUALITY);
    await recorder.prepareToRecordAsync();
    recorder.record();
    currentRecorder = recorder;
    return recorder;
  } finally {
    isStartingRecording = false;
  }
};

/**
 * Stop recording and return base64-encoded audio + URI.
 */
export const stopRecording = async (): Promise<RecordingResult | null> => {
  if (!currentRecorder) return null;

  const rec = currentRecorder;
  currentRecorder = null;

  try {
    await rec.stop();
  } catch {}

  await ensurePlaybackAudioMode();

  const uri = rec.uri;
  if (!uri) return null;

  const durationMs = Math.round((rec.currentTime || 0) * 1000);

  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return {
    uri,
    base64,
    mimeType: 'audio/m4a',
    durationMs,
  };
};

/**
 * Play audio from a base64-encoded string.
 * Used to play TTS output returned by the backend (auto-play and Replay Tamil).
 */
export const playBase64Audio = async (base64: string, mimeType: string = 'audio/wav'): Promise<void> => {
  const cleanBase64 = (base64 || '')
    .replace(/^data:audio\/[^;]+;base64,/i, '')
    .replace(/\s+/g, '');
  if (!cleanBase64) {
    throw new Error('No audio data available for playback.');
  }

  releaseCurrentPlayer();
  await ensurePlaybackAudioMode();

  const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!dir) {
    throw new Error('Device cache directory unavailable for audio playback.');
  }

  const ext = mimeType.includes('mp3') || mimeType.includes('mpeg') ? 'mp3' : 'wav';
  const tmpUri = `${dir}tts_playback_${Date.now()}.${ext}`;
  await FileSystem.writeAsStringAsync(tmpUri, cleanBase64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const player = createAudioPlayer({ uri: tmpUri }, { updateInterval: 200 });
  currentPlayer = player;

  await awaitPlayback(player, () => {
    FileSystem.deleteAsync(tmpUri, { idempotent: true }).catch(() => {});
  });
};

/**
 * Play a local asset URI (for predefined offline questions).
 */
export const playLocalAudio = async (assetUri: string | number): Promise<void> => {
  try {
    releaseCurrentPlayer();
    await ensurePlaybackAudioMode();

    const player = createAudioPlayer(assetUri, { updateInterval: 200, downloadFirst: true });
    currentPlayer = player;
    await awaitPlayback(player);
  } catch (err) {
    console.warn('playLocalAudio error:', err);
  }
};
