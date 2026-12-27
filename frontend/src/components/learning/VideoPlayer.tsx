'use client';

import { safeHref } from '@/lib/safeUrl';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface VideoPlayerProps {
  src: string;
  provider: 'mux' | 'cloudflare' | 'youtube' | 'vimeo' | 'self';
  poster?: string;
  duration: number;
  currentTime: number;
  onTimeUpdate: (time: number) => void;
  onProgress: (progress: number) => void;
  onComplete: () => void;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  quality?: string;
  qualities?: string[];
  onQualityChange?: (quality: string) => void;
  captions?: Array<{ language: string; src: string; label: string }>;
  selectedCaption?: string;
  onCaptionChange?: (caption: string | null) => void;
  isFullscreen?: boolean;
  onFullscreenChange?: (fullscreen: boolean) => void;
  className?: string;
}

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function VideoPlayer({
  src,
  provider,
  poster,
  duration,
  currentTime,
  onTimeUpdate,
  onProgress,
  onComplete,
  playbackRate,
  onPlaybackRateChange,
  quality,
  qualities = [],
  onQualityChange,
  captions = [],
  selectedCaption,
  onCaptionChange,
  isFullscreen = false,
  onFullscreenChange,
  className = '',
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [buffered, setBuffered] = useState(0);
  const controlsTimeoutRef = useRef<NodeJS.Timeout>();

  // Format time helper
  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Handle video events
  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      onProgress((videoRef.current.currentTime / videoRef.current.duration) * 100);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const time = videoRef.current.currentTime;
      onTimeUpdate(time);
      onProgress((time / videoRef.current.duration) * 100);
    }
  };

  const handleProgress = () => {
    if (videoRef.current && videoRef.current.buffered.length > 0) {
      const bufferedEnd = videoRef.current.buffered.end(videoRef.current.buffered.length - 1);
      setBuffered((bufferedEnd / videoRef.current.duration) * 100);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    onComplete();
  };

  const handlePlay = () => setIsPlaying(true);
  const handlePause = () => setIsPlaying(false);

  const handleSeek = (e: React.MouseEvent<HTMLInputElement>) => {
    const time = parseFloat(e.currentTarget.value);
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      onTimeUpdate(time);
    }
  };

  const handleVolumeChange = (e: React.MouseEvent<HTMLInputElement>) => {
    const vol = parseFloat(e.currentTarget.value);
    setVolume(vol);
    setIsMuted(vol === 0);
    if (videoRef.current) {
      videoRef.current.volume = vol;
      videoRef.current.muted = vol === 0;
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
    }
  };

  const toggleFullscreen = () => {
    onFullscreenChange?.(!isFullscreen);
  };

  const handlePlaybackRateChange = (rate: number) => {
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
    onPlaybackRateChange(rate);
  };

  const handleQualityChange = (q: string) => {
    onQualityChange?.(q);
  };

  const handleCaptionChange = (caption: string | null) => {
    onCaptionChange?.(caption);
  };

  // Auto-hide controls
  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) setShowControls(false);
    }, 3000);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!videoRef.current) return;

      switch (e.key) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
          break;
        case 'ArrowRight':
          e.preventDefault();
          videoRef.current.currentTime = Math.min(videoRef.current.duration, videoRef.current.currentTime + 10);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setVolume(Math.min(1, volume + 0.1));
          break;
        case 'ArrowDown':
          e.preventDefault();
          setVolume(Math.max(0, volume - 0.1));
          break;
        case 'm':
          e.preventDefault();
          toggleMute();
          break;
        case 'f':
          e.preventDefault();
          toggleFullscreen();
          break;
        case '0':
        case '1':
        case '2':
        case '3':
        case '4':
        case '5':
        case '6':
        case '7':
        case '8':
        case '9':
          if (videoRef.current.duration) {
            videoRef.current.currentTime = (parseInt(e.key) / 10) * videoRef.current.duration;
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, volume, isFullscreen]);

  // Sync currentTime prop
  useEffect(() => {
    if (videoRef.current && Math.abs(videoRef.current.currentTime - currentTime) > 1) {
      videoRef.current.currentTime = currentTime;
    }
  }, [currentTime]);

  // Sync playbackRate prop
  useEffect(() => {
    if (videoRef.current && videoRef.current.playbackRate !== playbackRate) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Generate playback URL based on provider
  const getPlaybackUrl = () => {
    switch (provider) {
      case 'mux':
        return `https://stream.mux.com/${encodeURIComponent(src)}.m3u8`;
      case 'cloudflare':
        const accountId = process.env.NEXT_PUBLIC_CLOUDFLARE_ACCOUNT_ID || '';
        return `https://customer-${accountId}.cloudflarestream.com/${encodeURIComponent(src)}/manifest/video.m3u8`;
      case 'youtube':
        return `https://www.youtube.com/embed/${encodeURIComponent(src)}`;
      case 'vimeo':
        return `https://player.vimeo.com/video/${encodeURIComponent(src)}`;
      default:
        // Only http(s)/relative media URLs: a javascript: URL in an iframe/video src would run in our origin.
        return safeHref(src);
    }
  };

  const playbackUrl = getPlaybackUrl();

  return (
    <div
      ref={containerRef}
      className={`relative w-full aspect-video bg-black rounded-xl overflow-hidden ${isFullscreen ? 'fixed top-0 left-0 right-0 bottom-0 z-50 rounded-none' : ''} ${className}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => isPlaying && setShowControls(false)}
    >
      {/* Video Element */}
      {provider === 'self' || provider === 'mux' || provider === 'cloudflare' ? (
        <video
          ref={videoRef}
          src={playbackUrl}
          poster={poster}
          playsInline
          onLoadedMetadata={handleLoadedMetadata}
          onTimeUpdate={handleTimeUpdate}
          onProgress={handleProgress}
          onEnded={handleEnded}
          onPlay={handlePlay}
          onPause={handlePause}
          onWaiting={() => setShowControls(true)}
          className="w-full h-full object-contain"
          crossOrigin="anonymous"
        >
          {captions.map((caption) => (
            <track
              key={caption.language}
              kind="captions"
              src={caption.src}
              srcLang={caption.language}
              label={caption.label}
              default={caption.language === selectedCaption}
            />
          ))}
        </video>
      ) : provider === 'youtube' ? (
        <iframe
          src={`${playbackUrl}?enablejsapi=1&playsinline=1`}
          title="Video player"
          className="w-full h-full"
          frameBorder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <iframe
          src={`${playbackUrl}?autoplay=0`}
          title="Video player"
          className="w-full h-full"
          frameBorder="0"
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
        />
      )}

      {/* Buffered Progress */}
      <div
        className="absolute bottom-14 left-0 right-0 h-1 bg-white/20 pointer-events-none"
        aria-hidden="true"
      >
        <div
          className="h-full bg-white/50"
          style={{ width: `${buffered}%` }}
        />
      </div>

      {/* Progress Bar */}
      <div className="absolute bottom-14 left-4 right-4 h-2" style={{ zIndex: 10 }}>
        <input
          type="range"
          min={0}
          max={100}
          value={(currentTime / duration) * 100 || 0}
          onChange={handleSeek}
          className="w-full h-2 appearance-none bg-transparent cursor-pointer"
          style={{
            background: `linear-gradient(to right, var(--color-primary-500) ${(currentTime / duration) * 100 || 0}%, transparent ${(currentTime / duration) * 100 || 0}%)`,
          }}
          aria-label="Video progress"
        />
      </div>

      {/* Controls */}
      {showControls && (
        <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/90 to-transparent transition-opacity duration-300">
          <div className="flex items-center gap-4">
            {/* Play/Pause */}
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/20"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                </svg>
              ) : (
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </Button>

            {/* Time */}
            <div className="flex items-center gap-1 text-sm text-white font-mono min-w-[120px]">
              <span>{formatTime(currentTime)}</span>
              <span className="text-white/50">/</span>
              <span>{formatTime(duration)}</span>
            </div>

            {/* Volume */}
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/20"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? (
                  <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
                  </svg>
                ) : volume < 0.5 ? (
                  <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M18.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
                  </svg>
                ) : (
                  <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71z" />
                  </svg>
                )}
              </Button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="w-20 h-1 appearance-none bg-white/30 rounded-full cursor-pointer accent-primary-500"
                aria-label="Volume"
              />
            </div>

            {/* Settings */}
            <div className="relative ml-auto">
              <Button
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/20"
                onClick={() => setShowSettings(!showSettings)}
                aria-label="Settings"
                aria-expanded={showSettings}
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </Button>

              {showSettings && (
                <div className="absolute bottom-full right-0 mb-2 bg-slate-900/95 rounded-lg border border-slate-700 p-2 min-w-[180px] shadow-xl animate-in">
                  {/* Playback Speed */}
                  <div className="px-3 py-2">
                    <p className="text-xs font-medium text-slate-400 mb-2">Playback Speed</p>
                    <div className="flex flex-wrap gap-1">
                      {PLAYBACK_RATES.map((rate) => (
                        <button
                          key={rate}
                          onClick={() => handlePlaybackRateChange(rate)}
                          className={`px-2 py-1 rounded text-xs transition-colors ${
                            playbackRate === rate
                              ? 'bg-primary-600 text-white'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quality */}
                  {qualities.length > 0 && (
                    <div className="border-t border-slate-700 px-3 py-2">
                      <p className="text-xs font-medium text-slate-400 mb-2">Quality</p>
                      <div className="flex flex-col gap-1">
                        {qualities.map((q) => (
                          <button
                            key={q}
                            onClick={() => handleQualityChange(q)}
                            className={`px-2 py-1 rounded text-xs text-left transition-colors ${
                              quality === q
                                ? 'bg-primary-600 text-white'
                                : 'text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {q}
                          </button>
                        ))}
                        <button
                          onClick={() => handleQualityChange('auto')}
                          className={`px-2 py-1 rounded text-xs text-left transition-colors ${
                            quality === 'auto' || !quality
                              ? 'bg-primary-600 text-white'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          Auto
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Captions */}
                  {captions.length > 0 && (
                    <div className="border-t border-slate-700 px-3 py-2">
                      <p className="text-xs font-medium text-slate-400 mb-2">Captions</p>
                      <div className="flex flex-col gap-1">
                        <button
                          onClick={() => handleCaptionChange(null)}
                          className={`px-2 py-1 rounded text-xs text-left transition-colors ${
                            !selectedCaption
                              ? 'bg-primary-600 text-white'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          Off
                        </button>
                        {captions.map((caption) => (
                          <button
                            key={caption.language}
                            onClick={() => handleCaptionChange(caption.language)}
                            className={`px-2 py-1 rounded text-xs text-left transition-colors ${
                              selectedCaption === caption.language
                                ? 'bg-primary-600 text-white'
                                : 'text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {caption.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Fullscreen */}
                  <div className="border-t border-slate-700 px-3 py-2">
                    <button
                      onClick={toggleFullscreen}
                      className="w-full px-2 py-1 rounded text-xs text-left text-slate-300 hover:bg-slate-800 transition-colors"
                    >
                      {isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Fullscreen Button */}
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/20"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {isFullscreen ? (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4-4l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
              ) : (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4-4l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {!showControls && isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
          <div className="animate-spin h-12 w-12 border-4 border-primary-500 border-t-transparent rounded-full" />
        </div>
      )}
    </div>
  );
}