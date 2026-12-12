import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_sharecircle_items';
process.env.JWT_EXPIRES_IN = '1h';

const { default: prisma } = await import('../src/config/prisma.js');
const { default: app } = await import('../src/app.js');

function pickFields(record, select) {
  if (!record) return null;
  if (!select) return { ...record };
  const result = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled && key in record) {
      result[key] = record[key];
    }
  }
  return result;
}

describe('Item Management CRUD API', () => {
  const usersStore = [];
  const itemsStore = [];
  let nextUserId = 1;
  let nextItemId = 1;
  let server;
  let baseUrl;

  let origUserFindUnique;
  let origUserCreate;
  let origItemCreate;
  let origItemCount;
  let origItemFindMany;
  let origItemFindUnique;
  let origItemUpdate;
  let origItemDelete;

  let ownerCookie = '';
  let otherCookie = '';
  let createdItemId;

  function matchesWhere(item, where = {}) {
    if (where.ownerId !== undefined && item.ownerId !== where.ownerId) return false;
    if (where.category !== undefined && item.category !== where.category) return false;
    if (where.status !== undefined && item.status !== where.status) return false;
    if (where.OR) {
      const matched = where.OR.some((clause) => {
        const [[field, cond]] = Object.entries(clause);
        return String(item[field] || '')
          .toLowerCase()
          .includes(String(cond.contains || '').toLowerCase());
      });
      if (!matched) return false;
    }
    return true;
  }

  function attachOwner(item, include) {
    if (!item) return null;
    const result = { ...item };
    if (include?.owner) {
      const owner = usersStore.find((u) => u.id === item.ownerId);
      result.owner = pickFields(owner, include.owner.select);
    }
    return result;
  }

  before(async () => {
    origUserFindUnique = prisma.user.findUnique;
    origUserCreate = prisma.user.create;
    origItemCreate = prisma.item.create;
    origItemCount = prisma.item.count;
    origItemFindMany = prisma.item.findMany;
    origItemFindUnique = prisma.item.findUnique;
    origItemUpdate = prisma.item.update;
    origItemDelete = prisma.item.delete;

    prisma.user.findUnique = async ({ where, select }) => {
      const found = usersStore.find((u) =>
        where.id !== undefined ? u.id === where.id : u.email === where.email
      );
      return pickFields(found, select);
    };

    prisma.user.create = async ({ data, select }) => {
      const created = {
        id: nextUserId++,
        ...data,
        phone: data.phone ?? null,
        profileImage: data.profileImage ?? null,
        role: data.role ?? 'USER',
        createdAt: new Date(),
      };
      usersStore.push(created);
      return pickFields(created, select);
    };

    prisma.item.create = async ({ data, include }) => {
      const created = {
        id: nextItemId++,
        ...data,
        createdAt: new Date(),
      };
      itemsStore.push(created);
      return attachOwner(created, include);
    };

    prisma.item.count = async ({ where } = {}) => {
      return itemsStore.filter((item) => matchesWhere(item, where)).length;
    };

    prisma.item.findMany = async ({ where, skip = 0, take = 9, include } = {}) => {
      const filtered = itemsStore
        .filter((item) => matchesWhere(item, where))
        .sort((a, b) => b.id - a.id)
        .slice(skip, skip + take);
      return filtered.map((item) => attachOwner(item, include));
    };

    prisma.item.findUnique = async ({ where, include }) => {
      const found = itemsStore.find((item) => item.id === where.id);
      return attachOwner(found, include);
    };

    prisma.item.update = async ({ where, data, include }) => {
      const idx = itemsStore.findIndex((item) => item.id === where.id);
      itemsStore[idx] = { ...itemsStore[idx], ...data };
      return attachOwner(itemsStore[idx], include);
    };

    prisma.item.delete = async ({ where }) => {
      const idx = itemsStore.findIndex((item) => item.id === where.id);
      const [removed] = itemsStore.splice(idx, 1);
      return removed;
    };

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://localhost:${server.address().port}/api`;
        resolve();
      });
    });

    const regA = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Owner User',
        email: 'owner@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Indiranagar',
      }),
    });
    ownerCookie = (regA.headers.get('set-cookie') || '').split(';')[0];

    const regB = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Other User',
        email: 'other@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Koramangala',
      }),
    });
    otherCookie = (regB.headers.get('set-cookie') || '').split(';')[0];
  });

  after(async () => {
    prisma.user.findUnique = origUserFindUnique;
    prisma.user.create = origUserCreate;
    prisma.item.create = origItemCreate;
    prisma.item.count = origItemCount;
    prisma.item.findMany = origItemFindMany;
    prisma.item.findUnique = origItemFindUnique;
    prisma.item.update = origItemUpdate;
    prisma.item.delete = origItemDelete;
    await new Promise((resolve) => server.close(resolve));
  });

  it('blocks unauthenticated users from creating or managing items', async () => {
    const res = await fetch(`${baseUrl}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Unauthorized Item' }),
    });
    assert.equal(res.status, 401);

    const myRes = await fetch(`${baseUrl}/items/my`);
    assert.equal(myRes.status, 401);
  });

  it('rejects invalid categories, dates, and raw base64 image files', async () => {
    const badCat = await fetch(`${baseUrl}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        title: 'Test Drill',
        category: 'InvalidCategory',
        description: 'A solid cordless drill for home projects.',
        condition: 'GOOD',
        images: ['https://res.cloudinary.com/demo/image/upload/drill.jpg'],
        city: 'Bengaluru',
        area: 'Indiranagar',
        availabilityStart: '2026-12-15',
        availabilityEnd: '2026-12-20',
        maxBorrowDays: 5,
      }),
    });
    assert.equal(badCat.status, 400);

    const badImg = await fetch(`${baseUrl}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        title: 'Test Drill',
        category: 'Tools',
        description: 'A solid cordless drill for home projects.',
        condition: 'GOOD',
        images: ['data:image/png;base64,iVBORw0KGgo='],
        city: 'Bengaluru',
        area: 'Indiranagar',
        availabilityStart: '2026-12-15',
        availabilityEnd: '2026-12-20',
        maxBorrowDays: 5,
      }),
    });
    assert.equal(badImg.status, 400);
  });

  it('validates uploaded file MIME types on /api/items/upload', async () => {
    const form = new FormData();
    form.append('images', new Blob(['not an image'], { type: 'text/plain' }), 'notes.txt');

    const res = await fetch(`${baseUrl}/items/upload`, {
      method: 'POST',
      headers: { Cookie: ownerCookie },
      body: form,
    });
    const data = await res.json();
    assert.equal(res.status, 400);
    assert.match(data.message, /JPEG, PNG, and WebP/i);
  });

  it('creates item listings and supports paginated listing & details lookup', async () => {
    const createRes = await fetch(`${baseUrl}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        title: 'MacBook Pro 14 M3',
        category: 'Laptops',
        description: '16GB RAM, 512GB SSD, great for hackathons or remote workshops.',
        condition: 'LIKE_NEW',
        images: [
          'https://res.cloudinary.com/demo/image/upload/laptop1.jpg',
          'https://res.cloudinary.com/demo/image/upload/laptop2.jpg',
        ],
        city: 'Bengaluru',
        area: 'Indiranagar',
        availabilityStart: '2026-12-12',
        availabilityEnd: '2027-01-30',
        maxBorrowDays: 7,
      }),
    });

    const createdData = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(createdData.item.title, 'MacBook Pro 14 M3');
    assert.equal(createdData.item.status, 'AVAILABLE');
    assert.equal(createdData.item.images.length, 2);
    createdItemId = createdData.item.id;

    // Add a second item to test pagination
    await fetch(`${baseUrl}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        title: 'Trek FX2 Hybrid Bicycle',
        category: 'Bicycles',
        description: 'Well-maintained hybrid commuter bicycle with helmet and lock.',
        condition: 'GOOD',
        images: ['https://res.cloudinary.com/demo/image/upload/bike.jpg'],
        city: 'Bengaluru',
        area: 'Indiranagar',
        availabilityStart: '2026-12-12',
        availabilityEnd: '2027-02-15',
        maxBorrowDays: 5,
      }),
    });

    const listRes = await fetch(`${baseUrl}/items?page=1&limit=1`);
    const listData = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listData.items.length, 1);
    assert.equal(listData.pagination.total, 2);
    assert.equal(listData.pagination.totalPages, 2);
    assert.equal(listData.pagination.hasNextPage, true);

    const myRes = await fetch(`${baseUrl}/items/my?page=1&limit=10`, {
      headers: { Cookie: ownerCookie },
    });
    const myData = await myRes.json();
    assert.equal(myRes.status, 200);
    assert.equal(myData.items.length, 2);

    const detailRes = await fetch(`${baseUrl}/items/${createdItemId}`);
    const detailData = await detailRes.json();
    assert.equal(detailRes.status, 200);
    assert.equal(detailData.item.owner.name, 'Owner User');
  });

  it('prevents non-owners from editing, toggling, or deleting another user listing', async () => {
    const editRes = await fetch(`${baseUrl}/items/${createdItemId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: otherCookie },
      body: JSON.stringify({ title: 'Hijacked Title' }),
    });
    assert.equal(editRes.status, 403);

    const statusRes = await fetch(`${baseUrl}/items/${createdItemId}/status`, {
      method: 'PATCH',
      headers: { Cookie: otherCookie },
    });
    assert.equal(statusRes.status, 403);

    const delRes = await fetch(`${baseUrl}/items/${createdItemId}`, {
      method: 'DELETE',
      headers: { Cookie: otherCookie },
    });
    assert.equal(delRes.status, 403);
  });

  it('allows owner to edit, activate/deactivate, update availability, and delete listing', async () => {
    const editRes = await fetch(`${baseUrl}/items/${createdItemId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        title: 'MacBook Pro 14 M3 (Updated)',
        maxBorrowDays: 10,
      }),
    });
    const editData = await editRes.json();
    assert.equal(editRes.status, 200);
    assert.equal(editData.item.title, 'MacBook Pro 14 M3 (Updated)');
    assert.equal(editData.item.maxBorrowDays, 10);

    const deactivateRes = await fetch(`${baseUrl}/items/${createdItemId}/status`, {
      method: 'PATCH',
      headers: { Cookie: ownerCookie },
    });
    const deactivateData = await deactivateRes.json();
    assert.equal(deactivateRes.status, 200);
    assert.equal(deactivateData.item.status, 'UNAVAILABLE');

    const activateRes = await fetch(`${baseUrl}/items/${createdItemId}/status`, {
      method: 'PATCH',
      headers: { Cookie: ownerCookie },
    });
    const activateData = await activateRes.json();
    assert.equal(activateRes.status, 200);
    assert.equal(activateData.item.status, 'AVAILABLE');

    const availRes = await fetch(`${baseUrl}/items/${createdItemId}/availability`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        availabilityStart: '2026-12-20',
        availabilityEnd: '2027-03-01',
        maxBorrowDays: 14,
      }),
    });
    const availData = await availRes.json();
    assert.equal(availRes.status, 200);
    assert.equal(availData.item.maxBorrowDays, 14);

    const delRes = await fetch(`${baseUrl}/items/${createdItemId}`, {
      method: 'DELETE',
      headers: { Cookie: ownerCookie },
    });
    assert.equal(delRes.status, 200);

    const missingRes = await fetch(`${baseUrl}/items/${createdItemId}`);
    assert.equal(missingRes.status, 404);
  });
});
