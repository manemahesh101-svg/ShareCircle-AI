import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'supertest_audit_secret_key_for_sharecircle';
process.env.JWT_EXPIRES_IN = '1h';

const { default: prisma } = await import('../src/config/prisma.js');
const { default: app } = await import('../src/app.js');
const { calculateHaversineDistanceKm } = await import('../src/utils/locationUtils.js');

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

describe('Complete Supertest End-to-End Audit Suite', () => {
  const usersStore = [];
  const itemsStore = [];
  const requestsStore = [];
  const transactionsStore = [];
  const reviewsStore = [];

  let nextIds = { user: 1, item: 1, req: 1, tx: 1, review: 1 };
  const originals = {};

  function hydrateItem(item, include) {
    if (!item) return null;
    const out = { ...item };
    if (include?.owner) {
      const owner = usersStore.find((u) => u.id === item.ownerId);
      out.owner = owner ? pickFields(owner, include.owner.select) : null;
    }
    return out;
  }

  function hydrateRequest(reqRecord, include) {
    if (!reqRecord) return null;
    const out = { ...reqRecord };
    if (include?.item) {
      const item = itemsStore.find((i) => i.id === reqRecord.itemId);
      if (item) {
        const owner = usersStore.find((u) => u.id === item.ownerId);
        const fullItem = { ...item, owner };
        out.item = include.item.select ? pickFields(fullItem, include.item.select) : fullItem;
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
      out.borrower = pickFields(
        usersStore.find((u) => u.id === txRecord.borrowerId),
        include.borrower.select
      );
    }
    if (include?.owner) {
      out.owner = pickFields(
        usersStore.find((u) => u.id === txRecord.ownerId),
        include.owner.select
      );
    }
    if (include?.request) {
      out.request = pickFields(
        requestsStore.find((r) => r.id === txRecord.requestId),
        include.request.select
      );
    }
    if (include?.reviews) {
      out.reviews = reviewsStore
        .filter((r) => r.transactionId === txRecord.id)
        .map((r) => pickFields(r, include.reviews.select));
    }
    return out;
  }

  function hydrateReview(review, include) {
    if (!review) return null;
    const out = { ...review };
    if (include?.reviewer) {
      out.reviewer = pickFields(
        usersStore.find((u) => u.id === review.reviewerId),
        include.reviewer.select
      );
    }
    if (include?.reviewedUser) {
      out.reviewedUser = pickFields(
        usersStore.find((u) => u.id === review.reviewedUserId),
        include.reviewedUser.select
      );
    }
    if (include?.transaction) {
      const tx = transactionsStore.find((t) => t.id === review.transactionId);
      if (tx) {
        const item = itemsStore.find((i) => i.id === tx.itemId);
        out.transaction = pickFields({ ...tx, item }, include.transaction.select);
      }
    }
    return out;
  }

  function matchItemWhere(item, where = {}) {
    if (where.id?.in && !where.id.in.includes(item.id)) return false;
    if (where.ownerId !== undefined) {
      if (typeof where.ownerId === 'number' && item.ownerId !== where.ownerId) return false;
      if (where.ownerId?.not !== undefined && item.ownerId === where.ownerId.not) return false;
    }
    if (where.category && item.category !== where.category) return false;
    if (where.condition && item.condition !== where.condition) return false;
    if (where.status && item.status !== where.status) return false;
    if (
      where.city?.contains &&
      !item.city.toLowerCase().includes(where.city.contains.toLowerCase())
    ) {
      return false;
    }
    if (
      where.area?.contains &&
      !item.area.toLowerCase().includes(where.area.contains.toLowerCase())
    ) {
      return false;
    }
    if (where.availabilityEnd?.gte && item.availabilityEnd < where.availabilityEnd.gte) {
      return false;
    }
    if (where.availabilityStart?.lte && item.availabilityStart > where.availabilityStart.lte) {
      return false;
    }
    if (where.maxBorrowDays?.gte && item.maxBorrowDays < where.maxBorrowDays.gte) {
      return false;
    }
    if (where.OR) {
      const ok = where.OR.some((c) => {
        const [[field, cond]] = Object.entries(c);
        return String(item[field] || '')
          .toLowerCase()
          .includes(String(cond.contains || '').toLowerCase());
      });
      if (!ok) return false;
    }
    return true;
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
    if (where.OR && !where.OR.some((sub) => matchTxWhere(t, sub))) return false;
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

  function flattenSql(strings, values) {
    let sql = '';
    const flatValues = [];
    for (let i = 0; i < strings.length; i += 1) {
      sql += strings[i];
      if (i < values.length) {
        const val = values[i];
        if (val && typeof val === 'object' && Array.isArray(val.strings)) {
          const nested = flattenSql(val.strings, val.values || []);
          sql += nested.sql;
          flatValues.push(...nested.values);
        } else {
          sql += '?';
          flatValues.push(val);
        }
      }
    }
    return { sql, values: flatValues };
  }

  before(() => {
    originals.user = { ...prisma.user };
    originals.item = { ...prisma.item };
    originals.borrowRequest = { ...prisma.borrowRequest };
    originals.transaction = { ...prisma.transaction };
    originals.review = { ...prisma.review };
    originals.$transaction = prisma.$transaction;
    originals.$queryRaw = prisma.$queryRaw;

    prisma.user.findUnique = async ({ where, select }) => {
      const found = usersStore.find((u) =>
        where.id !== undefined ? u.id === where.id : u.email === where.email
      );
      return pickFields(found, select);
    };
    prisma.user.create = async ({ data, select }) => {
      if (usersStore.some((u) => u.email === data.email)) {
        const err = new Error('Duplicate email');
        err.code = 'P2002';
        throw err;
      }
      const created = {
        id: nextIds.user++,
        ...data,
        phone: data.phone ?? null,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        profileImage: data.profileImage ?? null,
        role: data.role ?? 'USER',
        createdAt: new Date(),
      };
      usersStore.push(created);
      return pickFields(created, select);
    };
    prisma.user.update = async ({ where, data, select }) => {
      const idx = usersStore.findIndex((u) => u.id === where.id);
      usersStore[idx] = { ...usersStore[idx], ...data };
      return pickFields(usersStore[idx], select);
    };

    prisma.item.create = async ({ data, include }) => {
      const created = { id: nextIds.item++, ...data, createdAt: new Date() };
      itemsStore.push(created);
      return hydrateItem(created, include);
    };
    prisma.item.count = async ({ where } = {}) =>
      itemsStore.filter((i) => matchItemWhere(i, where)).length;
    prisma.item.findMany = async ({ where, skip = 0, take = 50, orderBy, include } = {}) => {
      let rows = itemsStore.filter((i) => matchItemWhere(i, where));
      if (orderBy?.createdAt === 'desc') {
        rows = [...rows].sort((a, b) => b.createdAt - a.createdAt);
      }
      return rows.slice(skip, skip + take).map((i) => hydrateItem(i, include));
    };
    prisma.item.findUnique = async ({ where, select, include }) => {
      const found = itemsStore.find((i) => i.id === where.id);
      if (!found) return null;
      return select ? pickFields(found, select) : hydrateItem(found, include);
    };
    prisma.item.update = async ({ where, data, include }) => {
      const idx = itemsStore.findIndex((i) => i.id === where.id);
      itemsStore[idx] = { ...itemsStore[idx], ...data };
      return hydrateItem(itemsStore[idx], include);
    };
    prisma.item.delete = async ({ where }) => {
      const idx = itemsStore.findIndex((i) => i.id === where.id);
      const [removed] = itemsStore.splice(idx, 1);
      return removed;
    };

    prisma.borrowRequest.create = async ({ data, include }) => {
      const created = { id: nextIds.req++, ...data, createdAt: new Date() };
      requestsStore.push(created);
      return hydrateRequest(created, include);
    };
    prisma.borrowRequest.count = async ({ where } = {}) =>
      requestsStore.filter((r) => matchReqWhere(r, where)).length;
    prisma.borrowRequest.findMany = async ({ where, skip = 0, take = 9, include } = {}) =>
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
        const err = new Error('Unique constraint on requestId');
        err.code = 'P2002';
        throw err;
      }
      const created = { id: nextIds.tx++, actualReturnDate: null, ...data };
      transactionsStore.push(created);
      return hydrateTransaction(created, include);
    };
    prisma.transaction.count = async ({ where } = {}) =>
      transactionsStore.filter((t) => matchTxWhere(t, where)).length;
    prisma.transaction.findMany = async ({ where, skip = 0, take = 9, include } = {}) =>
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

    prisma.review.aggregate = async ({ where }) => {
      const matched = reviewsStore.filter((r) => r.reviewedUserId === where.reviewedUserId);
      const count = matched.length;
      const avg = count > 0 ? matched.reduce((acc, r) => acc + r.rating, 0) / count : null;
      return { _avg: { rating: avg }, _count: { id: count } };
    };
    prisma.review.count = async ({ where }) =>
      reviewsStore.filter((r) =>
        where.reviewedUserId !== undefined
          ? r.reviewedUserId === where.reviewedUserId
          : r.reviewerId === where.reviewerId
      ).length;
    prisma.review.findMany = async ({ where, skip = 0, take = 9, include }) =>
      reviewsStore
        .filter((r) =>
          where.reviewedUserId !== undefined
            ? r.reviewedUserId === where.reviewedUserId
            : r.reviewerId === where.reviewerId
        )
        .sort((a, b) => b.id - a.id)
        .slice(skip, skip + take)
        .map((r) => hydrateReview(r, include));
    prisma.review.findUnique = async ({ where, select }) => {
      const composite = where.transactionId_reviewerId;
      const found = composite
        ? reviewsStore.find(
            (r) =>
              r.transactionId === composite.transactionId && r.reviewerId === composite.reviewerId
          )
        : reviewsStore.find((r) => r.id === where.id);
      return found ? (select ? pickFields(found, select) : { ...found }) : null;
    };
    prisma.review.create = async ({ data, include }) => {
      const created = { id: nextIds.review++, ...data, createdAt: new Date() };
      reviewsStore.push(created);
      return hydrateReview(created, include);
    };

    prisma.$transaction = async (fn) => fn(prisma);
    prisma.$queryRaw = async (strings, ...rawValues) => {
      const { sql, values } = flattenSql(strings, rawValues);
      if (sql.includes('FOR UPDATE')) {
        return [{ id: Number(values[0]) || 1, status: 'AVAILABLE' }];
      }
      if (sql.includes('INNER JOIN users u')) {
        const beforeCos = sql.split('COS(RADIANS(?))')[0];
        const latParamIdx = beforeCos.split('?').length - 1;
        const refLat = Number(values[latParamIdx]);
        const refLng = Number(values[latParamIdx + 1]);
        const isCount = sql.includes('COUNT(*)');
        let radiusLimit = null;
        if (sql.includes('<= ?')) {
          const beforeRadius = sql.split('<= ?')[0];
          radiusLimit = Number(values[beforeRadius.split('?').length - 1]);
        }

        const matched = itemsStore
          .filter((item) => {
            if (sql.includes("i.status = 'AVAILABLE'") && item.status !== 'AVAILABLE') {
              return false;
            }
            const owner = usersStore.find((u) => u.id === item.ownerId);
            const dist = calculateHaversineDistanceKm(
              refLat,
              refLng,
              owner?.latitude,
              owner?.longitude
            );
            if (radiusLimit !== null && (dist === null || dist > radiusLimit)) return false;
            return true;
          })
          .map((item) => {
            const owner = usersStore.find((u) => u.id === item.ownerId);
            return {
              id: item.id,
              dist:
                calculateHaversineDistanceKm(refLat, refLng, owner?.latitude, owner?.longitude) ??
                999999,
            };
          })
          .sort((a, b) => a.dist - b.dist);

        if (isCount) return [{ total: BigInt(matched.length) }];
        const limit = Number(values[values.length - 2]) || 9;
        const offset = Number(values[values.length - 1]) || 0;
        return matched.slice(offset, offset + limit).map((r) => ({ id: r.id }));
      }
      return [{ 1: 1 }];
    };
  });

  after(() => {
    Object.assign(prisma.user, originals.user);
    Object.assign(prisma.item, originals.item);
    Object.assign(prisma.borrowRequest, originals.borrowRequest);
    Object.assign(prisma.transaction, originals.transaction);
    Object.assign(prisma.review, originals.review);
    prisma.$transaction = originals.$transaction;
    prisma.$queryRaw = originals.$queryRaw;
  });

  it('runs complete Supertest workflow across all 15 features and security invariants', async () => {
    const ownerAgent = request.agent(app);
    const borrowerAgent = request.agent(app);
    const bystanderAgent = request.agent(app);

    // Health check
    const health = await request(app).get('/api/health').expect(200);
    assert.equal(health.body.status, 'ok');

    // 1. Registration, password hashing, and cookie security
    await ownerAgent
      .post('/api/auth/register')
      .send({
        name: 'Priya Nair',
        email: 'priya@audit.dev',
        password: 'password123',
        confirmPassword: 'mismatch',
        city: 'Bengaluru',
        area: 'Indiranagar',
      })
      .expect(400);

    const regOwner = await ownerAgent
      .post('/api/auth/register')
      .send({
        name: 'Priya Nair',
        email: 'priya@audit.dev',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Indiranagar',
      })
      .expect(201);
    assert.equal('password' in regOwner.body.user, false);
    assert.match(regOwner.headers['set-cookie'][0], /HttpOnly/i);
    assert.notEqual(usersStore[0].password, 'password123');

    // Duplicate email blocked
    await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Dup',
        email: 'priya@audit.dev',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Indiranagar',
      })
      .expect(409);

    // 2. JWT authentication & logout
    await request(app).get('/api/auth/me').expect(401);
    await request(app)
      .get('/api/auth/me')
      .set('Cookie', 'sharecircle_token=tampered.jwt.token')
      .expect(401);

    await ownerAgent.get('/api/auth/me').expect(200);
    await ownerAgent.post('/api/auth/logout').expect(200);
    await ownerAgent.get('/api/auth/me').expect(401);

    // Login back in
    await ownerAgent
      .post('/api/auth/login')
      .send({ email: 'priya@audit.dev', password: 'wrong' })
      .expect(401);
    await ownerAgent
      .post('/api/auth/login')
      .send({ email: 'priya@audit.dev', password: 'password123' })
      .expect(200);

    // Register borrower & bystander
    const regBorrower = await borrowerAgent
      .post('/api/auth/register')
      .send({
        name: 'Aarav Mehta',
        email: 'aarav@audit.dev',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Domlur',
      })
      .expect(201);

    await bystanderAgent
      .post('/api/auth/register')
      .send({
        name: 'Kabir Bystander',
        email: 'kabir@audit.dev',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Whitefield',
      })
      .expect(201);

    // 3. Profile management + coordinates
    const profRes = await ownerAgent
      .put('/api/users/profile')
      .send({
        name: 'Priya S. Nair',
        phone: '+91 98200 11223',
        latitude: 12.9784,
        longitude: 77.6408,
      })
      .expect(200);
    assert.equal(profRes.body.user.name, 'Priya S. Nair');

    await borrowerAgent
      .put('/api/users/profile')
      .send({ latitude: 12.961, longitude: 77.6387 })
      .expect(200);

    // 4-6. Upload validation, Item CRUD & ownership
    await ownerAgent
      .post('/api/items/upload')
      .attach('images', Buffer.from('not-an-image'), {
        filename: 'evil.txt',
        contentType: 'text/plain',
      })
      .expect(400);

    const drillRes = await ownerAgent
      .post('/api/items')
      .send({
        title: 'Bosch Cordless Hammer Drill',
        category: 'Tools',
        description: '18V cordless drill machine with bits and battery.',
        condition: 'LIKE_NEW',
        images: ['https://res.cloudinary.com/demo/image/upload/drill.jpg'],
        city: 'Bengaluru',
        area: 'Indiranagar',
        availabilityStart: '2026-12-10',
        availabilityEnd: '2027-02-28',
        maxBorrowDays: 5,
      })
      .expect(201);
    const drillId = drillRes.body.item.id;

    // Non-owner cannot edit or delete
    await bystanderAgent
      .put(`/api/items/${drillId}`)
      .send({ title: 'Hacked' })
      .expect(403);
    await bystanderAgent.delete(`/api/items/${drillId}`).expect(403);

    // Create & delete a disposable item
    const tempRes = await ownerAgent
      .post('/api/items')
      .send({
        title: 'Temporary Lamp',
        category: 'Other',
        description: 'Desk lamp for temporary test deletion.',
        condition: 'GOOD',
        images: ['https://res.cloudinary.com/demo/image/upload/lamp.jpg'],
        city: 'Bengaluru',
        area: 'Indiranagar',
        availabilityStart: '2026-12-10',
        availabilityEnd: '2027-01-20',
        maxBorrowDays: 3,
      })
      .expect(201);
    await ownerAgent.delete(`/api/items/${tempRes.body.item.id}`).expect(200);
    await request(app).get(`/api/items/${tempRes.body.item.id}`).expect(404);

    // 7-8. Search, Filters & Nearby Discovery
    const searchRes = await borrowerAgent
      .get('/api/items?search=Drill&category=Tools&sort=nearest&radiusKm=5&availableOnly=true')
      .expect(200);
    assert.equal(searchRes.body.items.length, 1);
    assert.ok(searchRes.body.items[0].distanceKm < 3);
    assert.equal('latitude' in searchRes.body.items[0].owner, false);
    assert.equal('email' in searchRes.body.items[0].owner, false);

    // 9. Smart AI Matching
    const aiRes = await borrowerAgent
      .post('/api/ai/match')
      .send({ query: 'I need a drill machine for two days near my location.' })
      .expect(200);
    assert.equal(aiRes.body.parsedQuery.category, 'Tools');
    assert.equal(aiRes.body.parsedQuery.durationDays, 2);
    assert.equal(aiRes.body.recommendations.length, 1);
    assert.ok(aiRes.body.recommendations[0].matchPercentage >= 90);

    // 10-13. Borrowing Request, Accept/Reject, Transaction, Return Confirmation
    const todayStr = new Date().toISOString().slice(0, 10);
    const inTwoDaysStr = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    // Self-borrow blocked
    await ownerAgent
      .post('/api/requests')
      .send({ itemId: drillId, startDate: todayStr, endDate: inTwoDaysStr })
      .expect(400);

    const req1 = await borrowerAgent
      .post('/api/requests')
      .send({
        itemId: drillId,
        startDate: todayStr,
        endDate: inTwoDaysStr,
        message: 'Mounting shelves today.',
      })
      .expect(201);

    const req2 = await bystanderAgent
      .post('/api/requests')
      .send({ itemId: drillId, startDate: todayStr, endDate: inTwoDaysStr })
      .expect(201);

    // Accept req1 -> creates ACTIVE transaction & marks item BORROWED
    const accepted = await ownerAgent
      .patch(`/api/requests/${req1.body.request.id}/accept`)
      .expect(200);
    const txId = accepted.body.request.transaction.id;
    assert.equal(accepted.body.request.item.status, 'BORROWED');

    // Double-booking req2 blocked
    await ownerAgent.patch(`/api/requests/${req2.body.request.id}/accept`).expect(400);
    await ownerAgent.patch(`/api/requests/${req2.body.request.id}/reject`).expect(200);

    // Unavailable/borrowed item excluded from AI recommendations
    const aiWhileBorrowed = await borrowerAgent
      .post('/api/ai/match')
      .send({ query: 'I need a drill machine for two days near my location.' })
      .expect(200);
    assert.equal(aiWhileBorrowed.body.recommendations.length, 0);

    // Unauthorized return actions blocked
    await bystanderAgent.get(`/api/transactions/${txId}`).expect(403);
    await ownerAgent.patch(`/api/transactions/${txId}/request-return`).expect(403);

    // Borrower initiates return -> item stays BORROWED
    const retReq = await borrowerAgent
      .patch(`/api/transactions/${txId}/request-return`)
      .expect(200);
    assert.equal(retReq.body.transaction.status, 'RETURN_REQUESTED');
    assert.equal(retReq.body.transaction.item.status, 'BORROWED');

    // Borrower cannot confirm return
    await borrowerAgent.patch(`/api/transactions/${txId}/confirm-return`).expect(403);

    // Owner confirms return -> COMPLETED & item AVAILABLE again
    const confirmed = await ownerAgent
      .patch(`/api/transactions/${txId}/confirm-return`)
      .expect(200);
    assert.equal(confirmed.body.transaction.status, 'COMPLETED');
    assert.ok(confirmed.body.transaction.actualReturnDate);
    assert.equal(confirmed.body.transaction.item.status, 'AVAILABLE');

    // 14. Overdue status check
    const overdueTx = await prisma.transaction.create({
      data: {
        requestId: 8888,
        itemId: drillId,
        borrowerId: regBorrower.body.user.id,
        ownerId: regOwner.body.user.id,
        borrowDate: new Date(Date.now() - 4 * 86400000),
        expectedReturnDate: new Date(Date.now() - 1 * 86400000),
        status: 'ACTIVE',
      },
    });
    const overdueRes = await borrowerAgent.get(`/api/transactions/${overdueTx.id}`).expect(200);
    assert.equal(overdueRes.body.transaction.status, 'OVERDUE');

    // 15. Rating & Review + duplicate prevention
    await borrowerAgent
      .post('/api/reviews')
      .send({ transactionId: txId, rating: 5, comment: 'Great neighbor!' })
      .expect(201);
    await borrowerAgent
      .post('/api/reviews')
      .send({ transactionId: txId, rating: 4 })
      .expect(409);

    const publicOwner = await request(app)
      .get(`/api/reviews/user/${regOwner.body.user.id}`)
      .expect(200);
    assert.equal(publicOwner.body.ratingSummary.averageRating, 5);
    assert.equal(publicOwner.body.ratingSummary.totalReviews, 1);
  });
});
