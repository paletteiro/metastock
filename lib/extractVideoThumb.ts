import { Platform } from 'react-native';

/**
 * Extracts a single thumbnail frame from a video URI (used for history previews).
 * Returns null on web or if extraction fails.
 */
export async function extractVideoThumb(uri: string): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (!uri) return null;
  try {
    const VideoThumbnails = await import('expo-video-thumbnails');
    const { uri: thumbUri } = await VideoThumbnails.getThumbnailAsync(uri, {
      time: 1000,
      quality: 0.8,
    });
    return thumbUri;
  } catch {
    return null;
  }
}

/**
 * Extracts multiple frames from a video at spread-out timestamps.
 * Returns array of local file URIs. Returns [] on web or if extraction fails.
 * Used for multi-frame AI analysis.
 */
export async function extractVideoFrames(uri: string): Promise<string[]> {
  if (Platform.OS === 'web') return [];
  if (!uri) return [];

  // Timestamps in ms — spread across video; short videos may return fewer unique frames
  const timestamps = [500, 3000, 8000, 18000];
  const frames: string[] = [];

  try {
    const VideoThumbnails = await import('expo-video-thumbnails');
    for (const time of timestamps) {
      try {
        const { uri: thumbUri } = await VideoThumbnails.getThumbnailAsync(uri, {
          time,
          quality: 0.75,
        });
        // Skip duplicate frames (same URI = same timestamp was reused)
        if (!frames.includes(thumbUri)) {
          frames.push(thumbUri);
        }
      } catch {
        // Timestamp beyond video duration — stop trying further timestamps
        break;
      }
    }
  } catch {
    // expo-video-thumbnails unavailable
  }

  return frames;
}
