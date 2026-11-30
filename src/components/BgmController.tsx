import React, { useEffect, useRef, useState } from 'react';
import { Audio, getRemotionEnvironment, staticFile } from 'remotion';
import { VideoInputProps } from '../schemas/videoSchema';
import { TimelineSyncResult } from '../engine/timelineSync';
import {
  getAudioMasterFileName,
  synthesizeCupAudioByMode,
} from '../engine/foleyEngine';

const TYPING_AUDIO_DEBOUNCE_MS = 380;

export const BgmController: React.FC<{
  videoProps: VideoInputProps;
  sync: TimelineSyncResult;
}> = ({ videoProps, sync }) => {
  const { isRendering } = getRemotionEnvironment();
  const audioMode = videoProps.bgm?.audioMode ?? 'PIVOT_ACCENT';
  const foleyStyle = videoProps.bgm?.foleyPivotStyle ?? 'AUTO';
  const trackFile = videoProps.bgm?.trackFile?.trim() || '';
  const trackStartSec = Math.max(0, videoProps.bgm?.trackStartSec ?? 0);
  const trackGainDb = Number.isFinite(videoProps.bgm?.trackGainDb)
    ? Number(videoProps.bgm?.trackGainDb)
    : -18;
  const trackMode = videoProps.bgm?.trackMode ?? 'MIX';
  const skipBrowserFoley = !isRendering && Boolean(trackFile) && trackMode === 'ONLY';
  const segmentsKey = videoProps.segments.join('\n');
  const cupKey = `${videoProps.id}::${audioMode}::${foleyStyle}`;

  const [liveBrowserAudioUrl, setLiveBrowserAudioUrl] = useState<string | null>(
    null
  );
  const activeUrlRef = useRef<string | null>(null);
  const prevCupKeyRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (
      isRendering ||
      skipBrowserFoley ||
      audioMode === 'TIKTOK_SILENT' ||
      typeof window === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }
      setLiveBrowserAudioUrl(null);
      prevCupKeyRef.current = cupKey;
      return;
    }

    const cupOrModeChanged = prevCupKeyRef.current !== cupKey;
    prevCupKeyRef.current = cupKey;
    const delayMs = cupOrModeChanged ? 0 : TYPING_AUDIO_DEBOUNCE_MS;

    const timer = window.setTimeout(() => {
      const { wavBytes } = synthesizeCupAudioByMode(videoProps, sync);
      const blob = new Blob([wavBytes.buffer as ArrayBuffer], {
        type: 'audio/wav',
      });
      const nextUrl = URL.createObjectURL(blob);
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
      }
      activeUrlRef.current = nextUrl;
      setLiveBrowserAudioUrl(nextUrl);
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
    // Chỉ phụ thuộc các trường ảnh hưởng PCM thực tế; không chạy lại khi đổi Visual DNA / slider đồ họa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isRendering,
    skipBrowserFoley,
    cupKey,
    audioMode,
    foleyStyle,
    videoProps.title,
    videoProps.pivotWord,
    videoProps.themeId,
    videoProps.motion?.pacingMode,
    segmentsKey,
    sync.pivotFrame,
    sync.durationInFrames,
    sync.fps,
  ]);

  const audioSrc = isRendering
    ? staticFile(`audio/${getAudioMasterFileName(videoProps.id, audioMode)}`)
    : skipBrowserFoley
      ? null
      : liveBrowserAudioUrl;

  const browserMusicSrc =
    !isRendering && trackFile
      ? `/api/nhac-nen/file/${encodeURIComponent(trackFile)}`
      : null;

  if (!audioSrc && !browserMusicSrc) return null;

  const gainLinear = Math.min(2, Math.pow(10, trackGainDb / 20));
  const fadeInFrames = Math.max(1, Math.round(0.4 * sync.fps));
  const fadeOutFrames = Math.max(1, Math.round(1.2 * sync.fps));
  const startFromFrame = Math.max(0, Math.round(trackStartSec * sync.fps));

  return (
    <>
      {audioSrc && <Audio src={audioSrc} volume={1} />}
      {browserMusicSrc && (
        <Audio
          src={browserMusicSrc}
          startFrom={startFromFrame}
          volume={(f) => {
            const fadeIn = Math.min(1, f / fadeInFrames);
            const rem = Math.max(0, sync.durationInFrames - 1 - f);
            const fadeOut = Math.min(1, rem / fadeOutFrames);
            return Math.max(0, Math.min(1, gainLinear * fadeIn * fadeOut));
          }}
        />
      )}
    </>
  );
};
