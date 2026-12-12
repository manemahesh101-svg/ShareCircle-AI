import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_sharecircle_lifecycle';
process.env.JWT_EXPIRES_IN = '1h';

const { default: prisma } = await import('../src/config/prisma.js');
const { default: app } = await import('../src/app.js');

function pickFields(record, select) {
  if (!record) return null;
  if (!select) return { ...record };
  const result = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (!enabled || !(key in record)) continue;
    if (typeof enabled === 'object' && enabled.select && record[key]) {
      result[key] = pickFields(record[key], enabled.select);
    } else {
      result[key] = record[key];
    }
  }
  return result;
}

describe('Borrowing Request and Transaction Lifecycle API', () => {
  const usersStore = [];
  const itemsStore = [];
  const requestsStore = [];
  const transactionsStore = [];

  let nextUserId = 1;
  let nextItemId = 1;
  let nextRequestId = 1;
  let nextTxId = 1;
  let server;
  let baseUrl;

  let ownerCookie = '';
  let borrowerCookie = '';
  let bystanderCookie = '';
  let ownerId;
  let borrowerId;

  let availableItemId;
  let unavailableItemId;

  let origUserFindUnique;
  let origUserCreate;
  let origItemCreate;
  let origItemFindUnique;
  let origItemUpdate;
  let origReqCreate;
  let origReqCount;
  let origReqFindMany;
  let origReqFindFirst;
  let origReqFindUnique;
  let origReqUpdate;
  let origTxCreate;
  let origTxCount;
  let origTxFindMany;
  let origTxFindFirst;
  let origTxFindUnique;
  let origTxUpdate;
  let origTxUpdateMany;
  let origTransaction;
  let origQueryRaw;

  function hydrateRequest(reqRecord, include) {
    if (!reqRecord) return null;
    const out = { ...reqRecord };
    if (include?.item) {
      const item = itemsStore.find((i) => i.id === reqRecord.itemId);
      if (item) {
        const owner = usersStore.find((u) => u.id === item.ownerId);
        const itemWithOwner = { ...item, owner };
        out.item = include.item.select
          ? pickFields(itemWithOwner, include.item.select)
          : itemWithOwner;
      }
    }
    if (include?.borrower) {
      const b = usersStore.find((u) => u.id === reqRecord.borrowerId);
      out.borrower = pickFields(b, include.borrower.select);
    }
    if (include?.transaction) {
      const tx = transactionsStore.find((t) => t.requestId === reqRecord.id) || null;
      out.transaction = tx ? pickFields(tx, include.transaction.select) : null;
    }
    return out;
  }

  function hydrateTransaction(txRecord, include) {
    if (!txRecord) return null;
    const out = { ...txRecord };
    if (include?.item) {
      const item = itemsStore.find((i) => i.id === txRecord.itemId);
      out.item = item ? pickFields(item, include.item.select) : null;
    }
    if (include?.borrower) {
      const b = usersStore.find((u) => u.id === txRecord.borrowerId);
      out.borrower = pickFields(b, include.borrower.select);
    }
    if (include?.owner) {
      const o = usersStore.find((u) => u.id === txRecord.ownerId);
      out.owner = pickFields(o, include.owner.select);
    }
    if (include?.request) {
      const r = requestsStore.find((req) => req.id === txRecord.requestId);
      out.request = r ? pickFields(r, include.request.select) : null;
    }
    return out;
  }

  function matchReqWhere(r, where = {}) {
    if (where.borrowerId !== undefined && r.borrowerId !== where.borrowerId) return false;
    if (where.itemId !== undefined && r.itemId !== where.itemId) return false;
    if (where.id?.not !== undefined && r.id === where.id.not) return false;
    if (where.item?.ownerId !== undefined) {
      const item = itemsStore.find((i) => i.id === r.itemId);
      if (!item || item.ownerId !== where.item.ownerId) return false;
    }
    if (where.status !== undefined) {
      if (typeof where.status === 'string' && r.status !== where.status) return false;
      if (where.status?.in && !where.status.in.includes(r.status)) return false;
    }
    if (where.startDate instanceof Date && r.startDate.getTime() !== where.startDate.getTime()) {
      return false;
    }
    if (where.endDate instanceof Date && r.endDate.getTime() !== where.endDate.getTime()) {
      return false;
    }
    if (where.startDate?.lte && r.startDate > where.startDate.lte) return false;
    if (where.endDate?.gte && r.endDate < where.endDate.gte) return false;
    return true;
  }

  function matchTxWhere(t, where = {}) {
    if (where.id !== undefined) {
      if (typeof where.id === 'number' && t.id !== where.id) return false;
      if (where.id?.not !== undefined && t.id === where.id.not) return false;
    }
    if (where.itemId !== undefined && t.itemId !== where.itemId) return false;
    if (where.borrowerId !== undefined && t.borrowerId !== where.borrowerId) return false;
    if (where.ownerId !== undefined && t.ownerId !== where.ownerId) return false;
    if (where.OR) {
      const matched = where.OR.some((sub) => matchTxWhere(t, sub));
      if (!matched) return false;
    }
    if (where.status !== undefined) {
      if (typeof where.status === 'string' && t.status !== where.status) return false;
      if (where.status?.in && !where.status.in.includes(t.status)) return false;
    }
    if (where.borrowDate?.lte && t.borrowDate > where.borrowDate.lte) return false;
    if (where.expectedReturnDate?.gte && t.expectedReturnDate < where.expectedReturnDate.gte) {
      return false;
    }
    if (where.expectedReturnDate?.lt && !(t.expectedReturnDate < where.expectedReturnDate.lt)) {
      return false;
    }
    return true;
  }

  before(async () => {
    origUserFindUnique = prisma.user.findUnique;
    origUserCreate = prisma.user.create;
    origItemCreate = prisma.item.create;
    origItemFindUnique = prisma.item.findUnique;
    origItemUpdate = prisma.item.update;
    origReqCreate = prisma.borrowRequest.create;
    origReqCount = prisma.borrowRequest.count;
    origReqFindMany = prisma.borrowRequest.findMany;
    origReqFindFirst = prisma.borrowRequest.findFirst;
    origReqFindUnique = prisma.borrowRequest.findUnique;
    origReqUpdate = prisma.borrowRequest.update;
    origTxCreate = prisma.transaction.create;
    origTxCount = prisma.transaction.count;
    origTxFindMany = prisma.transaction.findMany;
    origTxFindFirst = prisma.transaction.findFirst;
    origTxFindUnique = prisma.transaction.findUnique;
    origTxUpdate = prisma.transaction.update;
    origTxUpdateMany = prisma.transaction.updateMany;
    origTransaction = prisma.$transaction;
    origQueryRaw = prisma.$queryRaw;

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
      const created = { id: nextItemId++, ...data, createdAt: new Date() };
      itemsStore.push(created);
      const out = { ...created };
      if (include?.owner) {
        out.owner = pickFields(
          usersStore.find((u) => u.id === created.ownerId),
          include.owner.select
        );
      }
      return out;
    };
    prisma.item.findUnique = async ({ where, select }) => {
      const found = itemsStore.find((i) => i.id === where.id);
      return select ? pickFields(found, select) : found ? { ...found } : null;
    };
    prisma.item.update = async ({ where, data }) => {
      const idx = itemsStore.findIndex((i) => i.id === where.id);
      itemsStore[idx] = { ...itemsStore[idx], ...data };
      return { ...itemsStore[idx] };
    };

    prisma.borrowRequest.create = async ({ data, include }) => {
      const created = { id: nextRequestId++, ...data, createdAt: new Date() };
      requestsStore.push(created);
      return hydrateRequest(created, include);
    };
    prisma.borrowRequest.count = async ({ where } = {}) =>
      requestsStore.filter((r) => matchReqWhere(r, where)).length;
    prisma.borrowRequest.findMany = async ({ where, skip = 0, take = 8, include } = {}) =>
      requestsStore
        .filter((r) => matchReqWhere(r, where))
        .sort((a, b) => b.id - a.id)
        .slice(skip, skip + take)
        .map((r) => hydrateRequest(r, include));
    prisma.borrowRequest.findFirst = async ({ where, select } = {}) => {
      const found = requestsStore.find((r) => matchReqWhere(r, where));
      return found ? (select ? pickFields(found, select) : { ...found }) : null;
    };
    prisma.borrowRequest.findUnique = async ({ where, include } = {}) => {
      const found = requestsStore.find((r) => r.id === where.id);
      return hydrateRequest(found, include);
    };
    prisma.borrowRequest.update = async ({ where, data, include }) => {
      const idx = requestsStore.findIndex((r) => r.id === where.id);
      requestsStore[idx] = { ...requestsStore[idx], ...data };
      return hydrateRequest(requestsStore[idx], include);
    };

    prisma.transaction.create = async ({ data, include }) => {
      if (transactionsStore.some((t) => t.requestId === data.requestId)) {
        const err = new Error('Duplicate requestId');
        err.code = 'P2002';
        throw err;
      }
      const created = {
        id: nextTxId++,
        actualReturnDate: null,
        ...data,
      };
      transactionsStore.push(created);
      return hydrateTransaction(created, include);
    };
    prisma.transaction.count = async ({ where } = {}) =>
      transactionsStore.filter((t) => matchTxWhere(t, where)).length;
    prisma.transaction.findMany = async ({ where, skip = 0, take = 8, include } = {}) =>
      transactionsStore
        .filter((t) => matchTxWhere(t, where))
        .sort((a, b) => b.id - a.id)
        .slice(skip, skip + take)
        .map((t) => hydrateTransaction(t, include));
    prisma.transaction.findFirst = async ({ where, select } = {}) => {
      const found = transactionsStore.find((t) => matchTxWhere(t, where));
      return found ? (select ? pickFields(found, select) : { ...found }) : null;
    };
    prisma.transaction.findUnique = async ({ where, include } = {}) => {
      const found = transactionsStore.find((t) => t.id === where.id);
      return hydrateTransaction(found, include);
    };
    prisma.transaction.update = async ({ where, data, include }) => {
      const idx = transactionsStore.findIndex((t) => t.id === where.id);
      transactionsStore[idx] = { ...transactionsStore[idx], ...data };
      return hydrateTransaction(transactionsStore[idx], include);
    };
    prisma.transaction.updateMany = async ({ where, data }) => {
      let count = 0;
      for (let i = 0; i < transactionsStore.length; i += 1) {
        if (matchTxWhere(transactionsStore[i], where)) {
          transactionsStore[i] = { ...transactionsStore[i], ...data };
          count += 1;
        }
      }
      return { count };
    };

    prisma.$queryRaw = async () => [{ id: 1 }];
    prisma.$transaction = async (fn) => fn(prisma);

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://localhost:${server.address().port}/api`;
        resolve();
      });
    });

    const regOwner = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Item Owner',
        email: 'itemowner@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Indiranagar',
      }),
    });
    const ownerJson = await regOwner.json();
    ownerId = ownerJson.user.id;
    ownerCookie = (regOwner.headers.get('set-cookie') || '').split(';')[0];

    const regBorrower = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Borrower User',
        email: 'borrower@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Domlur',
      }),
    });
    const borrowerJson = await regBorrower.json();
    borrowerId = borrowerJson.user.id;
    borrowerCookie = (regBorrower.headers.get('set-cookie') || '').split(';')[0];

    const regBystander = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bystander User',
        email: 'bystander@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Ulsoor',
      }),
    });
    bystanderCookie = (regBystander.headers.get('set-cookie') || '').split(';')[0];

    const itemRes = await fetch(`${baseUrl}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        title: 'Canon Mirrorless Camera',
        category: 'Electronics',
        description: 'Great camera with 50mm prime lens and battery.',
        condition: 'LIKE_NEW',
        images: ['https://res.cloudinary.com/demo/image/upload/camera.jpg'],
        city: 'Bengaluru',
        area: 'Indiranagar',
        availabilityStart: '2026-12-10',
        availabilityEnd: '2027-02-28',
        maxBorrowDays: 5,
      }),
    });
    availableItemId = (await itemRes.json()).item.id;

    const itemRes2 = await fetch(`${baseUrl}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        title: 'Inactive Blender',
        category: 'Home Appliances',
        description: 'Currently unavailable kitchen blender.',
        condition: 'GOOD',
        images: ['https://res.cloudinary.com/demo/image/upload/blender.jpg'],
        city: 'Bengaluru',
        area: 'Indiranagar',
        availabilityStart: '2026-12-10',
        availabilityEnd: '2027-02-28',
        maxBorrowDays: 5,
      }),
    });
    unavailableItemId = (await itemRes2.json()).item.id;
    await fetch(`${baseUrl}/items/${unavailableItemId}/status`, {
      method: 'PATCH',
      headers: { Cookie: ownerCookie },
    });
  });

  after(async () => {
    prisma.user.findUnique = origUserFindUnique;
    prisma.user.create = origUserCreate;
    prisma.item.create = origItemCreate;
    prisma.item.findUnique = origItemFindUnique;
    prisma.item.update = origItemUpdate;
    prisma.borrowRequest.create = origReqCreate;
    prisma.borrowRequest.count = origReqCount;
    prisma.borrowRequest.findMany = origReqFindMany;
    prisma.borrowRequest.findFirst = origReqFindFirst;
    prisma.borrowRequest.findUnique = origReqFindUnique;
    prisma.borrowRequest.update = origReqUpdate;
    prisma.transaction.create = origTxCreate;
    prisma.transaction.count = origTxCount;
    prisma.transaction.findMany = origTxFindMany;
    prisma.transaction.findFirst = origTxFindFirst;
    prisma.transaction.findUnique = origTxFindUnique;
    prisma.transaction.update = origTxUpdate;
    prisma.transaction.updateMany = origTxUpdateMany;
    prisma.$transaction = origTransaction;
    prisma.$queryRaw = origQueryRaw;
    await new Promise((resolve) => server.close(resolve));
  });

  it('enforces borrowing request validation rules', async () => {
    // 1. Cannot borrow own item
    const selfRes = await fetch(`${baseUrl}/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        itemId: availableItemId,
        startDate: '2026-12-15',
        endDate: '2026-12-17',
      }),
    });
    assert.equal(selfRes.status, 400);

    // 2. Start date must be before end date
    const orderRes = await fetch(`${baseUrl}/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: borrowerCookie },
      body: JSON.stringify({
        itemId: availableItemId,
        startDate: '2026-12-18',
        endDate: '2026-12-16',
      }),
    });
    assert.equal(orderRes.status, 400);

    // 3. Dates outside item availability
    const rangeRes = await fetch(`${baseUrl}/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: borrowerCookie },
      body: JSON.stringify({
        itemId: availableItemId,
        startDate: '2027-03-05',
        endDate: '2027-03-07',
      }),
    });
    assert.equal(rangeRes.status, 400);

    // 4. Exceeding maxBorrowDays (5 days)
    const maxDaysRes = await fetch(`${baseUrl}/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: borrowerCookie },
      body: JSON.stringify({
        itemId: availableItemId,
        startDate: '2026-12-15',
        endDate: '2026-12-23',
      }),
    });
    assert.equal(maxDaysRes.status, 400);

    // 5. Unavailable item cannot be requested
    const unavailRes = await fetch(`${baseUrl}/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: borrowerCookie },
      body: JSON.stringify({
        itemId: unavailableItemId,
        startDate: '2026-12-15',
        endDate: '2026-12-17',
      }),
    });
    assert.equal(unavailRes.status, 400);
  });

  it('prevents duplicate identical requests and enforces request access permissions', async () => {
    const createRes = await fetch(`${baseUrl}/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: borrowerCookie },
      body: JSON.stringify({
        itemId: availableItemId,
        startDate: '2026-12-15',
        endDate: '2026-12-17',
        message: 'Need for a weekend family celebration.',
      }),
    });
    const createdData = await createRes.json();
    assert.equal(createRes.status, 201);
    const reqId = createdData.request.id;

    // Duplicate identical dates blocked
    const dupRes = await fetch(`${baseUrl}/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: borrowerCookie },
      body: JSON.stringify({
        itemId: availableItemId,
        startDate: '2026-12-15',
        endDate: '2026-12-17',
      }),
    });
    assert.equal(dupRes.status, 409);

    // Bystander cannot access or modify
    const bystanderView = await fetch(`${baseUrl}/requests/${reqId}`, {
      headers: { Cookie: bystanderCookie },
    });
    assert.equal(bystanderView.status, 403);

    // Borrower cannot accept own request
    const borrowerAccept = await fetch(`${baseUrl}/requests/${reqId}/accept`, {
      method: 'PATCH',
      headers: { Cookie: borrowerCookie },
    });
    assert.equal(borrowerAccept.status, 403);

    // Borrower can cancel pending request
    const cancelRes = await fetch(`${baseUrl}/requests/${reqId}/cancel`, {
      method: 'PATCH',
      headers: { Cookie: borrowerCookie },
    });
    const cancelData = await cancelRes.json();
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelData.request.status, 'CANCELLED');
  });

  it('handles full accept -> transaction -> return request -> return confirm lifecycle and prevents double-booking', async () => {
    // Borrower sends Request A (starts today -> ACTIVE immediately)
    const todayStr = new Date().toISOString().slice(0, 10);
    const inTwoDaysStr = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const reqARes = await fetch(`${baseUrl}/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: borrowerCookie },
      body: JSON.stringify({
        itemId: availableItemId,
        startDate: todayStr,
        endDate: inTwoDaysStr,
        message: 'Picking up today!',
      }),
    });
    const reqA = (await reqARes.json()).request;

    // Bystander sends competing Request B for overlapping dates while A is pending
    const reqBRes = await fetch(`${baseUrl}/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bystanderCookie },
      body: JSON.stringify({
        itemId: availableItemId,
        startDate: todayStr,
        endDate: inTwoDaysStr,
      }),
    });
    const reqB = (await reqBRes.json()).request;

    // Owner accepts Request A -> Transaction created & Item becomes BORROWED
    const acceptRes = await fetch(`${baseUrl}/requests/${reqA.id}/accept`, {
      method: 'PATCH',
      headers: { Cookie: ownerCookie },
    });
    const acceptData = await acceptRes.json();
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptData.request.status, 'ACCEPTED');
    assert.equal(acceptData.request.item.status, 'BORROWED');
    assert.equal(acceptData.request.transaction.status, 'ACTIVE');

    const txId = acceptData.request.transaction.id;

    // Accepting competing Request B must fail (item cannot be double-booked)
    const acceptBRes = await fetch(`${baseUrl}/requests/${reqB.id}/accept`, {
      method: 'PATCH',
      headers: { Cookie: ownerCookie },
    });
    assert.equal(acceptBRes.status, 400);

    // Owner can reject Request B cleanly
    const rejectBRes = await fetch(`${baseUrl}/requests/${reqB.id}/reject`, {
      method: 'PATCH',
      headers: { Cookie: ownerCookie },
    });
    assert.equal((await rejectBRes.json()).request.status, 'REJECTED');

    // Bystander cannot view or alter the transaction
    const bystanderTx = await fetch(`${baseUrl}/transactions/${txId}`, {
      headers: { Cookie: bystanderCookie },
    });
    assert.equal(bystanderTx.status, 403);

    // Owner cannot initiate borrower return confirmation
    const ownerInitReturn = await fetch(`${baseUrl}/transactions/${txId}/request-return`, {
      method: 'PATCH',
      headers: { Cookie: ownerCookie },
    });
    assert.equal(ownerInitReturn.status, 403);

    // Borrower initiates return confirmation -> RETURN_REQUESTED, item STILL BORROWED
    const reqReturnRes = await fetch(`${baseUrl}/transactions/${txId}/request-return`, {
      method: 'PATCH',
      headers: { Cookie: borrowerCookie },
    });
    const reqReturnData = await reqReturnRes.json();
    assert.equal(reqReturnRes.status, 200);
    assert.equal(reqReturnData.transaction.status, 'RETURN_REQUESTED');
    assert.equal(reqReturnData.transaction.item.status, 'BORROWED');

    // Borrower cannot confirm own return
    const borrowerConfirm = await fetch(`${baseUrl}/transactions/${txId}/confirm-return`, {
      method: 'PATCH',
      headers: { Cookie: borrowerCookie },
    });
    assert.equal(borrowerConfirm.status, 403);

    // Owner confirms return -> COMPLETED, actualReturnDate set, item AVAILABLE again
    const confirmRes = await fetch(`${baseUrl}/transactions/${txId}/confirm-return`, {
      method: 'PATCH',
      headers: { Cookie: ownerCookie },
    });
    const confirmData = await confirmRes.json();
    assert.equal(confirmRes.status, 200);
    assert.equal(confirmData.transaction.status, 'COMPLETED');
    assert.ok(confirmData.transaction.actualReturnDate);
    assert.equal(confirmData.transaction.item.status, 'AVAILABLE');

    // History endpoint includes completed transaction
    const historyRes = await fetch(`${baseUrl}/transactions/history`, {
      headers: { Cookie: borrowerCookie },
    });
    const historyData = await historyRes.json();
    assert.equal(historyRes.status, 200);
    assert.equal(historyData.transactions.some((t) => t.id === txId), true);
  });

  it('automatically calculates OVERDUE status when expectedReturnDate is in the past', async () => {
    const pastBorrow = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    const pastDue = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);

    const overdueTx = await prisma.transaction.create({
      data: {
        requestId: 9999,
        itemId: availableItemId,
        borrowerId,
        ownerId,
        borrowDate: pastBorrow,
        expectedReturnDate: pastDue,
        status: 'ACTIVE',
      },
    });

    const res = await fetch(`${baseUrl}/transactions/${overdueTx.id}`, {
      headers: { Cookie: borrowerCookie },
    });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.transaction.status, 'OVERDUE');
    assert.equal(data.transaction.isOverdue, true);
  });
});
