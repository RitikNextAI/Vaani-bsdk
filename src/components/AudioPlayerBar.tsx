import { Download, Loader2, Pause, Play, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { GeneratedAudioClip } from "../types/vaani";
import { convertAudioUrlToMp3Blob, triggerBlobDownload } from "../utils/audioExport";

interface AudioPlayerBarProps {
  clip: GeneratedAudioClip;
  autoPlay?: boolean;
}

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function AudioPlayerBar({ clip, autoPlay = true }: AudioPlayerBarProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [encodingMp3, setEncodingMp3] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    setCurrentTime(0);
    setDuration(0);
    audio.load();

    if (autoPlay) {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
    } else {
      setIsPlaying(false);
    }
  }, [clip.audioUrl, autoPlay]);

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    const nextTime = Number(e.target.value);
    if (audio && Number.isFinite(nextTime)) {
      audio.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  const baseFileName = `${clip.voiceName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${clip.language.toLowerCase()}-${clip.emotion.toLowerCase()}`;

  const handleDownloadWav = () => {
    triggerBlobDownload(clip.audioUrl, `${baseFileName}.wav`);
  };

  const handleDownloadMp3 = async () => {
    if (encodingMp3) return;
    setEncodingMp3(true);
    try {
      const mp3Blob = await convertAudioUrlToMp3Blob(clip.audioUrl);
      triggerBlobDownload(mp3Blob, `${baseFileName}.mp3`);
    } finally {
      setEncodingMp3(false);
    }
  };

  return (
    <div className="border-t border-slate-200 pt-4">
      <audio
        ref={audioRef}
        src={clip.audioUrl}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => setIsPlaying(false)}
      />

      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
          <Volume2 className="h-3.5 w-3.5 text-violet-600 shrink-0" />
          <span className="text-slate-900 font-semibold truncate">
            {clip.voiceName}
          </span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">{clip.language}</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">{clip.emotion}</span>
        </div>

        <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
          {formatSeconds(currentTime)} / {formatSeconds(duration)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
        <button
          type="button"
          onClick={togglePlayback}
          aria-label={isPlaying ? "Pause synthesized audio" : "Play synthesized audio"}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors duration-150 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
        >
          {isPlaying ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="h-4 w-4 fill-current ml-0.5" />
          )}
        </button>

        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.05}
          value={currentTime}
          onChange={handleSeek}
          aria-label="Seek audio playback"
          className="h-1.5 flex-1 min-w-[120px] cursor-pointer appearance-none rounded-full bg-slate-200 accent-violet-600"
        />

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadWav}
            aria-label="Download WAV audio"
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
          >
            <Download className="h-3.5 w-3.5 text-violet-600" />
            <span>WAV</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadMp3}
            disabled={encodingMp3}
            aria-label="Download MP3 audio"
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
          >
            {encodingMp3 ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-600" />
            ) : (
              <Download className="h-3.5 w-3.5 text-violet-600" />
            )}
            <span>MP3</span>
          </button>
        </div>
      </div>
    </div>
  );
}
