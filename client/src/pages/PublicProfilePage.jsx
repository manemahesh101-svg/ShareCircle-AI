import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, ChevronLeft, ChevronRight, MapPin, MessageSquare } from 'lucide-react';
import { fetchUserReviews } from '../api/reviewService';
import { Button, EmptyState, LoadingSpinner, PageHeader, StarRating } from '../components';

export default function PublicProfilePage() {
  const { userId } = useParams();

  const [profileUser, setProfileUser] = useState(null);
  const [ratingSummary, setRatingSummary] = useState({ averageRating: 0, totalReviews: 0 });
  const [reviews, setReviews] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 6,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    fetchUserReviews(userId, { page, limit: 6 })
      .then((data) => {
        if (!active) return;
        setProfileUser(data.user || null);
        setRatingSummary(data.ratingSummary || { averageRating: 0, totalReviews: 0 });
        setReviews(data.reviews || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
        setError('');
      })
      .catch((err) => {
        if (active) {
          setError(err?.response?.data?.message || 'Unable to load user profile.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, page]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <LoadingSpinner size="lg" label="Loading neighbor profile..." />
      </div>
    );
  }

  if (error || !profileUser) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <h1 className="text-xl font-bold text-slate-900">Profile Unavailable</h1>
        <p className="mt-2 text-sm text-slate-500">{error || 'Neighbor profile not found.'}</p>
        <Link to="/marketplace" className="mt-5 inline-block">
          <Button variant="outline" icon={ArrowLeft}>
            Back to Marketplace
          </Button>
        </Link>
      </div>
    );
  }

  const joinedDate = profileUser.createdAt
    ? new Date(profileUser.createdAt).toLocaleDateString()
    : '';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        backTo="/marketplace"
        backLabel="Back to Marketplace"
        eyebrow="Neighbor Trust Profile"
        title={profileUser.name}
      />

      {/* Public User Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {profileUser.profileImage ? (
              <img
                src={profileUser.profileImage}
                alt={profileUser.name}
                className="h-16 w-16 rounded-2xl object-cover border border-slate-200"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-2xl font-bold text-white">
                {profileUser.name?.charAt(0) || 'N'}
              </div>
            )}

            <div>
              <h2 className="text-xl font-bold text-slate-900">{profileUser.name}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-4 text-sm text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-indigo-500" />
                  {profileUser.area}, {profileUser.city}
                </span>
                {joinedDate ? (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-4 w-4 text-sky-600" />
                    Member since {joinedDate}
                  </span>
                ) : null}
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

      {/* Reviews List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            Community Reviews ({ratingSummary.totalReviews})
          </h2>
        </div>

        {reviews.length > 0 ? (
          <>
            <div className="space-y-4">
              {reviews.map((review) => (
                <div
                  key={review.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Link
                        to={`/users/${review.reviewer?.id}`}
                        className="text-sm font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {review.reviewer?.name || 'Neighbor'}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {review.reviewer?.area}, {review.reviewer?.city}
                        {review.transaction?.item?.title
                          ? ` • Exchange: ${review.transaction.item.title}`
                          : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StarRating value={review.rating} readOnly size="sm" />
                      <span className="text-xs text-slate-400">
                        {String(review.createdAt).slice(0, 10)}
                      </span>
                    </div>
                  </div>

                  {review.comment ? (
                    <p className="text-sm text-slate-700 leading-relaxed">{review.comment}</p>
                  ) : (
                    <p className="text-xs italic text-slate-400">No written feedback left.</p>
                  )}
                </div>
              ))}
            </div>

            {pagination.totalPages > 1 ? (
              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3">
                <Button
                  size="sm"
                  variant="outline"
                  icon={ChevronLeft}
                  disabled={!pagination.hasPrevPage}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => Math.max(1, p - 1));
                  }}
                >
                  Previous
                </Button>
                <span className="text-xs font-medium text-slate-600">
                  Page <strong>{pagination.page}</strong> of{' '}
                  <strong>{pagination.totalPages}</strong>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  icon={ChevronRight}
                  disabled={!pagination.hasNextPage}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => p + 1);
                  }}
                >
                  Next
                </Button>
              </div>
            ) : null}
          </>
        ) : (
          <EmptyState
            icon={MessageSquare}
            image="/images/ui/empty-state.svg"
            imageAlt="No reviews yet"
            title="No reviews yet"
            description="Reviews appear here once this neighbor completes an item exchange."
          />
        )}
      </section>
    </div>
  );
}
