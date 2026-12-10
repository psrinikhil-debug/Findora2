import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Lock, Sparkles, X } from 'lucide-react';
import {
  CAMPUS_ZONE_LIST,
  ITEM_CATEGORIES,
  type CampusZoneId,
  type CaseType,
  type ItemCategory,
  type NewCaseSubmission,
} from '../lib/schemas';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (submission: NewCaseSubmission) => Promise<{ ok: boolean; errors?: string[] }>;
}

export const ReportModal: React.FC<ReportModalProps> = ({ open, onClose, onSubmit }) => {
  const [type, setType] = useState<CaseType>('found');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Keys & Trackers');
  const [zone, setZone] = useState<CampusZoneId>('riverside');
  const [description, setDescription] = useState('');
  const [secretDetail, setSecretDetail] = useState('');
  const [reporterAlias, setReporterAlias] = useState('');
  const [imagePreview, setImagePreview] = useState<string | undefined>(undefined);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    titleInputRef.current?.focus();
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setErrors(['Only PNG, JPEG, WEBP, or GIF images are supported.']);
      return;
    }
    if (file.size > 3_000_000) {
      setErrors(['Please upload an image under 3 MB.']);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
        setErrors([]);
      }
    };
    reader.readAsDataURL(file);
  };

  const applyDemoWatchlistMatch = () => {
    setType('found');
    setTitle('Cobalt Blue Apple AirTag Keychain');
    setCategory('Keys & Trackers');
    setZone('riverside');
    setDescription(
      'Found a cobalt blue leather Apple AirTag tracker loop with a brass Yale key and two silver house keys resting on a wooden bench near Riverside pavilion.'
    );
    setSecretDetail('Laser-engraved pine tree emoji and initials EV on the AirTag back');
    setReporterAlias('Park Jogger');
    setImagePreview('/src/assets/images/evidence_blue_keychain_1796911488124.jpg');
    setErrors([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors([]);
    try {
      const result = await onSubmit({
        type,
        title,
        category,
        zone,
        description,
        secretDetail,
        reporterAlias: reporterAlias || undefined,
        imageUrl: imagePreview,
      });
      if (!result.ok) {
        setErrors(result.errors ?? ['Unable to process report. Please check all fields.']);
      } else {
        setTitle('');
        setDescription('');
        setSecretDetail('');
        setReporterAlias('');
        setImagePreview(undefined);
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-[#E5E0D5] dark:border-[#2A3241] bg-white dark:bg-[#151A22] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#EFECE4] dark:border-[#242B37] flex items-center justify-between gap-4">
          <div>
            <h2
              id="report-modal-title"
              className="font-display text-base font-bold text-[#12151C] dark:text-[#F4F2ED]"
            >
              Multimodal Lost / Found Intake
            </h2>
            <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
              IntakeVisionAgent extracts visual tags and sweeps open watchlist cases automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report intake modal"
            className="h-9 w-9 rounded-lg border border-[#E5E0D5] dark:border-[#2A3241] flex items-center justify-center text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-[#1D2430] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {/* Quick-Fill Scenario Helper */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0F141B] border border-[#EAE5DA] dark:border-[#202734] px-3.5 py-2.5 text-xs">
            <span className="text-stone-600 dark:text-slate-400">
              Want to watch autonomous retrospective matching live?
            </span>
            <button
              type="button"
              onClick={applyDemoWatchlistMatch}
              className="font-semibold text-amber-700 dark:text-amber-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Fill Found Match for #FND-10479
            </button>
          </div>

          {/* Lost vs Found Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#F4F1E8] dark:bg-[#0F141B]">
            <button
              type="button"
              onClick={() => setType('lost')}
              className={`h-9 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                type === 'lost'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-stone-600 dark:text-slate-400 hover:text-[#12151C] dark:hover:text-[#F4F2ED]'
              }`}
            >
              I Lost an Item
            </button>
            <button
              type="button"
              onClick={() => setType('found')}
              className={`h-9 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                type === 'found'
                  ? 'bg-amber-500 text-[#12151C] shadow-xs'
                  : 'text-stone-600 dark:text-slate-400 hover:text-[#12151C] dark:hover:text-[#F4F2ED]'
              }`}
            >
              I Found an Item
            </button>
          </div>

          {/* Title & Alias */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="intake-title"
                className="block text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED] mb-1"
              >
                Item Title
              </label>
              <input
                ref={titleInputRef}
                id="intake-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Blue AirTag Leather Keychain"
                className="w-full h-10 px-3 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] bg-white dark:bg-[#0F141B] text-sm text-[#12151C] dark:text-[#F4F2ED]"
              />
            </div>

            <div>
              <label
                htmlFor="intake-alias"
                className="block text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED] mb-1"
              >
                Your Name / Desk
              </label>
              <input
                id="intake-alias"
                type="text"
                value={reporterAlias}
                onChange={(e) => setReporterAlias(e.target.value)}
                placeholder="e.g., Sam K."
                className="w-full h-10 px-3 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] bg-white dark:bg-[#0F141B] text-sm text-[#12151C] dark:text-[#F4F2ED]"
              />
            </div>
          </div>

          {/* Category & Campus Zone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="intake-category"
                className="block text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED] mb-1"
              >
                Category
              </label>
              <select
                id="intake-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="w-full h-10 px-3 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] bg-white dark:bg-[#0F141B] text-sm text-[#12151C] dark:text-[#F4F2ED]"
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="intake-zone"
                className="block text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED] mb-1"
              >
                Campus Sector
              </label>
              <select
                id="intake-zone"
                value={zone}
                onChange={(e) => setZone(e.target.value as CampusZoneId)}
                className="w-full h-10 px-3 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] bg-white dark:bg-[#0F141B] text-sm text-[#12151C] dark:text-[#F4F2ED]"
              >
                {CAMPUS_ZONE_LIST.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} ({z.landmark})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Public Description */}
          <div>
            <label
              htmlFor="intake-desc"
              className="block text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED] mb-1"
            >
              Public Visual Description
            </label>
            <textarea
              id="intake-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe color, brand, size, and where in the sector it was lost or found..."
              className="w-full p-3 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] bg-white dark:bg-[#0F141B] text-sm text-[#12151C] dark:text-[#F4F2ED]"
            />
          </div>

          {/* Owner-Only Secret Detail (Vault Isolated) */}
          <div>
            <label
              htmlFor="intake-secret"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED] mb-1"
            >
              <Lock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>Hidden Micro-Detail (Sealed in Vault for Ownership Quiz)</span>
            </label>
            <input
              id="intake-secret"
              type="text"
              required
              value={secretDetail}
              onChange={(e) => setSecretDetail(e.target.value)}
              placeholder="e.g., Sticker inside hinge, engraving on back, lockscreen photo..."
              className="w-full h-10 px-3 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] bg-white dark:bg-[#0F141B] text-sm text-[#12151C] dark:text-[#F4F2ED]"
            />
            <p className="mt-1 text-[11px] text-stone-500 dark:text-slate-400">
              Never displayed publicly. Stripped by the Zero Secret Leakage boundary and used solely to generate ownership trap questions.
            </p>
          </div>

          {/* Optional Image Upload */}
          <div>
            <span className="block text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED] mb-1.5">
              Evidence Photo (Optional — supports asymmetric text-to-image matching)
            </span>
            <div className="flex items-center gap-3">
              <label className="flex-1 h-20 rounded-lg border border-dashed border-[#D5CEBF] dark:border-[#2F394A] bg-[#FAF8F3] dark:bg-[#0F141B] hover:border-amber-500 flex items-center justify-center gap-2 text-xs font-medium text-stone-600 dark:text-slate-300 cursor-pointer transition-colors px-3">
                <ImagePlus className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                <span>{imagePreview ? 'Replace photo' : 'Upload item photo (PNG/JPEG/WEBP)'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>

              {imagePreview && (
                <div className="relative h-20 w-24 rounded-lg overflow-hidden border border-[#E5E0D5] dark:border-[#2A3241] shrink-0">
                  <img
                    src={imagePreview}
                    alt="Uploaded item evidence preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setImagePreview(undefined)}
                    aria-label="Remove uploaded image"
                    className="absolute top-1 right-1 h-5 w-5 rounded bg-black/70 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {errors.length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-300 space-y-1"
            >
              {errors.map((err, i) => (
                <p key={i}>{err}</p>
              ))}
            </div>
          )}

          {/* Submit Footer */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] text-xs font-semibold text-stone-700 dark:text-slate-300 hover:bg-stone-50 dark:hover:bg-[#1D2430] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 rounded-lg bg-amber-500 hover:bg-amber-600 text-[#12151C] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Running 4-Agent Pipeline...' : 'Submit & Run Autonomous Match'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
