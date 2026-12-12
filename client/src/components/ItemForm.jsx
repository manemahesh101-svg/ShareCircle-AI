import { useEffect, useState } from 'react';
import { Building2, ImagePlus, Link2, MapPin, Trash2, UploadCloud } from 'lucide-react';
import {
  ALLOWED_IMAGE_TYPES,
  ITEM_CATEGORIES,
  ITEM_CONDITIONS,
  MAX_IMAGE_SIZE_BYTES,
  MAX_ITEM_IMAGES,
} from '../constants/items';
import { uploadItemImages } from '../api/itemService';
import Button from './Button';
import Input from './Input';

function formatDateInput(value, fallback) {
  if (!value) return fallback;
  return String(value).slice(0, 10);
}

function getDefaultDates() {
  const now = Date.now();
  return {
    todayStr: new Date(now).toISOString().slice(0, 10),
    nextMonthStr: new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  };
}

export default function ItemForm({
  initialValues = null,
  defaultCity = '',
  defaultArea = '',
  onSubmit,
  onCancel,
  submitLabel = 'Publish Item',
}) {
  const [formData, setFormData] = useState(() => {
    const { todayStr, nextMonthStr } = getDefaultDates();
    return {
      title: initialValues?.title || '',
      category: initialValues?.category || ITEM_CATEGORIES[0],
      description: initialValues?.description || '',
      condition: initialValues?.condition || 'GOOD',
      city: initialValues?.city || defaultCity || '',
      area: initialValues?.area || defaultArea || '',
      availabilityStart: formatDateInput(initialValues?.availabilityStart, todayStr),
      availabilityEnd: formatDateInput(initialValues?.availabilityEnd, nextMonthStr),
      maxBorrowDays: initialValues?.maxBorrowDays ?? 7,
    };
  });

  const [existingUrls, setExistingUrls] = useState(() =>
    Array.isArray(initialValues?.images) ? initialValues.images : []
  );
  const [selectedFiles, setSelectedFiles] = useState([]); // [{ file, previewUrl }]
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      selectedFiles.forEach((entry) => URL.revokeObjectURL(entry.previewUrl));
    };
  }, [selectedFiles]);

  const totalImagesCount = existingUrls.length + selectedFiles.length;

  const handleFieldChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleFileSelect = (e) => {
    const incoming = Array.from(e.target.files || []);
    e.target.value = '';
    if (incoming.length === 0) return;

    if (totalImagesCount + incoming.length > MAX_ITEM_IMAGES) {
      setError(`You can attach up to ${MAX_ITEM_IMAGES} images per listing.`);
      return;
    }

    const validEntries = [];
    for (const file of incoming) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setError('Only JPEG, PNG, and WebP images are supported.');
        return;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setError(`"${file.name}" exceeds the 5 MB image size limit.`);
        return;
      }
      validEntries.push({ file, previewUrl: URL.createObjectURL(file) });
    }

    setError('');
    setSelectedFiles((prev) => [...prev, ...validEntries]);
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;

    if (totalImagesCount >= MAX_ITEM_IMAGES) {
      setError(`You can attach up to ${MAX_ITEM_IMAGES} images per listing.`);
      return;
    }

    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError('Image URL must start with http:// or https://');
        return;
      }
    } catch {
      setError('Please enter a valid HTTP or HTTPS image URL.');
      return;
    }

    setExistingUrls((prev) => [...prev, trimmed]);
    setImageUrlInput('');
    setError('');
  };

  const handleRemoveExistingUrl = (idx) => {
    setExistingUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRemoveSelectedFile = (idx) => {
    setSelectedFiles((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const validateForm = () => {
    if (formData.title.trim().length < 3) {
      return 'Item title must be at least 3 characters.';
    }
    if (formData.description.trim().length < 10) {
      return 'Description must be at least 10 characters.';
    }
    if (!formData.city.trim() || !formData.area.trim()) {
      return 'City and neighborhood area are required.';
    }
    if (!formData.availabilityStart || !formData.availabilityEnd) {
      return 'Please select both availability start and end dates.';
    }
    if (new Date(formData.availabilityEnd) < new Date(formData.availabilityStart)) {
      return 'Availability end date must be on or after the start date.';
    }
    const maxDays = Number(formData.maxBorrowDays);
    if (!Number.isInteger(maxDays) || maxDays < 1 || maxDays > 90) {
      return 'Maximum borrowing duration must be between 1 and 90 days.';
    }
    if (totalImagesCount === 0) {
      return 'Please upload at least one item image or add an image URL.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError('');
    setUploadProgress(0);

    try {
      let uploadedUrls = [];
      if (selectedFiles.length > 0) {
        uploadedUrls = await uploadItemImages(
          selectedFiles.map((entry) => entry.file),
          setUploadProgress
        );
      }

      const payload = {
        title: formData.title.trim(),
        category: formData.category,
        description: formData.description.trim(),
        condition: formData.condition,
        city: formData.city.trim(),
        area: formData.area.trim(),
        availabilityStart: formData.availabilityStart,
        availabilityEnd: formData.availabilityEnd,
        maxBorrowDays: Number(formData.maxBorrowDays),
        images: [...existingUrls, ...uploadedUrls],
      };

      await onSubmit(payload);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Unable to save item listing. Please try again.';
      setError(msg);
      setUploadProgress(0);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      <Input
        label="Item Title"
        name="title"
        placeholder="e.g., Bosch Cordless Hammer Drill Kit"
        value={formData.title}
        onChange={handleFieldChange}
        required
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Category"
          name="category"
          as="select"
          value={formData.category}
          onChange={handleFieldChange}
        >
          {ITEM_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </Input>

        <Input
          label="Item Condition"
          name="condition"
          as="select"
          value={formData.condition}
          onChange={handleFieldChange}
        >
          {ITEM_CONDITIONS.map((cond) => (
            <option key={cond.value} value={cond.value}>
              {cond.label}
            </option>
          ))}
        </Input>
      </div>

      <Input
        label="Description"
        name="description"
        as="textarea"
        placeholder="Include brand/model, accessories included, and pickup notes..."
        value={formData.description}
        onChange={handleFieldChange}
        required
      />

      {/* Multiple Images Section */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[15px] font-semibold text-slate-800">
              Item Images ({totalImagesCount}/{MAX_ITEM_IMAGES})
            </p>
            <p className="text-[13px] text-slate-500">
              Upload JPEG, PNG, or WebP files (max 5 MB each), or add image URLs.
            </p>
          </div>
          <label className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer shrink-0">
            <ImagePlus className="h-4 w-4" />
            <span>Select Images</span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileSelect}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex gap-2">
          <div className="flex-1">
            <Input
              icon={Link2}
              placeholder="Or paste an image URL (https://...)"
              value={imageUrlInput}
              onChange={(e) => setImageUrlInput(e.target.value)}
            />
          </div>
          <Button type="button" variant="outline" onClick={handleAddImageUrl}>
            Add URL
          </Button>
        </div>

        {totalImagesCount > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
            {existingUrls.map((url, idx) => (
              <div
                key={`url-${idx}-${url.slice(0, 24)}`}
                className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <img src={url} alt={`Item preview ${idx + 1}`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => handleRemoveExistingUrl(idx)}
                  className="absolute right-1.5 top-1.5 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/75 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                  aria-label="Remove image"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}

            {selectedFiles.map((entry, idx) => (
              <div
                key={`file-${idx}-${entry.file.name}`}
                className="group relative aspect-square overflow-hidden rounded-xl border border-indigo-200 bg-white"
              >
                <img
                  src={entry.previewUrl}
                  alt={entry.file.name}
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-1.5 left-1.5 rounded-md bg-indigo-600/90 px-2 py-0.5 text-xs font-semibold text-white">
                  New
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveSelectedFile(idx)}
                  className="absolute right-1.5 top-1.5 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/75 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                  aria-label="Remove selected file"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-6 text-xs text-slate-500">
            <UploadCloud className="h-4 w-4 text-indigo-500" />
            <span>No images selected yet</span>
          </div>
        )}

        {submitting && selectedFiles.length > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-indigo-700">
              <span>Uploading item images...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* Location */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="City"
          name="city"
          icon={Building2}
          placeholder="Bengaluru"
          value={formData.city}
          onChange={handleFieldChange}
          required
        />
        <Input
          label="Neighborhood / Area"
          name="area"
          icon={MapPin}
          placeholder="Indiranagar"
          value={formData.area}
          onChange={handleFieldChange}
          required
        />
      </div>

      {/* Availability & Duration */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Input
          label="Availability Start Date"
          name="availabilityStart"
          type="date"
          value={formData.availabilityStart}
          onChange={handleFieldChange}
          required
        />
        <Input
          label="Availability End Date"
          name="availabilityEnd"
          type="date"
          value={formData.availabilityEnd}
          onChange={handleFieldChange}
          required
        />
        <Input
          label="Max Borrow Duration (Days)"
          name="maxBorrowDays"
          type="number"
          min={1}
          max={90}
          value={formData.maxBorrowDays}
          onChange={handleFieldChange}
          required
        />
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        {onCancel ? (
          <Button variant="outline" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
