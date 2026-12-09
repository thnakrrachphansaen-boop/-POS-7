import React, {useRef, useState} from 'react';
import {Check, Clock, Film, Link2, Repeat, Sparkles, Trash2, Type, Upload} from 'lucide-react';
import type {
  MarqueePosition,
  MarqueeSpeed,
  MarqueeStyle,
  MarqueeTheme,
  MediaSettings,
  VideoSourceType,
} from '../types/pos';
import {resolveVideoSource} from '../utils/videoSource';
import {MediaBanner} from './MediaBanner';
import {getMotionPresetMeta, MOTION_PRESETS, MotionPresetVisual} from './MotionPresetVisual';

interface VideoStudioViewProps {
  media: MediaSettings;
  uploadedVideoUrl: string | null;
  onUpdateMedia: (next: MediaSettings) => void;
  onUploadVideo: (file: File) => Promise<void>;
  onRemoveUploadedVideo: () => Promise<void>;
  onOpenUrlPlayer?: () => void;
}

const SAMPLE_MARQUEE_TEXTS = [
  'สะดวก ง่าย จ่ายได้ทุกช่องทาง · รองรับเงินสด QR พร้อมเพย์ และแบ่งจ่ายผสม · ขอบคุณที่ใช้บริการ',
  'สแกนจ่าย PromptPay รวดเร็วทันใจ ไม่มีขั้นต่ำ · เดินทางปลอดภัยทุกเส้นทาง',
  'ยินดีต้อนรับ · กรุณาตรวจสอบยอดชำระก่อนสแกนจ่ายทุกครั้ง ขอบคุณที่ใช้บริการครับ',
];

