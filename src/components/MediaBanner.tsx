import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Upload, Link2, Volume2, VolumeX, VideoOff} from 'lucide-react';
import type {MediaSettings, VideoSourceType} from '../types/pos';
import {resolveVideoSource} from '../utils/videoSource';
import {MotionPresetVisual} from './MotionPresetVisual';

interface MediaBannerProps {
  media: MediaSettings;
  uploadedVideoUrl: string | null;
  compact?: boolean;
  onOpenStudio?: () => void;
  onFallbackPreset?: () => void;
}

export const MediaBanner: React.FC<MediaBannerProps> = ({
  media,
  uploadedVideoUrl,
  compact = false,
  onOpenStudio,
  onFallbackPreset,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(media.autoplay);
  const [isMuted, setIsMuted] = useState<boolean>(media.muted);
  const [videoError, setVideoError] = useState<boolean>(false);
  const [videoErrorReason, setVideoErrorReason] = useState<string>(
    'ไม่สามารถเล่นวิดีโอจากแหล่งนี้ได้',
  );
  const [rotationIndex, setRotationIndex] = useState<number>(0);

  const configuredSources = useMemo<VideoSourceType[]>(() => {
    return Array.isArray(media.rotationSources) && media.rotationSources.length > 0
      ? media.rotationSources
      : (['preset'] as VideoSourceType[]);
  }, [media.rotationSources]);

  const playableSources = useMemo<VideoSourceType[]>(() => {
    return configuredSources.filter((src) => {
      if (src === 'preset') return true;
      if (src === 'uploaded') return Boolean(uploadedVideoUrl);
      if (src === 'url') return Boolean(media.videoUrl.trim());
      return false;
    });
  }, [configuredSources, uploadedVideoUrl, media.videoUrl]);

  const playableKey = playableSources.join('|');
  const isRotationActive = media.rotationEnabled && playableSources.length > 1;

  useEffect(() => {
    if (!media.rotationEnabled) {
      setRotationIndex(0);
      return;
    }
    if (playableSources.length === 0) {
      setRotationIndex(0);
      return;
    }
    const idx = playableSources.indexOf(media.sourceType);
    if (idx >= 0) {
      setRotationIndex(idx);
    } else {
      setRotationIndex((prev) => prev % playableSources.length);
    }
  }, [media.rotationEnabled, media.sourceType, playableKey, playableSources]);

  useEffect(() => {
    if (!isRotationActive || !isPlaying) return;
    const intervalMs = Math.max(3, Number(media.rotationIntervalSec) || 10) * 1000;
    const timer = window.setInterval(() => {
      setRotationIndex((prev) => (prev + 1) % playableSources.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isRotationActive, isPlaying, media.rotationIntervalSec, playableSources.length]);

  const effectiveSourceType: VideoSourceType = media.rotationEnabled
    ? playableSources.length > 0
      ? playableSources[rotationIndex % playableSources.length]
      : configuredSources[0] ?? 'preset'
    : media.sourceType;

  const rawVideoUrl =
    effectiveSourceType === 'uploaded'
      ? uploadedVideoUrl
      : effectiveSourceType === 'url'
        ? media.videoUrl.trim() || null
        : null;

  const resolvedSource = useMemo(() => {
    const isUploadedGif =
      effectiveSourceType === 'uploaded' &&
      /\.(gif|webp|png|jpe?g)$/i.test(media.uploadedVideoName || '');
    if (isUploadedGif && rawVideoUrl) {
      return {kind: 'image' as const, src: rawVideoUrl};
    }
    return resolveVideoSource(rawVideoUrl, {
      autoplay: media.autoplay,
      muted: media.muted,
      loop: isRotationActive ? true : media.loop,
    });
  }, [
    effectiveSourceType,
    media.uploadedVideoName,
    rawVideoUrl,
    media.autoplay,
    media.muted,
    media.loop,
    isRotationActive,
  ]);

  const activeVideoSrc = resolvedSource?.kind === 'video' ? resolvedSource.src : null;
  const activeImageSrc = resolvedSource?.kind === 'image' ? resolvedSource.src : null;
  const activeIframeSrc = resolvedSource?.kind === 'iframe' ? resolvedSource.embedUrl : null;
  const unsupportedReason =
    resolvedSource?.kind === 'unsupported' ? resolvedSource.reason : null;

  useEffect(() => {
    if (unsupportedReason) {
      setVideoError(true);
      setVideoErrorReason(unsupportedReason);
    } else {
      setVideoError(false);
      setVideoErrorReason('ไม่สามารถเล่นวิดีโอจากแหล่งนี้ได้');
    }
  }, [
    activeVideoSrc,
    activeImageSrc,
    activeIframeSrc,
    unsupportedReason,
    effectiveSourceType,
    media.presetId,
  ]);

  useEffect(() => {
    setIsPlaying(media.autoplay);
  }, [
    media.autoplay,
    media.sourceType,
    media.presetId,
    activeVideoSrc,
    activeImageSrc,
    activeIframeSrc,
    effectiveSourceType,
  ]);

  useEffect(() => {
    setIsMuted(media.muted);
  }, [media.muted]);

  const attemptVideoPlay = useCallback((vid: HTMLVideoElement, desiredMuted: boolean) => {
    vid.muted = desiredMuted;
    const playPromise = vid.play();
    if (playPromise !== undefined) {
      playPromise.catch((err: unknown) => {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'AbortError') return;
        if (name === 'NotAllowedError' && !vid.muted) {
          vid.defaultMuted = true;
          vid.muted = true;
          vid.setAttribute('muted', '');
          setIsMuted(true);
          vid.play().catch(() => setIsPlaying(false));
          return;
        }
        setIsPlaying(false);
      });
    }
  }, []);

  const attachVideoRef = useCallback(
    (el: HTMLVideoElement | null) => {
      videoRef.current = el;
      if (el) {
        el.defaultMuted = isMuted;
        el.muted = isMuted;
        if (isMuted) {
          el.setAttribute('muted', '');
        } else {
          el.removeAttribute('muted');
        }
        el.setAttribute('playsinline', '');
        el.setAttribute('webkit-playsinline', '');
      }
    },
    [isMuted],
  );

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !activeVideoSrc) return;
    vid.muted = isMuted;
    if (isPlaying) {
      if (vid.paused && vid.readyState >= 2) {
        attemptVideoPlay(vid, isMuted);
      }
    } else if (!vid.paused) {
      vid.pause();
    }
  }, [activeVideoSrc, isPlaying, isMuted, attemptVideoPlay]);

  useEffect(() => {
    if (!videoError || !isRotationActive || !isPlaying) return;
    const skipTimer = window.setTimeout(() => {
      setRotationIndex((prev) => (prev + 1) % playableSources.length);
    }, 1800);
    return () => window.clearTimeout(skipTimer);
  }, [videoError, isRotationActive, isPlaying, playableSources.length]);

  const handleVideoElementError = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const code = e.currentTarget.error?.code;
    if (code === 2) {
      setVideoErrorReason('โหลดวิดีโอจากลิงก์ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตหรือสิทธิ์แชร์');
    } else if (code === 3) {
      setVideoErrorReason('ถอดรหัสวิดีโอไม่ได้ แนะนำใช้ไฟล์ MP4 (H.264) หรือ WebM');
    } else if (code === 4) {
      setVideoErrorReason(
        'รูปแบบไฟล์หรือลิงก์นี้ไม่รองรับ (แนะนำไฟล์ MP4/WebM หรือลิงก์ YouTube / Google Drive)',
      );
    } else {
      setVideoErrorReason('ไม่สามารถเล่นวิดีโอจากแหล่งนี้ได้');
    }
    setVideoError(true);
  };

  const togglePlay = () => {
    const next = !isPlaying;
    setIsPlaying(next);
    const vid = videoRef.current;
    if (vid && activeVideoSrc) {
      if (next) {
        attemptVideoPlay(vid, isMuted);
      } else {
        vid.pause();
      }
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    const vid = videoRef.current;
    if (vid) {
      vid.defaultMuted = nextMuted;
      vid.muted = nextMuted;
    }
  };

  const marqueeSpeedClass =
    media.marqueeSpeed === 'slow'
      ? 'animate-marquee-slow'
      : media.marqueeSpeed === 'fast'
        ? 'animate-marquee-fast'
        : 'animate-marquee-medium';

  const marqueeBgClass =
    media.marqueeTheme === 'orange'
      ? 'bg-[#00883D] text-white'
      : media.marqueeTheme === 'dark'
        ? 'bg-[#1A1D1F] text-white'
        : 'bg-[#00B14F] text-white';

  const renderMarqueeBar = (positionClass = '') => {
    if (!media.marqueeEnabled || !media.marqueeText.trim()) return null;
    const text = media.marqueeText.trim();

    return (
      <div
        className={`w-full overflow-hidden py-1.5 px-3 select-none ${marqueeBgClass} ${positionClass}`}
        aria-live="off"
      >
        {media.marqueeStyle === 'scroll' ? (
          <div
            className={`flex w-max whitespace-nowrap will-change-transform ${
              isPlaying ? marqueeSpeedClass : ''
            }`}
          >
            <span className="font-display text-xs sm:text-sm font-medium tracking-wide pr-12">
              {text}
            </span>
            <span
              className="font-display text-xs sm:text-sm font-medium tracking-wide pr-12"
              aria-hidden="true"
            >
              {text}
            </span>
          </div>
        ) : media.marqueeStyle === 'fade' ? (
          <div
            className={`text-center font-display text-xs sm:text-sm font-medium truncate ${
              isPlaying ? 'animate-fade-cycle' : ''
            }`}
          >
            {text}
          </div>
        ) : (
          <div className="text-center font-display text-xs sm:text-sm font-medium truncate">
            {text}
          </div>
        )}
      </div>
    );
  };

  const isMissingUploadedFile = effectiveSourceType === 'uploaded' && !uploadedVideoUrl;
  const isMissingVideoUrl = effectiveSourceType === 'url' && !media.videoUrl.trim();

  return (
    <div className="w-full rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-xs">
      {media.marqueePosition === 'top' && renderMarqueeBar()}

      <div
        className={`relative w-full overflow-hidden bg-slate-900 ${
          compact ? 'aspect-[21/9] min-h-[155px]' : 'aspect-[16/8.2] min-h-[168px]'
        }`}
      >
        {activeIframeSrc ? (
          <iframe
            key={activeIframeSrc}
            src={activeIframeSrc}
            title="วิดีโอแนะนำร้าน"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            className="w-full h-full border-0"
          />
        ) : activeImageSrc && !videoError ? (
          <img
            src={activeImageSrc}
            alt="ภาพเคลื่อนไหวแบนเนอร์"
            onError={() => {
              setVideoErrorReason('ไม่สามารถโหลดไฟล์ภาพเคลื่อนไหวจากแหล่งนี้ได้');
              setVideoError(true);
            }}
            onClick={togglePlay}
            className="w-full h-full object-cover cursor-pointer"
          />
        ) : activeVideoSrc && !videoError ? (
          <>
            <video
              ref={attachVideoRef}
              key={activeVideoSrc}
              src={activeVideoSrc}
              loop={isRotationActive ? true : media.loop}
              muted={isMuted}
              playsInline
              preload="auto"
              autoPlay={media.autoplay}
              onLoadedData={(e) => {
                if (isPlaying && e.currentTarget.paused) {
                  attemptVideoPlay(e.currentTarget, isMuted);
                }
              }}
              onCanPlay={(e) => {
                if (isPlaying && e.currentTarget.paused) {
                  attemptVideoPlay(e.currentTarget, isMuted);
                }
              }}
              onError={handleVideoElementError}
              onEnded={() => {
                if (isRotationActive) {
                  setRotationIndex((prev) => (prev + 1) % playableSources.length);
                }
              }}
              onClick={togglePlay}
              className="w-full h-full object-cover cursor-pointer"
            />
            {!isPlaying && (
              <div className="pointer-events-none absolute bottom-2.5 left-3 z-20 px-2.5 py-1 rounded-lg bg-black/55 text-white text-[11px] font-display font-medium backdrop-blur-xs">
                แตะที่วิดีโอเพื่อเล่น
              </div>
            )}
            {media.marqueePosition === 'overlay' && media.marqueeEnabled && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
            )}
          </>
        ) : videoError && effectiveSourceType !== 'preset' ? (
          <div className="w-full h-full bg-gradient-to-br from-[#007A37] to-[#00B14F] flex items-center justify-center px-4 py-4">
            <div className="flex items-start gap-3 text-slate-700 bg-white/95 px-4 py-3 rounded-xl border border-slate-200 max-w-md shadow-sm">
              <VideoOff className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <div className="text-left space-y-1.5">
                <p className="text-xs font-bold text-slate-900">{videoErrorReason}</p>
                <div className="flex flex-wrap items-center gap-3">
                  {onOpenStudio && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenStudio();
                      }}
                      className="text-xs text-[#00883D] font-bold underline cursor-pointer"
                    >
                      แก้ไขไฟล์หรือลิงก์ในหน้า วิดีโอ
                    </button>
                  )}
                  {onFallbackPreset && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onFallbackPreset();
                      }}
                      className="text-xs text-[#00883D] font-bold underline cursor-pointer"
                    >
                      สลับใช้ภาพเคลื่อนไหวสำเร็จรูป
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : isMissingUploadedFile || isMissingVideoUrl ? (
          <div className="w-full h-full bg-gradient-to-br from-[#006830] to-[#00B14F] flex items-center justify-center px-4 py-4">
            <div className="flex items-center gap-3 bg-white/95 px-4 py-3 rounded-xl border border-slate-200 max-w-md shadow-sm">
              {isMissingUploadedFile ? (
                <Upload className="w-5 h-5 text-[#00B14F] shrink-0" />
              ) : (
                <Link2 className="w-5 h-5 text-[#00B14F] shrink-0" />
              )}
              <div className="text-left">
                <p className="text-xs font-bold text-slate-900">
                  {isMissingUploadedFile
                    ? 'ยังไม่ได้เลือกไฟล์วิดีโอในเครื่อง'
                    : 'ยังไม่ได้วางลิงก์วิดีโอ URL'}
                </p>
                <div className="flex flex-wrap items-center gap-3 mt-1">
                  {onOpenStudio && (
                    <button
                      type="button"
                      onClick={onOpenStudio}
                      className="text-xs text-[#00883D] font-bold underline cursor-pointer"
                    >
                      ไปที่หน้าตั้งค่าวิดีโอ
                    </button>
                  )}
                  {onFallbackPreset && (
                    <button
                      type="button"
                      onClick={onFallbackPreset}
                      className="text-xs text-[#00883D] font-bold underline cursor-pointer"
                    >
                      ใช้ภาพเคลื่อนไหวสำเร็จรูป
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            role="button"
            tabIndex={0}
            aria-label={isPlaying ? 'แตะเพื่อหยุดเล่น' : 'แตะเพื่อเล่น'}
            onClick={togglePlay}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                togglePlay();
              }
            }}
            className="w-full h-full cursor-pointer"
          >
            <MotionPresetVisual
              presetId={media.presetId}
              isPlaying={isPlaying}
              size="banner"
            />
          </div>
        )}

        {activeVideoSrc && !videoError && (
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'เปิดเสียงวิดีโอ' : 'ปิดเสียงวิดีโอ'}
            className="absolute z-20 bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center backdrop-blur-xs transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        )}

        {media.marqueePosition === 'overlay' &&
          renderMarqueeBar('absolute bottom-0 inset-x-0 z-10')}
      </div>

      {media.marqueePosition === 'bottom' && renderMarqueeBar()}
    </div>
  );
};
