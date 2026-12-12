import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_sharecircle_reviews';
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

describe('Rating and Review API', () => {
  const usersStore = [];
  const itemsStore = [
    {
      id: 1,
      ownerId: 1,
      title: 'Bosch Cordless Drill',
      category: 'Tools',
    },
  ];
  const transactionsStore = [];
  const reviewsStore = [];

  let nextUserId = 1;
  let nextReviewId = 1;
  let server;
  let baseUrl;

  let ownerCookie = '';
  let borrowerCookie = '';
  let bystanderCookie = '';
  let ownerId;
  let borrowerId;

  let origUserFindUnique;
  let origUserCreate;
  let origTxFindUnique;
  let origReviewAggregate;
  let origReviewCount;
  let origReviewFindMany;
  let origReviewFindUnique;
  let origReviewCreate;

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

  before(async () => {
    origUserFindUnique = prisma.user.findUnique;
    origUserCreate = prisma.user.create;
    origTxFindUnique = prisma.transaction.findUnique;
    origReviewAggregate = prisma.review.aggregate;
    origReviewCount = prisma.review.count;
    origReviewFindMany = prisma.review.findMany;
    origReviewFindUnique = prisma.review.findUnique;
    origReviewCreate = prisma.review.create;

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

    prisma.transaction.findUnique = async ({ where }) => {
      return transactionsStore.find((t) => t.id === where.id) || null;
    };

    prisma.review.aggregate = async ({ where }) => {
      const matched = reviewsStore.filter((r) => r.reviewedUserId === where.reviewedUserId);
      const count = matched.length;
      const avg = count > 0 ? matched.reduce((acc, r) => acc + r.rating, 0) / count : null;
      return {
        _avg: { rating: avg },
        _count: { id: count },
      };
    };

    prisma.review.count = async ({ where }) =>
      reviewsStore.filter((r) =>
        where.reviewedUserId !== undefined
          ? r.reviewedUserId === where.reviewedUserId
          : r.reviewerId === where.reviewerId
      ).length;

    prisma.review.findMany = async ({ where, skip = 0, take = 9, include }) => {
      return reviewsStore
        .filter((r) =>
          where.reviewedUserId !== undefined
            ? r.reviewedUserId === where.reviewedUserId
            : r.reviewerId === where.reviewerId
        )
        .sort((a, b) => b.id - a.id)
        .slice(skip, skip + take)
        .map((r) => hydrateReview(r, include));
    };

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
      const created = {
        id: nextReviewId++,
        ...data,
        createdAt: new Date(),
      };
      reviewsStore.push(created);
      return hydrateReview(created, include);
    };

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
        name: 'Priya Owner',
        email: 'priya.owner@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Indiranagar',
      }),
    });
    ownerId = (await regOwner.json()).user.id;
    ownerCookie = (regOwner.headers.get('set-cookie') || '').split(';')[0];

    const regBorrower = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aarav Borrower',
        email: 'aarav.borrower@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Domlur',
      }),
    });
    borrowerId = (await regBorrower.json()).user.id;
    borrowerCookie = (regBorrower.headers.get('set-cookie') || '').split(';')[0];

    const regBystander = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bystander',
        email: 'bystander.rev@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Ulsoor',
      }),
    });
    bystanderCookie = (regBystander.headers.get('set-cookie') || '').split(';')[0];

    transactionsStore.push(
      {
        id: 101,
        requestId: 1,
        itemId: 1,
        borrowerId,
        ownerId,
        borrowDate: new Date('2026-12-01T00:00:00Z'),
        expectedReturnDate: new Date('2026-12-03T00:00:00Z'),
        actualReturnDate: new Date('2026-12-03T00:00:00Z'),
        status: 'COMPLETED',
      },
      {
        id: 102,
        requestId: 2,
        itemId: 1,
        borrowerId,
        ownerId,
        borrowDate: new Date('2026-12-10T00:00:00Z'),
        expectedReturnDate: new Date('2026-12-12T00:00:00Z'),
        actualReturnDate: null,
        status: 'ACTIVE',
      },
      {
        id: 103,
        requestId: 3,
        itemId: 1,
        borrowerId,
        ownerId,
        borrowDate: new Date('2026-12-04T00:00:00Z'),
        expectedReturnDate: new Date('2026-12-06T00:00:00Z'),
        actualReturnDate: new Date('2026-12-06T00:00:00Z'),
        status: 'COMPLETED',
      }
    );
  });

  after(async () => {
    prisma.user.findUnique = origUserFindUnique;
    prisma.user.create = origUserCreate;
    prisma.transaction.findUnique = origTxFindUnique;
    prisma.review.aggregate = origReviewAggregate;
    prisma.review.count = origReviewCount;
    prisma.review.findMany = origReviewFindMany;
    prisma.review.findUnique = origReviewFindUnique;
    prisma.review.create = origReviewCreate;
    await new Promise((resolve) => server.close(resolve));
  });

  it('validates authentication, rating range, transaction completion, and participant permissions', async () => {
    const unauth = await fetch(`${baseUrl}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactionId: 101, rating: 5 }),
    });
    assert.equal(unauth.status, 401);

    const badRating = await fetch(`${baseUrl}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: borrowerCookie },
      body: JSON.stringify({ transactionId: 101, rating: 6 }),
    });
    assert.equal(badRating.status, 400);

    const incompleteTx = await fetch(`${baseUrl}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: borrowerCookie },
      body: JSON.stringify({ transactionId: 102, rating: 5 }),
    });
    assert.equal(incompleteTx.status, 400);

    const nonParticipant = await fetch(`${baseUrl}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bystanderCookie },
      body: JSON.stringify({ transactionId: 101, rating: 4 }),
    });
    assert.equal(nonParticipant.status, 403);
  });

  it('submits reviews, blocks duplicate reviews, and computes average rating on public profile', async () => {
    // Borrower rates Owner 5 stars on tx 101
    const r1 = await fetch(`${baseUrl}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: borrowerCookie },
      body: JSON.stringify({
        transactionId: 101,
        rating: 5,
        comment: 'Smooth pickup and great condition!',
      }),
    });
    const d1 = await r1.json();
    assert.equal(r1.status, 201);
    assert.equal(d1.review.reviewedUserId, ownerId);

    // Duplicate review from same borrower for same transaction blocked
    const dup = await fetch(`${baseUrl}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: borrowerCookie },
      body: JSON.stringify({ transactionId: 101, rating: 4 }),
    });
    assert.equal(dup.status, 409);

    // Owner can also review Borrower on tx 101
    const r2 = await fetch(`${baseUrl}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ transactionId: 101, rating: 5, comment: 'Returned cleanly.' }),
    });
    assert.equal(r2.status, 201);

    // Borrower rates Owner 4 stars on tx 103 -> owner avg should be (5 + 4)/2 = 4.5
    const r3 = await fetch(`${baseUrl}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: borrowerCookie },
      body: JSON.stringify({ transactionId: 103, rating: 4 }),
    });
    assert.equal(r3.status, 201);

    const publicProfileRes = await fetch(`${baseUrl}/reviews/user/${ownerId}`);
    const publicProfileData = await publicProfileRes.json();
    assert.equal(publicProfileRes.status, 200);
    assert.equal(publicProfileData.ratingSummary.averageRating, 4.5);
    assert.equal(publicProfileData.ratingSummary.totalReviews, 2);
    assert.equal(publicProfileData.reviews.length, 2);
    assert.equal('email' in publicProfileData.user, false);
    assert.equal('password' in publicProfileData.user, false);

    // Authenticated user review history (given vs received)
    const myGivenRes = await fetch(`${baseUrl}/reviews/my?type=given`, {
      headers: { Cookie: borrowerCookie },
    });
    const myGivenData = await myGivenRes.json();
    assert.equal(myGivenRes.status, 200);
    assert.equal(myGivenData.reviews.length, 2);
    assert.equal(myGivenData.ratingSummary.averageRating, 5);
    assert.equal(myGivenData.ratingSummary.totalReviews, 1);
  });
});