export const VideoStudioView: React.FC<VideoStudioViewProps> = ({
  media,
  uploadedVideoUrl,
  onUpdateMedia,
  onUploadVideo,
  onRemoveUploadedVideo,
  onOpenUrlPlayer,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const urlInlineInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [expandedEditor, setExpandedEditor] = useState<'preset' | 'url' | null>(null);

  const update = <K extends keyof MediaSettings>(key: K, val: MediaSettings[K]) => {
    onUpdateMedia({...media, [key]: val});
  };

  const activeRotationSources =
    Array.isArray(media.rotationSources) && media.rotationSources.length > 0
      ? media.rotationSources
      : (['preset'] as VideoSourceType[]);

  const toggleRotationSource = (source: VideoSourceType) => {
    const exists = activeRotationSources.includes(source);
    if (exists) {
      if (activeRotationSources.length <= 1) return;
      const next = activeRotationSources.filter((s) => s !== source);
      onUpdateMedia({
        ...media,
        rotationSources: next,
        sourceType: media.sourceType === source ? next[0] : media.sourceType,
      });
      return;
    }
    const order: VideoSourceType[] = ['preset', 'uploaded', 'url'];
    const next = order.filter((s) => s === source || activeRotationSources.includes(s));
    update('rotationSources', next);
  };

  const isSourceReady = (source: VideoSourceType): boolean => {
    if (source === 'preset') return true;
    if (source === 'uploaded') return Boolean(uploadedVideoUrl);
    if (source === 'url') return Boolean(media.videoUrl.trim());
    return false;
  };

  const readyRotationCount = activeRotationSources.filter(isSourceReady).length;
  const missingCheckedLabels = activeRotationSources
    .filter((s) => !isSourceReady(s))
    .map((s) => (s === 'uploaded' ? 'อัปโหลดไฟล์ VDO' : 'ใส่ลิงก์วิดีโอ URL'));

  const urlInspection = media.videoUrl.trim()
    ? resolveVideoSource(media.videoUrl, {
        autoplay: media.autoplay,
        muted: media.muted,
        loop: media.loop,
      })
    : null;

  const urlFeedback = !urlInspection
    ? null
    : urlInspection.kind === 'unsupported'
      ? {ok: false, text: urlInspection.reason}
      : urlInspection.kind === 'iframe'
        ? {
            ok: true,
            text: `ตรวจพบลิงก์ ${
              urlInspection.provider === 'youtube'
                ? 'YouTube'
                : urlInspection.provider === 'gdrive'
                  ? 'Google Drive'
                  : urlInspection.provider === 'facebook'
                    ? 'Facebook'
                    : urlInspection.provider === 'tiktok'
                      ? 'TikTok'
                      : urlInspection.provider === 'instagram'
                        ? 'Instagram'
                        : urlInspection.provider === 'vimeo'
                          ? 'Vimeo'
                          : urlInspection.provider === 'dailymotion'
                            ? 'Dailymotion'
                            : 'Streamable'
            } — พร้อมเล่นในกรอบหน้าจอ`,
          }
        : urlInspection.kind === 'image'
          ? {ok: true, text: 'ตรวจพบลิงก์ภาพเคลื่อนไหว — พร้อมแสดงผล'}
          : {ok: true, text: 'ตรวจพบลิงก์วิดีโอโดยตรง — พร้อมเล่น'};

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      await onUploadVideo(file);
    } catch {
      setUploadError('ไม่สามารถบันทึกไฟล์วิดีโอได้ กรุณาลองไฟล์ MP4 หรือ WebM ขนาดเล็กลง');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRotationAction = (source: VideoSourceType) => {
    if (source === 'uploaded') {
      fileInputRef.current?.click();
      return;
    }
    if (source === 'url') {
      setExpandedEditor((prev) => (prev === 'url' ? null : 'url'));
      window.setTimeout(() => {
        urlInlineInputRef.current?.focus();
      }, 40);
      return;
    }
    setExpandedEditor((prev) => (prev === 'preset' ? null : 'preset'));
  };

  const handleUrlChange = (nextUrl: string) => {
    const trimmed = nextUrl.trim();
    const prevSources = activeRotationSources;
    const nextSources: VideoSourceType[] =
      trimmed && !prevSources.includes('url')
        ? (['preset', 'uploaded', 'url'] as VideoSourceType[]).filter(
            (s) => s === 'url' || prevSources.includes(s),
          )
        : prevSources;
    onUpdateMedia({
      ...media,
      videoUrl: nextUrl,
      rotationSources: nextSources,
      sourceType: trimmed ? 'url' : media.sourceType,
    });
  };

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,video/*,image/gif,image/webp"
        onChange={handleFileSelected}
        className="hidden"
      />
      <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-20">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-[#1A1D1F]">
              ตัวอย่างการแสดงผลหน้าคิดเงิน
            </h2>
            <span className="text-xs text-slate-500">อัปเดตทันทีแบบเรียลไทม์</span>
          </div>

          <MediaBanner
            media={media}
            uploadedVideoUrl={uploadedVideoUrl}
            onFallbackPreset={() => update('sourceType', 'preset')}
          />

          <div className="grid grid-cols-3 gap-2 pt-2">
            <button
              type="button"
              onClick={() => update('autoplay', !media.autoplay)}
              className={`h-10 rounded-xl border text-xs font-display font-semibold cursor-pointer transition-colors ${
                media.autoplay
                  ? 'bg-[#EAFBF1] border-[#00B14F]/40 text-[#00883D]'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              เล่นอัตโนมัติ: {media.autoplay ? 'เปิด' : 'ปิด'}
            </button>
            <button
              type="button"
              onClick={() => update('loop', !media.loop)}
              className={`h-10 rounded-xl border text-xs font-display font-semibold cursor-pointer transition-colors ${
                media.loop
                  ? 'bg-[#EAFBF1] border-[#00B14F]/40 text-[#00883D]'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              เล่นวนซ้ำ: {media.loop ? 'เปิด' : 'ปิด'}
            </button>
            <button
              type="button"
              onClick={() => update('muted', !media.muted)}
              className={`h-10 rounded-xl border text-xs font-display font-semibold cursor-pointer transition-colors ${
                media.muted
                  ? 'bg-slate-100 border-slate-200 text-slate-700'
                  : 'bg-[#EAFBF1] border-[#00B14F]/40 text-[#00883D]'
              }`}
            >
              เสียง VDO: {media.muted ? 'ปิดเสียง' : 'เปิดเสียง'}
            </button>
          </div>
        </div>
      </div>

      <div className="lg:col-span-6 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Film className="w-5 h-5 text-[#00B14F]" />
            <h3 className="font-display font-bold text-base text-[#1A1D1F]">
              1. ตั้งค่าวิดีโอ / แบนเนอร์เคลื่อนไหว
            </h3>
          </div>

          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => update('sourceType', 'preset')}
              className={`py-2 px-2 rounded-lg text-xs font-display font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                media.sourceType === 'preset'
                  ? 'bg-white text-[#00883D] shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#00B14F]" />
              <span>ภาพเคลื่อนไหวสำเร็จรูป</span>
            </button>
            <button
              type="button"
              onClick={() => update('sourceType', 'uploaded')}
              className={`py-2 px-2 rounded-lg text-xs font-display font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                media.sourceType === 'uploaded'
                  ? 'bg-white text-[#00883D] shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <Upload className="w-3.5 h-3.5 text-[#00883D]" />
              <span>อัปโหลดไฟล์ VDO</span>
            </button>
            <button
              type="button"
              onClick={() => update('sourceType', 'url')}
              className={`py-2 px-2 rounded-lg text-xs font-display font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                media.sourceType === 'url'
                  ? 'bg-white text-[#00883D] shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <Link2 className="w-3.5 h-3.5 text-slate-600" />
              <span>ลิงก์วิดีโอ URL</span>
            </button>
          </div>

          {media.sourceType === 'preset' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>เลือกรูปแบบภาพเคลื่อนไหวสำเร็จรูป</span>
                <span className="font-mono-tabular">{MOTION_PRESETS.length} รูปแบบ</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {MOTION_PRESETS.map((preset) => {
                  const isSelected = media.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => update('presetId', preset.id)}
                      className={`group rounded-2xl border p-2 text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#00B14F] ring-2 ring-[#00B14F]/20 bg-[#EAFBF1]/60'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-full h-20 rounded-xl overflow-hidden mb-2">
                        <MotionPresetVisual
                          presetId={preset.id}
                          isPlaying={true}
                          size="thumb"
                        />
                      </div>
                      <div className="flex items-start justify-between gap-2 px-1">
                        <div className="min-w-0">
                          <p className="font-display font-bold text-xs text-[#1A1D1F] truncate">
                            {preset.title}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                            {preset.desc}
                          </p>
                        </div>
                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-[#00B14F] text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[2.8]" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {media.sourceType === 'uploaded' && (
            <div className="space-y-3">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-6 px-4 rounded-2xl border-2 border-dashed border-[#00B14F]/40 bg-[#EAFBF1]/60 hover:bg-[#EAFBF1] transition-colors flex flex-col items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-7 h-7 text-[#00B14F]" />
                <span className="font-display font-bold text-sm text-[#1A1D1F]">
                  {uploading ? 'กำลังบันทึกวิดีโอ...' : 'เลือกไฟล์ VDO จากเครื่อง (MP4 / WebM / MOV)'}
                </span>
                <span className="text-xs text-slate-500">
                  บันทึกถาวรในเบราว์เซอร์ เปิดใช้งานได้แม้ไม่มีอินเทอร์เน็ต
                </span>
              </button>

              {uploadError && (
                <p className="text-xs text-rose-600 font-medium">{uploadError}</p>
              )}

              {uploadedVideoUrl && (
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1A1D1F] truncate">
                      ไฟล์ปัจจุบัน: {media.uploadedVideoName || 'วิดีโอที่อัปโหลด'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onRemoveUploadedVideo}
                    className="text-xs font-semibold text-rose-600 hover:underline flex items-center gap-1 shrink-0 ml-3 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ลบไฟล์</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {media.sourceType === 'url' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                วางลิงก์วิดีโอ (.mp4 / .webm) หรือลิงก์ YouTube / Google Drive / Facebook / Vimeo
              </label>
              <input
                type="url"
                value={media.videoUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder="เช่น https://youtu.be/... หรือ https://example.com/video.mp4"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:border-[#00B14F] focus:outline-none"
              />
              {urlFeedback && (
                <p
                  className={`text-xs font-medium ${
                    urlFeedback.ok ? 'text-[#00883D]' : 'text-rose-600'
                  }`}
                >
                  {urlFeedback.text}
                </p>
              )}
              {onOpenUrlPlayer && (
                <button
                  type="button"
                  onClick={onOpenUrlPlayer}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EAFBF1] hover:bg-[#d7f7e4] text-xs font-display font-bold text-[#00883D] cursor-pointer transition-colors"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>เปิดในเครื่องเล่นวิดีโอ URL (PLAY / ปรับเสียง / เต็มจอ)</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Repeat className="w-5 h-5 text-[#00B14F] shrink-0" />
              <div className="min-w-0">
                <h3 className="font-display font-bold text-base text-[#1A1D1F] truncate">
                  2. ตั้งเวลาสลับแสดงผลอัตโนมัติ
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  สลับเล่นภาพเคลื่อนไหวสำเร็จรูป · ไฟล์ VDO · ลิงก์ URL
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={media.rotationEnabled}
              onClick={() => update('rotationEnabled', !media.rotationEnabled)}
              className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                media.rotationEnabled ? 'bg-[#00B14F]' : 'bg-slate-300'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  media.rotationEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                เลือกรายการที่ต้องการให้สลับเล่น
              </label>
              <div className="space-y-2">
                {(
                  [
                    {
                      id: 'preset',
                      label: 'ภาพเคลื่อนไหวสำเร็จรูป',
                      statusText: `พร้อมใช้งาน · ${getMotionPresetMeta(media.presetId).title}`,
                      icon: Sparkles,
                    },
                    {
                      id: 'uploaded',
                      label: 'อัปโหลดไฟล์ VDO',
                      statusText: uploadedVideoUrl
                        ? `พร้อมใช้งาน · ${media.uploadedVideoName || 'ไฟล์ในเครื่อง'}`
                        : 'ยังไม่ได้อัปโหลดไฟล์ VDO',
                      icon: Upload,
                    },
                    {
                      id: 'url',
                      label: 'ลิงก์วิดีโอ URL',
                      statusText: media.videoUrl.trim()
                        ? 'พร้อมใช้งาน · เชื่อมต่อลิงก์แล้ว'
                        : 'ยังไม่ได้ใส่ลิงก์วิดีโอ URL',
                      icon: Link2,
                    },
                  ] as {
                    id: VideoSourceType;
                    label: string;
                    statusText: string;
                    icon: React.ComponentType<{className?: string}>;
                  }[]
                ).map((item) => {
                  const Icon = item.icon;
                  const checked = activeRotationSources.includes(item.id);
                  const ready = isSourceReady(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border px-3.5 py-2.5 space-y-2.5 transition-colors ${
                        checked
                          ? 'border-[#00B14F]/45 bg-[#EAFBF1]/50'
                          : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggleRotationSource(item.id)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              checked
                                ? 'bg-[#00B14F] border-[#00B14F] text-white'
                                : 'bg-white border-slate-300'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                          </span>
                          <Icon className="w-4 h-4 text-[#00883D] shrink-0" />
                          <div className="min-w-0">
                            <p className="font-display font-bold text-xs text-[#1A1D1F] truncate">
                              {item.label}
                            </p>
                            <p
                              className={`text-[11px] truncate ${
                                !checked
                                  ? 'text-slate-400'
                                  : ready
                                    ? 'text-[#00883D]'
                                    : 'text-amber-700'
                              }`}
                            >
                              {item.id === 'uploaded' && uploading
                                ? 'กำลังบันทึกไฟล์วิดีโอ...'
                                : !checked
                                  ? 'ไม่ได้เลือกในรายการสลับ'
                                  : item.statusText}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.id === 'uploaded' && uploadedVideoUrl && (
                            <button
                              type="button"
                              onClick={onRemoveUploadedVideo}
                              aria-label="ลบไฟล์วิดีโอ"
                              className="h-8 px-2 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={item.id === 'uploaded' && uploading}
                            onClick={() => handleRotationAction(item.id)}
                            className="h-8 px-3 rounded-lg bg-white border border-slate-200 hover:border-[#00B14F]/50 hover:bg-[#EAFBF1] text-[11px] font-display font-bold text-[#00883D] shrink-0 cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            {item.id === 'uploaded'
                              ? uploading
                                ? 'กำลังอัปโหลด...'
                                : ready
                                  ? 'เปลี่ยนไฟล์'
                                  : 'เพิ่มเลย'
                              : item.id === 'url'
                                ? expandedEditor === 'url'
                                  ? 'ซ่อน'
                                  : ready
                                    ? 'แก้ไข'
                                    : 'เพิ่มเลย'
                                : expandedEditor === 'preset'
                                  ? 'ซ่อน'
                                  : 'เปลี่ยนลาย'}
                          </button>
                        </div>
                      </div>

                      {item.id === 'uploaded' && uploadError && (
                        <p className="text-[11px] text-rose-600 font-medium pl-8">{uploadError}</p>
                      )}

                      {item.id === 'preset' && expandedEditor === 'preset' && (
                        <div className="pt-1 border-t border-slate-200/70 grid grid-cols-2 gap-1.5">
                          {MOTION_PRESETS.map((preset) => {
                            const active = media.presetId === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => update('presetId', preset.id)}
                                className={`px-2.5 py-2 rounded-lg border text-left text-[11px] font-display font-semibold truncate cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-[#00B14F] border-[#00B14F] text-white'
                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                {preset.title}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {item.id === 'url' && expandedEditor === 'url' && (
                        <div className="pt-1 border-t border-slate-200/70 space-y-2">
                          <input
                            ref={urlInlineInputRef}
                            type="url"
                            value={media.videoUrl}
                            onChange={(e) => handleUrlChange(e.target.value)}
                            placeholder="วางลิงก์ YouTube, Google Drive, Facebook, Vimeo หรือ .mp4"
                            className="w-full h-10 px-3 rounded-lg bg-white border border-slate-300 text-xs focus:border-[#00B14F] focus:outline-none"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[11px] ${
                                urlFeedback
                                  ? urlFeedback.ok
                                    ? 'text-[#00883D] font-medium'
                                    : 'text-rose-600 font-medium'
                                  : 'text-slate-500'
                              }`}
                            >
                              {urlFeedback
                                ? urlFeedback.text
                                : 'รองรับ YouTube, Google Drive, Facebook, Vimeo, Dropbox และ .mp4/.webm'}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {media.videoUrl.trim() && (
                                <button
                                  type="button"
                                  onClick={() => handleUrlChange('')}
                                  className="px-2.5 py-1 rounded-md border border-rose-200 bg-white hover:bg-rose-50 text-[11px] font-semibold text-rose-600 cursor-pointer"
                                >
                                  ล้างลิงก์
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setExpandedEditor(null)}
                                className="px-2.5 py-1 rounded-md bg-[#00B14F] text-white text-[11px] font-display font-semibold cursor-pointer"
                              >
                                เสร็จสิ้น
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-1">
              <div className="flex items-center justify-between mb-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Clock className="w-3.5 h-3.5 text-[#00B14F]" />
                  <span>ระยะเวลาสลับแต่ละรายการ</span>
                </label>
                <span className="text-xs font-mono-tabular font-bold text-[#00883D]">
                  {media.rotationIntervalSec || 10} วินาที
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5 mb-2.5">
                {[5, 10, 15, 30, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => update('rotationIntervalSec', sec)}
                    className={`h-9 rounded-xl border text-xs font-display font-semibold tabular-nums cursor-pointer transition-colors ${
                      media.rotationIntervalSec === sec
                        ? 'bg-[#EAFBF1] border-[#00B14F] text-[#00883D]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {sec} วิ
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2.5">
                <label
                  htmlFor="custom-rotation-sec"
                  className="text-xs text-slate-600 whitespace-nowrap"
                >
                  กำหนดเวลาเอง (วินาที):
                </label>
                <input
                  id="custom-rotation-sec"
                  type="number"
                  min={3}
                  max={600}
                  value={media.rotationIntervalSec || 10}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    if (!Number.isNaN(parsed)) {
                      update('rotationIntervalSec', Math.min(600, Math.max(3, parsed)));
                    }
                  }}
                  className="w-24 h-9 px-3 rounded-xl border border-slate-200 text-sm font-mono-tabular font-semibold text-center focus:border-[#00B14F] focus:outline-none"
                />
              </div>
            </div>

            {media.rotationEnabled && (
              <p
                className={`text-xs font-medium pt-1 ${
                  activeRotationSources.length < 2
                    ? 'text-slate-600'
                    : readyRotationCount >= 2
                      ? 'text-[#00883D]'
                      : 'text-amber-700'
                }`}
              >
                {activeRotationSources.length < 2
                  ? 'เลือกอย่างน้อย 2 รายการด้านบน เพื่อให้ระบบสลับแสดงผลอัตโนมัติ'
                  : readyRotationCount >= 2
                    ? `กำลังเปิดใช้งาน: สลับแสดง ${readyRotationCount} รูปแบบ ทุก ${media.rotationIntervalSec || 10} วินาที`
                    : `กรุณา${missingCheckedLabels.join(' หรือ')}ที่เลือกไว้ เพื่อเริ่มสลับแสดงผล`}
              </p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Type className="w-5 h-5 text-[#00B14F]" />
              <h3 className="font-display font-bold text-base text-[#1A1D1F]">
                3. ตั้งค่าข้อความเคลื่อนไหว (Marquee Text)
              </h3>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={media.marqueeEnabled}
              onClick={() => update('marqueeEnabled', !media.marqueeEnabled)}
              className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
                media.marqueeEnabled ? 'bg-[#00B14F]' : 'bg-slate-300'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  media.marqueeEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ข้อความวิ่งประชาสัมพันธ์หน้าร้าน
            </label>
            <textarea
              rows={2}
              value={media.marqueeText}
              onChange={(e) => update('marqueeText', e.target.value)}
              placeholder="พิมพ์ข้อความที่ต้องการให้เคลื่อนไหว..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-[#00B14F] focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {SAMPLE_MARQUEE_TEXTS.map((txt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => update('marqueeText', txt)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-slate-700 cursor-pointer"
                >
                  ตัวอย่างที่ {idx + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                รูปแบบการเคลื่อนไหว
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    {id: 'scroll', label: 'วิ่งเลื่อน'},
                    {id: 'fade', label: 'จางสลับ'},
                    {id: 'static', label: 'ข้อความนิ่ง'},
                  ] as {id: MarqueeStyle; label: string}[]
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => update('marqueeStyle', s.id)}
                    className={`py-1.5 rounded-lg text-xs font-display font-semibold cursor-pointer ${
                      media.marqueeStyle === s.id
                        ? 'bg-white text-[#00883D] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                ความเร็วข้อความวิ่ง
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    {id: 'slow', label: 'ช้า'},
                    {id: 'medium', label: 'กลาง'},
                    {id: 'fast', label: 'เร็ว'},
                  ] as {id: MarqueeSpeed; label: string}[]
                ).map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => update('marqueeSpeed', sp.id)}
                    className={`py-1.5 rounded-lg text-xs font-display font-semibold cursor-pointer ${
                      media.marqueeSpeed === sp.id
                        ? 'bg-white text-[#00883D] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                ตำแหน่งแถบข้อความ
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    {id: 'bottom', label: 'ล่าง VDO'},
                    {id: 'top', label: 'บน VDO'},
                    {id: 'overlay', label: 'ซ้อนทับ'},
                  ] as {id: MarqueePosition; label: string}[]
                ).map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => update('marqueePosition', pos.id)}
                    className={`py-1.5 rounded-lg text-xs font-display font-semibold cursor-pointer ${
                      media.marqueePosition === pos.id
                        ? 'bg-white text-[#00883D] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                โทนสีแถบข้อความ
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    {id: 'green', label: 'เขียว Grab'},
                    {id: 'orange', label: 'เขียวเข้ม'},
                    {id: 'dark', label: 'ดำโปร่ง'},
                  ] as {id: MarqueeTheme; label: string}[]
                ).map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => update('marqueeTheme', th.id)}
                    className={`py-1.5 rounded-lg text-xs font-display font-semibold cursor-pointer ${
                      media.marqueeTheme === th.id
                        ? 'bg-white text-[#00883D] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {th.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
