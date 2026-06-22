import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Video,
  Youtube,
  CheckCircle2,
  Upload as UploadIcon,
  Loader2,
} from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { videoService } from '../services/videoService.js';

const GREEN = '#6F9F6B';

const steps = [
  {
    title: 'AI analyzes your video content',
    subtitle: 'Extracts key concepts and topics',
  },
  {
    title: 'Generate Comprehensive Summary',
    subtitle: 'Organize by topics and timestamps',
  },
  {
    title: 'Creates Interactive Quizzes',
    subtitle: 'Multiple choice questions to test knowledge',
  },
  {
    title: 'Generate Flashcards',
    subtitle: 'For quick review and memorization',
  },
];

function getVideoIdFromResponse(data) {
  if (!data || typeof data !== 'object') return null;
  return (
    data.video_id ??
    data.id ??
    data.video?.id ??
    data.data?.video_id ??
    null
  );
}

function isYoutubeUrlString(url) {
  const u = String(url ?? '').trim().toLowerCase();
  if (!u) return false;
  return u.includes('youtube.com') || u.includes('youtu.be');
}

export function VideoUploadPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  /** 'file' | 'youtube' — only one upload path active at a time */
  const [uploadMode, setUploadMode] = useState('file');
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const pickFile = (f) => {
    if (!f) return;
    if (!f.type.startsWith('video/')) {
      toast.error('Please choose a video file (MP4, MOV, AVI, MKV).');
      return;
    }
    const max = 500 * 1024 * 1024;
    if (f.size > max) {
      toast.error('File must be 500MB or smaller.');
      return;
    }
    setFile(f);
  };

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    pickFile(f);
  }, []);

  const handleFileSubmit = async (e) => {
    e.preventDefault();
    if (uploadMode !== 'file') return;
    const t = title.trim();
    if (!t) {
      toast.error('Please enter a title.');
      return;
    }
    if (!file) {
      toast.error('Please select a video file to upload.');
      return;
    }

    const formData = new FormData();
    formData.append('title', t);
    formData.append('file', file);

    setUploading(true);
    setProgress(0);
    try {
      const data = await videoService.upload(formData, (ev) => {
        if (!ev.total) return;
        setProgress(Math.round((ev.loaded / ev.total) * 100));
      });
      const vid = getVideoIdFromResponse(data);
      if (!vid) {
        toast.error('Upload succeeded but no video id was returned.');
        return;
      }
      toast.success('Video uploaded successfully');
      navigate(`/videos/${vid}`, { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Upload failed';
      toast.error(typeof msg === 'string' ? msg : 'Upload failed');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleYoutubeUpload = async () => {
    if (uploadMode !== 'youtube') return;
    const t = title.trim();
    if (!t) {
      toast.error('Please enter a title.');
      return;
    }
    const url = youtubeUrl.trim();
    if (!url) {
      toast.error('Please paste a YouTube URL.');
      return;
    }
    if (!isYoutubeUrlString(url)) {
      toast.error('Please enter a valid YouTube URL (youtube.com or youtu.be).');
      return;
    }

    setUploading(true);
    setProgress(0);
    try {
      const data = await videoService.uploadFromYoutube({ url, title: t });
      const vid = getVideoIdFromResponse(data);
      if (!vid) {
        toast.error('Download succeeded but no video id was returned.');
        return;
      }
      toast.success('Video ready');
      navigate(`/videos/${vid}`, { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'YouTube download failed';
      toast.error(typeof msg === 'string' ? msg : 'YouTube download failed');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const busy = uploading;
  const youtubePhase = uploadMode === 'youtube' && uploading;

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
      <DashboardTopNav />

      <main className="mx-auto max-w-[800px] px-4 py-10 sm:px-6 lg:px-8">
        <header className="mb-8 text-center sm:text-left">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Upload Lecture Video
          </h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Upload your lecture video and let AI generate summaries, quizzes, and flashcards
          </p>
        </header>

        <form onSubmit={handleFileSubmit} className="space-y-6">
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)] sm:p-8">
            <label htmlFor="video-title" className="block text-sm font-semibold text-slate-800">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              id="video-title"
              name="title"
              type="text"
              required={uploadMode === 'file'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Introduction to Machine Learning — Week 3"
              disabled={busy}
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 shadow-sm outline-none transition focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/25 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70"
            />

            <div className="mt-6 flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => {
                  setUploadMode('file');
                  setYoutubeUrl('');
                }}
                disabled={busy}
                className={[
                  'flex-1 rounded-lg py-2.5 text-sm font-semibold transition',
                  uploadMode === 'file'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900',
                  busy ? 'cursor-not-allowed opacity-60' : '',
                ].join(' ')}
              >
                Upload from computer
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadMode('youtube');
                  setFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                disabled={busy}
                className={[
                  'flex-1 rounded-lg py-2.5 text-sm font-semibold transition',
                  uploadMode === 'youtube'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900',
                  busy ? 'cursor-not-allowed opacity-60' : '',
                ].join(' ')}
              >
                <span className="inline-flex items-center justify-center gap-2">
                  <Youtube className="h-4 w-4 shrink-0 text-red-500" />
                  YouTube URL
                </span>
              </button>
            </div>

            {uploadMode === 'file' ? (
              <>
                <div
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragEnter={() => setDragOver(true)}
                  onDragLeave={() => setDragOver(false)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDrop={onDrop}
                  onClick={() => !busy && fileInputRef.current?.click()}
                  className={[
                    'mt-6 cursor-pointer rounded-2xl border-2 border-dashed px-6 py-12 text-center transition',
                    busy ? 'pointer-events-none opacity-60' : '',
                    dragOver ? 'border-[#6F9F6B] bg-emerald-50/50' : 'border-slate-200 bg-slate-50/80 hover:border-[#6F9F6B]/50',
                  ].join(' ')}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/mp4,video/quicktime,video/x-msvideo,video/x-matroska,.mp4,.mov,.avi,.mkv"
                    className="hidden"
                    disabled={busy}
                    onChange={(e) => pickFile(e.target.files?.[0])}
                  />
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#6F9F6B]/15">
                    <Video className="h-8 w-8 text-[#6F9F6B]" strokeWidth={2} />
                  </div>
                  <p className="mt-4 text-base font-semibold text-slate-900">Drag and drop your video here</p>
                  <p className="mt-1 text-sm text-slate-500">or choose a file from your device</p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                    disabled={busy}
                    className="mt-6 inline-flex items-center justify-center rounded-xl px-6 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
                    style={{ backgroundColor: GREEN }}
                  >
                    Select Video File
                  </button>
                  {file ? (
                    <p className="mt-4 truncate text-sm font-medium text-[#6F9F6B]">{file.name}</p>
                  ) : null}
                </div>

                <p className="mt-4 text-center text-xs text-slate-500">
                  Supported formats: MP4, MOV, AVI, MKV (Max 500MB)
                </p>

                {uploading && uploadMode === 'file' ? (
                  <div className="mt-6">
                    <div className="mb-2 flex items-center justify-between text-sm text-slate-600">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Uploading…
                      </span>
                      <span className="tabular-nums font-semibold">{progress}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${progress}%`, backgroundColor: GREEN }}
                      />
                    </div>
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={busy}
                  className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white shadow-md transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
                  style={{ backgroundColor: GREEN }}
                >
                  {uploading && uploadMode === 'file' ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Uploading…
                    </>
                  ) : (
                    <>
                      <UploadIcon className="h-4 w-4" />
                      Upload video
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <div className="mt-6">
                  <label htmlFor="youtube-url" className="block text-sm font-semibold text-slate-800">
                    <span className="inline-flex items-center gap-2">
                      <Youtube className="h-4 w-4 text-red-500" />
                      YouTube URL <span className="text-red-500">*</span>
                    </span>
                  </label>
                  <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-stretch">
                    <div className="relative min-w-0 flex-1">
                      <Youtube className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="youtube-url"
                        name="youtube_url"
                        type="url"
                        inputMode="url"
                        autoComplete="url"
                        value={youtubeUrl}
                        onChange={(e) => setYoutubeUrl(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=…"
                        disabled={busy}
                        className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm text-slate-900 shadow-sm outline-none transition focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/25 disabled:cursor-not-allowed disabled:bg-slate-50"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleYoutubeUpload}
                      disabled={busy}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60 sm:min-w-[200px]"
                      style={{ backgroundColor: GREEN }}
                    >
                      {youtubePhase ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Downloading…
                        </>
                      ) : (
                        <>
                          <Youtube className="h-4 w-4" />
                          Upload from YouTube
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Paste a link from youtube.com or youtu.be. The server will download and add it to your library.
                  </p>
                </div>

                {youtubePhase ? (
                  <div className="mt-6 rounded-xl border border-emerald-100 bg-emerald-50/80 px-4 py-4">
                    <p className="flex items-center gap-2 text-sm font-medium text-slate-800">
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#6F9F6B]" />
                      Downloading video from YouTube…
                    </p>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/80">
                      <div
                        className="h-full w-1/3 animate-pulse rounded-full"
                        style={{ backgroundColor: GREEN }}
                      />
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </form>

        <div className="mt-8 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-6 sm:p-8">
          <h2 className="text-lg font-bold text-slate-900">What happens next?</h2>
          <ul className="mt-6 space-y-5">
            {steps.map(({ title: st, subtitle }) => (
              <li key={st} className="flex gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#6F9F6B]/20">
                  <CheckCircle2 className="h-5 w-5 text-[#6F9F6B]" strokeWidth={2} />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">{st}</p>
                  <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
