import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  MapPin,
  Package,
  Plus,
  Power,
  Trash2,
} from 'lucide-react';
import {
  deleteItem,
  fetchMyItems,
  toggleItemStatus,
  updateItem,
  updateItemAvailability,
} from '../api/itemService';
import {
  Button,
  CardSkeletonGrid,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  StatusBadge,
} from '../components';
import ItemForm from '../components/ItemForm';

const STATUS_TABS = ['ALL', 'AVAILABLE', 'BORROWED', 'UNAVAILABLE'];

export default function MyListingsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 6,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingItem, setEditingItem] = useState(null);
  const [availabilityItem, setAvailabilityItem] = useState(null);
  const [availabilityForm, setAvailabilityForm] = useState({
    availabilityStart: '',
    availabilityEnd: '',
    maxBorrowDays: 7,
  });
  const [availabilityError, setAvailabilityError] = useState('');
  const [deletingItem, setDeletingItem] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const refreshListings = useCallback(() => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let active = true;

    fetchMyItems({
      page,
      limit: 6,
      status: statusFilter !== 'ALL' ? statusFilter : undefined,
    })
      .then((data) => {
        if (!active) return;
        setItems(data.items || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
        setError('');
      })
      .catch((err) => {
        if (active) {
          setError(err?.response?.data?.message || 'Failed to load your listings.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, statusFilter, refreshTick]);

  const handleFilterChange = (tab) => {
    setLoading(true);
    setStatusFilter(tab);
    setPage(1);
  };

  const handleEditSubmit = async (payload) => {
    if (!editingItem) return;
    await updateItem(editingItem.id, payload);
    setEditingItem(null);
    refreshListings();
  };

  const openAvailabilityModal = (item) => {
    setAvailabilityItem(item);
    setAvailabilityForm({
      availabilityStart: String(item.availabilityStart || '').slice(0, 10),
      availabilityEnd: String(item.availabilityEnd || '').slice(0, 10),
      maxBorrowDays: item.maxBorrowDays || 7,
    });
    setAvailabilityError('');
  };

  const handleAvailabilitySubmit = async (e) => {
    e.preventDefault();
    if (!availabilityItem) return;
    if (new Date(availabilityForm.availabilityEnd) < new Date(availabilityForm.availabilityStart)) {
      setAvailabilityError('End date must be on or after start date.');
      return;
    }

    setBusyId(availabilityItem.id);
    try {
      await updateItemAvailability(availabilityItem.id, {
        availabilityStart: availabilityForm.availabilityStart,
        availabilityEnd: availabilityForm.availabilityEnd,
        maxBorrowDays: Number(availabilityForm.maxBorrowDays),
      });
      setAvailabilityItem(null);
      refreshListings();
    } catch (err) {
      setAvailabilityError(err?.response?.data?.message || 'Failed to update availability.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleStatus = async (item) => {
    setBusyId(item.id);
    setError('');
    try {
      await toggleItemStatus(item.id);
      refreshListings();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update listing status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingItem) return;
    setBusyId(deletingItem.id);
    try {
      await deleteItem(deletingItem.id);
      setDeletingItem(null);
      refreshListings();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete listing.');
      setDeletingItem(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Owner Console"
        title="My Listings"
        subtitle="Manage items you share, update availability calendars, or toggle listing status."
        actions={
          <Link to="/add-item">
            <Button size="md" icon={Plus}>
              Add New Item
            </Button>
          </Link>
        }
      />

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => handleFilterChange(tab)}
                className={`min-h-[40px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab === 'ALL' ? 'All Items' : tab.charAt(0) + tab.slice(1).toLowerCase()}
              </button>
            );
          })}
        </div>

        <span className="text-sm font-medium text-slate-500">
          Total: <strong className="text-slate-900">{pagination.total}</strong> listings
        </span>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      {loading ? (
        <CardSkeletonGrid count={6} columnsClass="sm:grid-cols-2 lg:grid-cols-3" />
      ) : items.length > 0 ? (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const imgSrc = item.images?.[0];
              const startStr = String(item.availabilityStart || '').slice(0, 10);
              const endStr = String(item.availabilityEnd || '').slice(0, 10);
              const isBusy = busyId === item.id;

              return (
                <article
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
                >
                  <Link
                    to={`/items/${item.id}`}
                    className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 block"
                  >
                    {imgSrc ? (
                      <img src={imgSrc} alt={item.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-indigo-50 text-indigo-600 font-semibold">
                        {item.category}
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 shadow-xs">
                      {item.category}
                    </span>
                    <div className="absolute right-3 top-3">
                      <StatusBadge status={item.status} className="bg-white/95 shadow-xs" />
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/items/${item.id}`}
                        className="text-[18px] leading-snug font-bold text-slate-900 hover:text-indigo-600 line-clamp-1"
                      >
                        {item.title}
                      </Link>
                      <StatusBadge status={item.condition} className="shrink-0" />
                    </div>

                    <p className="text-sm text-slate-600 line-clamp-2 flex-1">{item.description}</p>

                    <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                        <span>
                          {item.area}, {item.city}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-sky-600" />
                        <span>
                          {startStr} → {endStr} (Max {item.maxBorrowDays}d)
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      <Link to={`/items/${item.id}`}>
                        <Button size="sm" variant="outline" icon={Eye}>
                          View
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="outline"
                        icon={Edit3}
                        onClick={() => setEditingItem(item)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        icon={Calendar}
                        onClick={() => openAvailabilityModal(item)}
                      >
                        Dates
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={Power}
                        disabled={item.status === 'BORROWED' || isBusy}
                        onClick={() => handleToggleStatus(item)}
                      >
                        {item.status === 'AVAILABLE' ? 'Deactivate' : 'Activate'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        icon={Trash2}
                        disabled={item.status === 'BORROWED' || isBusy}
                        onClick={() => setDeletingItem(item)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <Button
                size="sm"
                variant="outline"
                icon={ChevronLeft}
                disabled={!pagination.hasPrevPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-xs font-medium text-slate-600">
                Page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong>
              </span>
              <Button
                size="sm"
                variant="outline"
                icon={ChevronRight}
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon={Package}
          image="/images/ui/empty-state.svg"
          imageAlt="No listed items yet"
          title="No listings found"
          description="Create your first item listing so neighbors nearby can discover it."
          actionLabel="Add New Item"
          onAction={() => navigate('/add-item')}
        />
      )}

      {/* Edit Item Modal */}
      <Modal
        isOpen={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        title="Edit Item Listing"
        maxWidth="max-w-2xl"
      >
        {editingItem ? (
          <ItemForm
            initialValues={editingItem}
            onSubmit={handleEditSubmit}
            onCancel={() => setEditingItem(null)}
            submitLabel="Save Changes"
          />
        ) : null}
      </Modal>

      {/* Update Availability Modal */}
      <Modal
        isOpen={Boolean(availabilityItem)}
        onClose={() => setAvailabilityItem(null)}
        title="Update Availability"
        subtitle={availabilityItem?.title}
        footer={
          <>
            <Button variant="outline" onClick={() => setAvailabilityItem(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="availability-form"
              loading={Boolean(availabilityItem && busyId === availabilityItem.id)}
            >
              Update Availability
            </Button>
          </>
        }
      >
        <form id="availability-form" onSubmit={handleAvailabilitySubmit} className="space-y-4">
          {availabilityError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {availabilityError}
            </div>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Start Date"
              type="date"
              value={availabilityForm.availabilityStart}
              onChange={(e) =>
                setAvailabilityForm((p) => ({ ...p, availabilityStart: e.target.value }))
              }
              required
            />
            <Input
              label="End Date"
              type="date"
              value={availabilityForm.availabilityEnd}
              onChange={(e) =>
                setAvailabilityForm((p) => ({ ...p, availabilityEnd: e.target.value }))
              }
              required
            />
          </div>
          <Input
            label="Maximum Borrow Duration (Days)"
            type="number"
            min={1}
            max={90}
            value={availabilityForm.maxBorrowDays}
            onChange={(e) =>
              setAvailabilityForm((p) => ({ ...p, maxBorrowDays: e.target.value }))
            }
            required
          />
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        title="Delete Item Listing"
        subtitle="This action permanently removes the item listing."
        footer={
          <>
            <Button variant="outline" onClick={() => setDeletingItem(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={Boolean(deletingItem && busyId === deletingItem.id)}
              onClick={handleDeleteConfirm}
            >
              Delete Listing
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Are you sure you want to delete <strong>{deletingItem?.title}</strong>?
        </p>
      </Modal>
    </div>
  );
}
