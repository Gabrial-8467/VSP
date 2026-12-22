import axios from 'axios';
import { RefreshCw, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, getApiErrorMessage } from '../lib/api';
import type { UploadSessionResponse, VideoStatusResponse } from '../types/api';
import { StatusBadge } from './StatusBadge';

interface VideoUploadModalProps {
  contentId?: string;
  episodeId?: string;
  title: string;
  onClose: () => void;
}

const ALLOWED_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/x-matroska',
]);

export function VideoUploadModal({
  contentId,
  episodeId,
  title,
  onClose,
}: VideoUploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<
    'IDLE' | 'UPLOADING' | 'POLLING' | 'DONE' | 'ERROR'
  >('IDLE');
  const [assetStatus, setAssetStatus] = useState<VideoStatusResponse | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (phase !== 'POLLING' || !assetStatus?.id) return;

    const timer = window.setInterval(async () => {
      try {
        const res = await api.get(`/videos/${assetStatus.id}/status`);
        const status = (res.data?.data ?? res.data) as VideoStatusResponse;
        setAssetStatus(status);
        if (status.status === 'READY' || status.status === 'FAILED') {
          setPhase('DONE');
          window.clearInterval(timer);
        }
      } catch (err) {
        setError(getApiErrorMessage(err));
        setPhase('ERROR');
        window.clearInterval(timer);
      }
    }, 3000);

    return () => window.clearInterval(timer);
  }, [phase, assetStatus?.id]);

  const handleUpload = async () => {
    if (!file) return;
    if (!ALLOWED_TYPES.has(file.type)) {
      setError('Unsupported file type. Please select an MP4, MOV, or MKV.');
      return;
    }

    setError(null);
    setProgress(0);
    setPhase('UPLOADING');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const sessionRes = await api.post('/videos/upload-sessions', {
        ...(contentId ? { contentId } : {}),
        ...(episodeId ? { episodeId } : {}),
        fileName: file.name,
        mimeType: file.type,
        expectedSizeBytes: file.size,
      });
      const session = (sessionRes.data?.data ??
        sessionRes.data) as UploadSessionResponse;

      await axios.put(session.uploadUrl, file, {
        headers: { 'Content-Type': file.type },
        signal: controller.signal,
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      });

      if (session.uploadUrl.includes('/local-upload/')) {
        setAssetStatus({ id: session.videoAssetId, status: 'READY' });
        setPhase('DONE');
      } else {
        const sid =
          session.sessionId ??
          (session as unknown as { id?: string }).id ??
          '';
        await api.post(`/videos/upload-sessions/${sid}/complete`);
        setAssetStatus({ id: session.videoAssetId, status: 'PROCESSING' });
        setPhase('POLLING');
      }
    } catch (err) {
      if (axios.isCancel(err)) return;
      setError(getApiErrorMessage(err));
      setPhase('ERROR');
    }
  };

  const handleRetry = async () => {
    if (!assetStatus?.id) return;
    setError(null);
    try {
      await api.post(`/videos/${assetStatus.id}/retry`);
      setAssetStatus({ ...assetStatus, status: 'PROCESSING' });
      setPhase('POLLING');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">Upload Video</h2>
            <p className="text-xs text-zinc-400">{title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
            {error}
          </div>
        )}

        {phase === 'IDLE' || phase === 'ERROR' ? (
          <div className="space-y-4">
            <input
              type="file"
              accept="video/mp4,video/quicktime,video/x-matroska"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2.5 text-sm text-zinc-300 file:mr-4 file:rounded-md file:border-0 file:bg-zinc-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-zinc-100 hover:file:bg-zinc-700"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!file}
                onClick={handleUpload}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                Start Upload
              </button>
            </div>
          </div>
        ) : phase === 'UPLOADING' ? (
          <div className="space-y-3">
            <div className="flex justify-between text-xs text-zinc-400">
              <span>Uploading to storage...</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full bg-red-600 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 p-4">
              <span className="text-sm text-zinc-300">Transcoding Status</span>
              <StatusBadge status={assetStatus?.status ?? 'PROCESSING'} />
            </div>
            {assetStatus?.status === 'FAILED' && (
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500"
              >
                <RefreshCw className="h-4 w-4" />
                Retry Processing
              </button>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-100 hover:bg-zinc-700"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
