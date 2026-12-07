import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Film,
  GripVertical,
  ImagePlus,
  Link2,
  RefreshCw,
  RotateCcw,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Language } from '../../types';
import { uploadMediaToCloudinary, validateMediaFile } from '../../services/cloudinaryService';
import { ActionButtonLoader } from '../BrandedLoader';

interface UploadQueueItem {
  id: string;
  file: File;
  resourceType: 'image' | 'video';
  previewUrl: string;
  progress: number;
  status: 'uploading' | 'error';
  error?: string;
  replaceIndex?: number;
  controller: AbortController;
}

interface ProductMediaUploaderProps {
  lang: Language;
  images: string[];
  onImagesChange: (nextImages: string[]) => void;
  videos: string[];
  onVideosChange: (nextVideos: string[]) => void;
  primaryVideoUrl: string;
  onPrimaryVideoUrlChange: (url: string) => void;
  maxImages?: number;
  maxVideos?: number;
  cloudinaryConfigured?: boolean | null;
  cloudinaryReason?: string | null;
}

export const ProductMediaUploader: React.FC<ProductMediaUploaderProps> = ({
  lang,
  images,
  onImagesChange,
  videos,
  onVideosChange,
  primaryVideoUrl,
  onPrimaryVideoUrlChange,
  maxImages = 30,
  maxVideos = 6,
  cloudinaryConfigured,
  cloudinaryReason,
}) => {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [replaceTargetIdx, setReplaceTargetIdx] = useState<number | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [manualImageUrl, setManualImageUrl] = useState('');
  const [manualVideoUrl, setManualVideoUrl] = useState('');
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);

  const imagesRef = useRef(images);
  imagesRef.current = images;
  const videosRef = useRef(videos);
  videosRef.current = videos;

  const startSingleUpload = async (
    file: File,
    resourceType: 'image' | 'video',
    replaceIndex?: number
  ) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const previewUrl = URL.createObjectURL(file);
    const controller = new AbortController();

    try {
      validateMediaFile(file, resourceType);
    } catch (err) {
      URL.revokeObjectURL(previewUrl);
      setValidationMsg(err instanceof Error ? err.message : 'Invalid file');
      return;
    }

    const item: UploadQueueItem = {
      id,
      file,
      resourceType,
      previewUrl,
      progress: 0,
      status: 'uploading',
      replaceIndex,
      controller,
    };

    setQueue((prev) => [...prev, item]);
    setValidationMsg(null);

    try {
      const folder = resourceType === 'video' ? 'dhr-bazar/videos' : 'dhr-bazar/products';
      const secureUrl = await uploadMediaToCloudinary(
        file,
        folder,
        resourceType,
        (pct) => {
          setQueue((prev) =>
            prev.map((q) => (q.id === id ? { ...q, progress: pct } : q))
          );
        },
        controller.signal
      );

      if (resourceType === 'image') {
        const current = [...imagesRef.current];
        if (typeof replaceIndex === 'number' && replaceIndex >= 0 && replaceIndex < current.length) {
          current[replaceIndex] = secureUrl;
        } else if (current.length < maxImages) {
          current.push(secureUrl);
        }
        imagesRef.current = current;
        onImagesChange(current);
      } else {
        const currentVideos = [...videosRef.current];
        if (!currentVideos.includes(secureUrl) && currentVideos.length < maxVideos) {
          currentVideos.push(secureUrl);
          videosRef.current = currentVideos;
          onVideosChange(currentVideos);
        }
        if (!primaryVideoUrl) {
          onPrimaryVideoUrlChange(secureUrl);
        }
      }

      URL.revokeObjectURL(previewUrl);
      setQueue((prev) => prev.filter((q) => q.id !== id));
      setUploadSuccessMsg(
        lang === 'bn'
          ? `"${file.name}" সফলভাবে Cloudinary-তে আপলোড হয়েছে। ডাটাবেজে সংরক্ষণ করতে Save বাটনে ক্লিক করুন।`
          : `"${file.name}" uploaded to Cloudinary successfully. Click Save to store it in the product database.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      setUploadSuccessMsg(null);
      setValidationMsg(
        lang === 'bn' ? `আপলোড ব্যর্থ (${file.name}): ${msg}` : `Upload failed (${file.name}): ${msg}`
      );
      setQueue((prev) =>
        prev.map((q) => (q.id === id ? { ...q, status: 'error', error: msg } : q))
      );
    }
  };

  const handleImageFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const availableSlots = Math.max(0, maxImages - images.length);
    const selected = Array.from(files).slice(0, availableSlots || 1);
    if (files.length > availableSlots) {
      setValidationMsg(
        lang === 'bn'
          ? `সর্বোচ্চ ${maxImages}টি ছবি যুক্ত করা যাবে। প্রথম ${availableSlots}টি আপলোড শুরু হয়েছে।`
          : `Maximum ${maxImages} images allowed. Uploading first ${availableSlots} selected images.`
      );
    }
    // Upload multiple images simultaneously
    selected.forEach((file) => {
      void startSingleUpload(file, 'image');
    });
  };

  const handleVideoFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files)
      .slice(0, Math.max(1, maxVideos - videos.length))
      .forEach((file) => {
        void startSingleUpload(file, 'video');
      });
  };

  const handleRetryQueueItem = (item: UploadQueueItem) => {
    URL.revokeObjectURL(item.previewUrl);
    setQueue((prev) => prev.filter((q) => q.id !== item.id));
    void startSingleUpload(item.file, item.resourceType, item.replaceIndex);
  };

  const handleDismissQueueItem = (item: UploadQueueItem) => {
    if (item.status === 'uploading') {
      item.controller.abort();
    }
    URL.revokeObjectURL(item.previewUrl);
    setQueue((prev) => prev.filter((q) => q.id !== item.id));
  };

  const moveImage = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= images.length || fromIdx === toIdx) return;
    const next = [...images];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onImagesChange(next);
  };

  const setPrimaryImage = (idx: number) => {
    if (idx <= 0 || idx >= images.length) return;
    moveImage(idx, 0);
  };

  const removeImage = (idx: number) => {
    onImagesChange(images.filter((_, i) => i !== idx));
  };

  const addManualImageUrl = () => {
    const trimmed = manualImageUrl.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
      setValidationMsg(
        lang === 'bn'
          ? 'সঠিক HTTPS ইমেজ লিংক দিন।'
          : 'Please enter a valid HTTPS image URL.'
      );
      return;
    }
    if (images.length >= maxImages) return;
    onImagesChange([...images, trimmed]);
    setManualImageUrl('');
    setValidationMsg(null);
  };

  const addManualVideoUrl = () => {
    const trimmed = manualVideoUrl.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
      setValidationMsg(
        lang === 'bn'
          ? 'সঠিক ভিডিও লিংক দিন।'
          : 'Please enter a valid video URL.'
      );
      return;
    }
    if (!videos.includes(trimmed)) {
      onVideosChange([...videos, trimmed]);
    }
    if (!primaryVideoUrl) {
      onPrimaryVideoUrlChange(trimmed);
    }
    setManualVideoUrl('');
    setValidationMsg(null);
  };

  const removeVideo = (urlToRemove: string) => {
    const nextVideos = videos.filter((v) => v !== urlToRemove);
    onVideosChange(nextVideos);
    if (primaryVideoUrl === urlToRemove) {
      onPrimaryVideoUrlChange(nextVideos[0] || '');
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-[#1F1A16]/12 bg-[#FFFDF8] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-[#1F1A16] flex items-center gap-2">
            <ImagePlus className="w-4 h-4 text-[#7A4E2D]" />
            {lang === 'bn'
              ? `প্রোডাক্ট ইমেজ ও ভিডিও গ্যালারি (${images.length}/${maxImages})`
              : `Product Image & Video Gallery (${images.length}/${maxImages})`}
          </h4>
          <p className="text-xs text-[#6B5E52] mt-0.5">
            {lang === 'bn'
              ? 'একসাথে একাধিক ছবি আপলোড করুন, ড্র্যাগ করে ক্রম বদলান এবং Primary ছবি সিলেক্ট করুন।'
              : 'Upload multiple images simultaneously via Cloudinary, drag to reorder, replace, or set Primary image.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A4E2D] px-3 py-2 text-xs font-semibold text-[#FFFDF8] hover:opacity-95 transition"
          >
            <Upload className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'একাধিক ছবি আপলোড' : 'Upload Images'}
          </button>
          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F1A16]/15 bg-[#F3EBDD] px-3 py-2 text-xs font-semibold text-[#1F1A16] hover:bg-[#1F1A16]/10 transition"
          >
            <Film className="w-3.5 h-3.5 text-[#7A4E2D]" />
            {lang === 'bn' ? 'ভিডিও আপলোড' : 'Upload Video'}
          </button>
        </div>
      </div>

      {cloudinaryConfigured === false && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <div className="space-y-1">
            <div>
              <strong>Cloudinary Server Configuration Required:</strong>{' '}
              {cloudinaryReason || (
                <>
                  Set{' '}
                  <code className="bg-amber-100 px-1 rounded">CLOUDINARY_CLOUD_NAME</code>,{' '}
                  <code className="bg-amber-100 px-1 rounded">CLOUDINARY_API_KEY</code>, and{' '}
                  <code className="bg-amber-100 px-1 rounded">CLOUDINARY_API_SECRET</code> in your Vercel Project Settings → Environment Variables, then redeploy.
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {uploadSuccessMsg && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            {uploadSuccessMsg}
          </span>
          <button
            type="button"
            onClick={() => setUploadSuccessMsg(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {validationMsg && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            {validationMsg}
          </span>
          <button type="button" onClick={() => setValidationMsg(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Hidden inputs */}
      <input
        ref={imageInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className="hidden"
        onChange={(e) => {
          handleImageFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        multiple
        accept="video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => {
          handleVideoFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && replaceTargetIdx !== null) {
            void startSingleUpload(f, 'image', replaceTargetIdx);
          }
          setReplaceTargetIdx(null);
          e.target.value = '';
        }}
      />

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          if (e.dataTransfer.files?.length) {
            e.preventDefault();
          }
        }}
        onDrop={(e) => {
          if (e.dataTransfer.files?.length) {
            e.preventDefault();
            handleImageFiles(e.dataTransfer.files);
          }
        }}
        className="rounded-xl border-2 border-dashed border-[#7A4E2D]/30 bg-[#F3EBDD]/40 p-4 text-center"
      >
        <p className="text-xs text-[#6B5E52]">
          {lang === 'bn'
            ? 'এখানে ছবি ড্র্যাগ-অ্যান্ড-ড্রপ করুন অথবা উপরের "একাধিক ছবি আপলোড" বাটনে ক্লিক করুন (JPG, PNG, WebP, সর্বোচ্চ 15MB)।'
            : 'Drag & drop multiple product photos here, or click Upload Images above (JPG, PNG, WebP up to 15MB each).'}
        </p>
      </div>

      {/* Active Upload Queue */}
      {queue.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#1F1A16]">
            {lang === 'bn' ? 'আপলোড প্রোগ্রেস' : 'Active Uploads'}
          </p>
          <div className="grid sm:grid-cols-2 gap-2">
            {queue.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-lg border border-[#1F1A16]/12 bg-white p-2.5"
              >
                {item.resourceType === 'image' ? (
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="w-12 h-12 rounded object-cover shrink-0 bg-[#F3EBDD]"
                  />
                ) : (
                  <div className="w-12 h-12 rounded bg-[#F3EBDD] flex items-center justify-center shrink-0">
                    <Film className="w-5 h-5 text-[#7A4E2D]" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#1F1A16] truncate">{item.file.name}</p>
                  {item.status === 'uploading' ? (
                    <div className="mt-1.5 space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-[#F3EBDD] overflow-hidden">
                        <div
                          className="h-full bg-[#7A4E2D] transition-all duration-200"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-[#6B5E52] flex items-center gap-1">
                        <ActionButtonLoader label={`${item.progress}%`} />
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-red-600 mt-0.5 line-clamp-2">{item.error}</p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {item.status === 'error' && (
                    <button
                      type="button"
                      onClick={() => handleRetryQueueItem(item)}
                      title="Retry upload"
                      className="p-1.5 rounded bg-[#F3EBDD] text-[#7A4E2D] hover:bg-[#7A4E2D] hover:text-white transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDismissQueueItem(item)}
                    title="Cancel / Dismiss"
                    className="p-1.5 rounded text-[#6B5E52] hover:bg-red-50 hover:text-red-600 transition"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Gallery Grid with Drag Reorder, Primary Select, Replace, Delete */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {images.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverIdx(idx);
              }}
              onDragLeave={() => {
                if (dragOverIdx === idx) setDragOverIdx(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null && dragIdx !== idx) {
                  moveImage(dragIdx, idx);
                }
                setDragIdx(null);
                setDragOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setDragOverIdx(null);
              }}
              className={`group relative rounded-xl border bg-white overflow-hidden transition ${
                dragOverIdx === idx
                  ? 'border-[#7A4E2D] ring-2 ring-[#7A4E2D]/30'
                  : idx === 0
                  ? 'border-[#7A4E2D]'
                  : 'border-[#1F1A16]/12'
              }`}
            >
              <div className="aspect-square bg-[#F3EBDD] relative">
                <img
                  src={url}
                  alt={`Product ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                {idx === 0 && (
                  <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded bg-[#7A4E2D] px-1.5 py-0.5 text-[10px] font-bold text-[#FFFDF8] shadow">
                    <Star className="w-2.5 h-2.5 fill-current" />
                    Primary
                  </span>
                )}
                <span
                  title="Drag to reorder"
                  className="absolute top-1.5 right-1.5 rounded bg-black/55 p-1 text-white cursor-grab"
                >
                  <GripVertical className="w-3.5 h-3.5" />
                </span>
              </div>

              <div className="p-1.5 flex items-center justify-between gap-1 bg-[#FFFDF8] border-t border-[#1F1A16]/10">
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveImage(idx, idx - 1)}
                    title="Move left"
                    className="p-1 rounded hover:bg-[#F3EBDD] disabled:opacity-30"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === images.length - 1}
                    onClick={() => moveImage(idx, idx + 1)}
                    title="Move right"
                    className="p-1 rounded hover:bg-[#F3EBDD] disabled:opacity-30"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  {idx !== 0 && (
                    <button
                      type="button"
                      onClick={() => setPrimaryImage(idx)}
                      title="Set as Primary image"
                      className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F3EBDD] text-[#7A4E2D] hover:bg-[#7A4E2D] hover:text-white transition"
                    >
                      Main
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setReplaceTargetIdx(idx);
                      replaceInputRef.current?.click();
                    }}
                    title="Replace image"
                    className="p-1 rounded text-[#6B5E52] hover:bg-[#F3EBDD] hover:text-[#1F1A16]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    title="Delete image"
                    className="p-1 rounded text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Manual Image URL Fallback */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Link2 className="w-3.5 h-3.5 text-[#6B5E52] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={manualImageUrl}
            onChange={(e) => setManualImageUrl(e.target.value)}
            placeholder={lang === 'bn' ? 'অথবা ছবির HTTPS URL পেস্ট করুন...' : 'Or paste external HTTPS image URL...'}
            className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
          />
        </div>
        <button
          type="button"
          onClick={addManualImageUrl}
          className="px-3 py-2 rounded-lg border border-[#1F1A16]/15 bg-[#F3EBDD] text-xs font-semibold hover:bg-[#1F1A16]/10"
        >
          {lang === 'bn' ? '+ লিংক যোগ করুন' : '+ Add URL'}
        </button>
      </div>

      {/* Product Video Section */}
      <div className="pt-3 border-t border-[#1F1A16]/10 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#1F1A16] flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 text-[#7A4E2D]" />
            {lang === 'bn' ? 'প্রোডাক্ট ভিডিও' : 'Product Videos'}
          </span>
          {primaryVideoUrl && (
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
              <CheckCircle2 className="w-3 h-3" /> Video Attached
            </span>
          )}
        </div>

        {(videos.length > 0 || primaryVideoUrl) && (
          <div className="grid sm:grid-cols-2 gap-2.5">
            {Array.from(new Set([...(primaryVideoUrl ? [primaryVideoUrl] : []), ...videos])).map((vUrl) => (
              <div
                key={vUrl}
                className="rounded-lg border border-[#1F1A16]/12 bg-white p-2 space-y-1.5"
              >
                <video
                  src={vUrl}
                  controls
                  className="w-full h-36 rounded bg-black/90 object-contain"
                />
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate text-[#6B5E52]">{vUrl}</span>
                  <button
                    type="button"
                    onClick={() => removeVideo(vUrl)}
                    className="text-red-600 hover:underline shrink-0 font-semibold"
                  >
                    {lang === 'bn' ? 'মুছুন' : 'Remove'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={manualVideoUrl}
            onChange={(e) => setManualVideoUrl(e.target.value)}
            placeholder={lang === 'bn' ? 'ভিডিও MP4/Cloudinary URL পেস্ট করুন...' : 'Paste MP4 / Cloudinary video URL...'}
            className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
          />
          <button
            type="button"
            onClick={addManualVideoUrl}
            className="px-3 py-2 rounded-lg border border-[#1F1A16]/15 bg-[#F3EBDD] text-xs font-semibold hover:bg-[#1F1A16]/10"
          >
            {lang === 'bn' ? '+ ভিডিও যোগ করুন' : '+ Add Video URL'}
          </button>
        </div>
      </div>
    </div>
  );
};
