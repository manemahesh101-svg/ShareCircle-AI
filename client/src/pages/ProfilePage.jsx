import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Camera,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Image as ImageIcon,
  Mail,
  MapPin,
  Phone,
  Trash2,
  User,
} from 'lucide-react';
import { fetchMyReviews } from '../api/reviewService';
import { Button, Input, LoadingSpinner, PageHeader, StarRating } from '../components';
import { useAuth } from '../context/useAuth';

export default function ProfilePage() {
  const { user, loading, updateProfile } = useAuth();

  const [formData, setFormData] = useState(() => ({
    name: user?.name || '',
    phone: user?.phone || '',
    city: user?.city || '',
    area: user?.area || '',
    profileImage: user?.profileImage || '',
    latitude: user?.latitude ?? null,
    longitude: user?.longitude ?? null,
  }));
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });

  const [reviewTab, setReviewTab] = useState('received');
  const [ratingSummary, setRatingSummary] = useState({ averageRating: 0, totalReviews: 0 });
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    fetchMyReviews({ type: reviewTab, page: 1, limit: 10 })
      .then((data) => {
        if (!active) return;
        setRatingSummary(data.ratingSummary || { averageRating: 0, totalReviews: 0 });
        setReviews(data.reviews || []);
      })
      .catch(() => {
        if (active) setReviews([]);
      })
      .finally(() => {
        if (active) setReviewsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reviewTab]);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setStatusMessage({ type: 'error', text: 'Browser geolocation is not supported.' });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormData((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        }));
        setStatusMessage({
          type: 'success',
          text: 'Approximate neighborhood coordinates captured. Click Save Changes to persist.',
        });
      },
      () => {
        setStatusMessage({
          type: 'error',
          text: 'Unable to access location. You can still use City and Area.',
        });
      },
      { timeout: 8000 }
    );
  };

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setStatusMessage({ type: '', text: '' });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setStatusMessage({ type: 'error', text: 'Please select a valid image file.' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: 'Profile image must be 2 MB or smaller.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormData((prev) => ({ ...prev, profileImage: reader.result }));
        setStatusMessage({ type: '', text: '' });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMessage({ type: '', text: '' });

    const payload = {
      name: formData.name,
      phone: formData.phone,
      city: formData.city,
      area: formData.area,
      profileImage: formData.profileImage,
    };
    if (formData.latitude !== null && formData.longitude !== null) {
      payload.latitude = formData.latitude;
      payload.longitude = formData.longitude;
    }

    const result = await updateProfile(payload);

    if (!result.success) {
      setStatusMessage({ type: 'error', text: result.message });
      return;
    }

    setStatusMessage({ type: 'success', text: 'Profile details updated successfully.' });
  };

  const avatarPreview = formData.profileImage || user?.profileImage;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account Settings"
        title="Profile & Trust Score"
        subtitle="Manage your profile details, neighborhood location, and review history."
        actions={
          user?.id ? (
            <Link to={`/users/${user.id}`}>
              <Button size="sm" variant="outline" icon={ExternalLink}>
                View Public Profile
              </Button>
            </Link>
          ) : null
        }
      />

      {/* Profile Header Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt={user?.name || 'Profile'}
                className="h-16 w-16 rounded-2xl object-cover border border-slate-200 shadow-xs"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-2xl font-bold text-white shadow-xs">
                {user?.name?.charAt(0) || 'U'}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">{user?.name || 'Neighbor'}</h2>
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 border border-indigo-200">
                  {user?.role || 'USER'}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-4 text-sm text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-4 w-4 text-slate-400" />
                  {user?.email}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-indigo-500" />
                  {user?.area}, {user?.city}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-sky-100 bg-sky-50/70 px-5 py-3.5 text-center">
            <StarRating
              value={ratingSummary.averageRating}
              readOnly
              size="md"
              showValue
              totalReviews={ratingSummary.totalReviews}
            />
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Edit Profile Form */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h3 className="text-lg font-semibold text-slate-900">Account Information</h3>
          <p className="mt-1 text-xs text-slate-500">
            Update your name, contact phone, neighborhood area, or profile picture.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {statusMessage.text ? (
              <div
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  statusMessage.type === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                }`}
              >
                {statusMessage.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : null}
                <span>{statusMessage.text}</span>
              </div>
            ) : null}

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-700">Profile Picture</p>
                  <p className="text-xs text-slate-500">
                    Upload an image (uses Cloudinary when configured) or paste an image URL.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Camera className="h-4 w-4 text-indigo-600" />
                    <span>Upload Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  {formData.profileImage ? (
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, profileImage: '' }))}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>

              <Input
                name="profileImage"
                icon={ImageIcon}
                placeholder="https://example.com/avatar.jpg"
                value={
                  formData.profileImage.startsWith('data:image/')
                    ? ''
                    : formData.profileImage
                }
                onChange={handleChange}
                helperText={
                  formData.profileImage.startsWith('data:image/')
                    ? 'New photo selected and ready to upload on save.'
                    : undefined
                }
              />
            </div>

            <Input
              label="Full Name"
              name="name"
              icon={User}
              value={formData.name}
              onChange={handleChange}
              required
            />

            <Input
              label="Phone Number"
              name="phone"
              icon={Phone}
              placeholder="+91 98204 55120"
              value={formData.phone}
              onChange={handleChange}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="City"
                name="city"
                icon={Building2}
                value={formData.city}
                onChange={handleChange}
                required
              />
              <Input
                label="Neighborhood / Area"
                name="area"
                icon={MapPin}
                value={formData.area}
                onChange={handleChange}
                required
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-slate-700">
                  Approximate Neighborhood Coordinates
                </p>
                <p className="text-xs text-slate-500">
                  {formData.latitude !== null && formData.longitude !== null
                    ? 'Coordinates saved (used only for approximate distance; never shown publicly).'
                    : 'Optional: enable approximate distance sorting in Marketplace.'}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                icon={Crosshair}
                onClick={handleDetectLocation}
              >
                Use Current Location
              </Button>
            </div>

            <div className="pt-2">
              <Button type="submit" size="lg" loading={loading}>
                Save Changes
              </Button>
            </div>
          </form>
        </section>

        {/* Review History */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[19px] font-bold text-slate-900">Review History</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Feedback from completed item exchanges.
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-slate-200 p-1 text-sm">
              <button
                type="button"
                onClick={() => {
                  setReviewsLoading(true);
                  setReviewTab('received');
                }}
                className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                  reviewTab === 'received'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Received
              </button>
              <button
                type="button"
                onClick={() => {
                  setReviewsLoading(true);
                  setReviewTab('given');
                }}
                className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                  reviewTab === 'given'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Given
              </button>
            </div>
          </div>

          {reviewsLoading ? (
            <div className="py-10 flex justify-center">
              <LoadingSpinner size="md" />
            </div>
          ) : reviews.length > 0 ? (
            <div className="mt-5 space-y-4">
              {reviews.map((review) => {
                const person = reviewTab === 'given' ? review.reviewedUser : review.reviewer;
                return (
                  <div
                    key={review.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <Link
                          to={`/users/${person?.id}`}
                          className="text-sm font-semibold text-slate-900 hover:text-indigo-600"
                        >
                          {person?.name || 'Neighbor'}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {person?.area}
                          {review.transaction?.item?.title
                            ? ` • ${review.transaction.item.title}`
                            : ''}
                        </p>
                      </div>
                      <StarRating value={review.rating} readOnly size="sm" />
                    </div>
                    {review.comment ? (
                      <p className="text-sm text-slate-600">{review.comment}</p>
                    ) : (
                      <p className="text-xs italic text-slate-400">No written feedback.</p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-6 text-sm text-slate-500">
              {reviewTab === 'received'
                ? 'You have not received any reviews yet.'
                : 'You have not submitted any reviews yet.'}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
