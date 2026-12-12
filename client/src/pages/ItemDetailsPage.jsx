import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Info,
  MapPin,
  Power,
  Send,
  Trash2,
} from 'lucide-react';
import {
  deleteItem,
  fetchItemById,
  toggleItemStatus,
  updateItem,
} from '../api/itemService';
import {
  Button,
  LoadingSpinner,
  Modal,
  PageHeader,
  StatusBadge,
} from '../components';
import BorrowRequestModal from '../components/BorrowRequestModal';
import ItemForm from '../components/ItemForm';
import { useAuth } from '../context/useAuth';

export default function ItemDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [item, setItem] = useState(null);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isBorrowModalOpen, setIsBorrowModalOpen] = useState(false);
  const [sentRequest, setSentRequest] = useState(null);

  useEffect(() => {
    let active = true;

    fetchItemById(id)
      .then((data) => {
        if (active) {
          setItem(data);
          setSelectedImageIdx(0);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(err?.response?.data?.message || 'Unable to load item details.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <LoadingSpinner size="lg" label="Loading item details..." />
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <h1 className="text-xl font-bold text-slate-900">Item Not Found</h1>
        <p className="mt-2 text-sm text-slate-500">{error || 'This listing may have been removed.'}</p>
        <Link to="/marketplace" className="mt-5 inline-block">
          <Button variant="outline" icon={ArrowLeft}>
            Back to Marketplace
          </Button>
        </Link>
      </div>
    );
  }

  const images = Array.isArray(item.images) ? item.images : [];
  const activeImage = images[selectedImageIdx] || images[0];
  const isOwner = Boolean(user && user.id === item.ownerId);
  const startStr = String(item.availabilityStart || '').slice(0, 10);
  const endStr = String(item.availabilityEnd || '').slice(0, 10);

  const handleUpdate = async (payload) => {
    const updated = await updateItem(item.id, payload);
    setItem(updated);
    setSelectedImageIdx(0);
    setIsEditOpen(false);
  };

  const handleToggleStatus = async () => {
    setActionLoading(true);
    try {
      const updated = await toggleItemStatus(item.id);
      setItem(updated);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update listing status.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    setActionLoading(true);
    try {
      await deleteItem(item.id);
      navigate('/my-listings', { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete listing.');
      setIsDeleteOpen(false);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        backTo={isOwner ? '/my-listings' : '/marketplace'}
        backLabel={isOwner ? 'Back to My Listings' : 'Back to Marketplace'}
        eyebrow={item.category}
        title={item.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={item.condition} />
            <StatusBadge status={item.status} />
          </div>
        }
      />

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-7 space-y-3">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            {activeImage ? (
              <img src={activeImage} alt={item.title} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400">
                No image available
              </div>
            )}
          </div>

          {images.length > 1 ? (
            <div className="grid grid-cols-5 gap-2.5">
              {images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`aspect-square overflow-hidden rounded-xl border-2 transition-all cursor-pointer ${
                    idx === selectedImageIdx
                      ? 'border-indigo-600 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${item.title} thumbnail ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Item Information */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200">
                {item.category}
              </span>
              <StatusBadge status={item.condition} />
              <StatusBadge status={item.status} />
            </div>

            <h2 className="text-[22px] font-bold tracking-tight text-slate-900">{item.title}</h2>

            <p className="text-[15px] leading-relaxed text-slate-600 whitespace-pre-line">
              {item.description}
            </p>

            <div className="space-y-2.5 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-indigo-600 shrink-0" />
                <span>
                  Pickup location: <strong className="text-slate-900">{item.area}, {item.city}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Calendar className="h-4 w-4 text-sky-600 shrink-0" />
                <span>
                  Available: <strong className="text-slate-900">{startStr}</strong> to{' '}
                  <strong className="text-slate-900">{endStr}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-indigo-600 shrink-0" />
                <span>
                  Max borrow duration:{' '}
                  <strong className="text-slate-900">{item.maxBorrowDays} days</strong>
                </span>
              </div>
            </div>

            {/* Owner Card */}
            {item.owner ? (
              <Link
                to={`/users/${item.owner.id}`}
                className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3.5 hover:border-indigo-200 transition-colors"
              >
                {item.owner.profileImage ? (
                  <img
                    src={item.owner.profileImage}
                    alt={item.owner.name}
                    className="h-10 w-10 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
                    {item.owner.name?.charAt(0) || 'N'}
                  </div>
                )}
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-900">{item.owner.name}</p>
                  <p className="text-xs text-slate-500">
                    {item.owner.area}, {item.owner.city} • View profile & reviews →
                  </p>
                </div>
              </Link>
            ) : null}

            {/* Owner Actions OR Borrow Request Action */}
            {isOwner ? (
              <div className="flex flex-wrap gap-3 pt-3 border-t border-slate-100">
                <Button size="md" icon={Edit3} onClick={() => setIsEditOpen(true)}>
                  Edit Listing
                </Button>
                <Button
                  size="md"
                  variant="secondary"
                  icon={Power}
                  disabled={item.status === 'BORROWED' || actionLoading}
                  onClick={handleToggleStatus}
                >
                  {item.status === 'AVAILABLE' ? 'Deactivate' : 'Activate'}
                </Button>
                <Button
                  size="md"
                  variant="danger"
                  icon={Trash2}
                  disabled={item.status === 'BORROWED' || actionLoading}
                  onClick={() => setIsDeleteOpen(true)}
                >
                  Delete
                </Button>
              </div>
            ) : sentRequest ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>Borrowing request sent!</span>
                </div>
                <Link
                  to={`/requests/${sentRequest.id}`}
                  className="inline-block font-semibold text-indigo-700 hover:underline"
                >
                  View Request #{sentRequest.id} →
                </Link>
              </div>
            ) : item.status === 'AVAILABLE' ? (
              <div className="pt-3 border-t border-slate-100">
                {user ? (
                  <Button
                    size="lg"
                    className="w-full"
                    icon={Send}
                    onClick={() => setIsBorrowModalOpen(true)}
                  >
                    Borrow Item
                  </Button>
                ) : (
                  <Link to="/login" className="block">
                    <Button size="lg" className="w-full" icon={Send}>
                      Sign In to Borrow Item
                    </Button>
                  </Link>
                )}
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <Info className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  This item is currently {item.status.toLowerCase()} and cannot be requested right
                  now.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title="Edit Item Listing"
        maxWidth="max-w-2xl"
      >
        <ItemForm
          initialValues={item}
          onSubmit={handleUpdate}
          onCancel={() => setIsEditOpen(false)}
          submitLabel="Save Changes"
        />
      </Modal>

      {/* Borrow Request Modal */}
      {isBorrowModalOpen ? (
        <BorrowRequestModal
          isOpen={isBorrowModalOpen}
          onClose={() => setIsBorrowModalOpen(false)}
          item={item}
          onSuccess={(created) => setSentRequest(created)}
        />
      ) : null}

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Delete Item Listing"
        subtitle="This action cannot be undone."
        footer={
          <>
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={actionLoading}>
              Cancel
            </Button>
            <Button variant="danger" loading={actionLoading} onClick={handleDelete}>
              Delete Listing
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Are you sure you want to permanently delete <strong>{item.title}</strong>?
        </p>
      </Modal>
    </div>
  );
}
