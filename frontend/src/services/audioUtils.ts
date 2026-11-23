import { Audio, AVPlaybackStatus } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';

export interface RecordingResult {
  uri: string;
  base64: string;
  mimeType: string;
  durationMs: number;
}

let currentRecording: Audio.Recording | null = null;

/**
 * Request microphone permission (must be called before first recording).
 */
export const requestMicPermission = async (): Promise<boolean> => {
  const { status } = await Audio.requestPermissionsAsync();
  return status === 'granted';
};

/**
 * Start capturing audio. Returns the recording object.
 * Max recording time enforced externally via timer.
 */
export const startRecording = async (): Promise<Audio.Recording> => {
  // Stop any in-progress recording first
  if (currentRecording) {
    await stopRecording();
  }

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
  });

  const { recording } = await Audio.Recording.createAsync(
    Audio.RecordingOptionsPresets.HIGH_QUALITY,
  );
  currentRecording = recording;
  return recording;
};

/**
 * Stop recording and return base64-encoded audio + URI.
 */
export const stopRecording = async (): Promise<RecordingResult | null> => {
  if (!currentRecording) return null;

  const rec = currentRecording;
  currentRecording = null;

  await rec.stopAndUnloadAsync();

  await Audio.setAudioModeAsync({ allowsRecordingIOS: false });

  const uri = rec.getURI();
  if (!uri) return null;

  // Duration from the last known status
  let durationMs = 0;
  try {
    const status = await rec.getStatusAsync();
    durationMs = (status as any).durationMillis ?? 0;
  } catch {
    durationMs = 0;
  }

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
  const tmpUri = (FileSystem.cacheDirectory ?? '') + 'tts_playback_' + Date.now() + '.wav';
  await FileSystem.writeAsStringAsync(tmpUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const { sound } = await Audio.Sound.createAsync(
    { uri: tmpUri },
    { shouldPlay: true },
  );

  sound.setOnPlaybackStatusUpdate((status: AVPlaybackStatus) => {
    if (status.isLoaded && status.didJustFinish) {
      sound.unloadAsync();
    }
  });
};

/**
 * Play a local asset URI (for predefined offline questions).
 */
export const playLocalAudio = async (assetUri: string | number): Promise<Audio.Sound> => {
  const { sound } = await Audio.Sound.createAsync(
    typeof assetUri === 'number' ? assetUri : { uri: assetUri },
    { shouldPlay: true },
  );
  sound.setOnPlaybackStatusUpdate((status: AVPlaybackStatus) => {
    if (status.isLoaded && status.didJustFinish) {
      sound.unloadAsync();
    }
  });
  return sound;
};
