import {
  AudioModule,
  createAudioPlayer,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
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
 * Start capturing audio. Returns the recorder instance.
 * Max recording time enforced externally via timer.
 */
export const startRecording = async (): Promise<any> => {
  // Stop any in-progress recording first
  if (currentRecorder) {
    await stopRecording();
  }

  await setAudioModeAsync({
    allowsRecording: true,
    playsInSilentMode: true,
  });

  const recorder = new AudioModule.AudioRecorder(RecordingPresets.HIGH_QUALITY);
  await recorder.prepareToRecordAsync();
  recorder.record();
  currentRecorder = recorder;
  return recorder;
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

  try {
    await setAudioModeAsync({ allowsRecording: false });
  } catch {}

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
 * Used to play TTS output returned by the backend.
 */
export const playBase64Audio = async (base64: string, _mimeType: string = 'audio/wav'): Promise<void> => {
  try {
    if (currentPlayer) {
      try { currentPlayer.pause(); } catch {}
      currentPlayer = null;
    }

    const tmpUri = (FileSystem.cacheDirectory ?? '') + 'tts_playback_' + Date.now() + '.wav';
    await FileSystem.writeAsStringAsync(tmpUri, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const player = createAudioPlayer({ uri: tmpUri });
    currentPlayer = player;
    player.play();
  } catch (err) {
    console.warn('playBase64Audio error:', err);
  }
};

/**
 * Play a local asset URI (for predefined offline questions).
 */
export const playLocalAudio = async (assetUri: string | number): Promise<any> => {
  try {
    if (currentPlayer) {
      try { currentPlayer.pause(); } catch {}
      currentPlayer = null;
    }

    const player = createAudioPlayer(assetUri);
    currentPlayer = player;
    player.play();
    return player;
  } catch (err) {
    console.warn('playLocalAudio error:', err);
    return null;
  }
};
