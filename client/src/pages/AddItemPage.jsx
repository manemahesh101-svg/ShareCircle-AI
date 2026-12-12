import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components';
import ItemForm from '../components/ItemForm';
import { createItem } from '../api/itemService';
import { useAuth } from '../context/useAuth';

export default function AddItemPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleCreate = async (payload) => {
    const created = await createItem(payload);
    navigate(`/items/${created.id}`, { replace: true });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        backTo="/my-listings"
        backLabel="Back to My Listings"
        eyebrow="Share with Neighbors"
        title="Add New Item"
        subtitle="List a physical item you own so neighbors nearby can discover and request to borrow it."
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
        <ItemForm
          defaultCity={user?.city || ''}
          defaultArea={user?.area || ''}
          onSubmit={handleCreate}
          onCancel={() => navigate('/my-listings')}
          submitLabel="Create Listing"
        />
      </div>
    </div>
  );
}
