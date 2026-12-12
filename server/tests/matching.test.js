import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_sharecircle_matching';

const { default: prisma } = await import('../src/config/prisma.js');
const { default: app } = await import('../src/app.js');
const { parseUserRequirement } = await import('../src/services/matching.service.js');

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

describe('Smart Matching Engine API & Service', () => {
  const ownersStore = [
    {
      id: 10,
      name: 'Priya Nair',
      city: 'Bengaluru',
      area: 'Indiranagar',
      latitude: 12.9784,
      longitude: 77.6408,
      profileImage: null,
    },
    {
      id: 11,
      name: 'Rohan Kulkarni',
      city: 'Bengaluru',
      area: 'Whitefield',
      latitude: 12.9698,
      longitude: 77.75,
      profileImage: null,
    },
  ];

  const itemsStore = [
    {
      id: 1,
      ownerId: 10,
      title: 'Bosch Cordless Hammer Drill',
      description: '18V power drill with masonry bits and charger.',
      category: 'Tools',
      condition: 'LIKE_NEW',
      images: ['https://res.cloudinary.com/demo/image/upload/drill.jpg'],
      city: 'Bengaluru',
      area: 'Indiranagar',
      availabilityStart: new Date('2026-12-01T00:00:00Z'),
      availabilityEnd: new Date('2027-02-15T00:00:00Z'),
      maxBorrowDays: 5,
      status: 'AVAILABLE',
      createdAt: new Date('2026-12-10T10:00:00Z'),
    },
    {
      id: 2,
      ownerId: 11,
      title: 'MacBook Pro 14 M3',
      description: 'Apple developer machine with 16GB RAM.',
      category: 'Laptops',
      condition: 'LIKE_NEW',
      images: ['https://res.cloudinary.com/demo/image/upload/laptop.jpg'],
      city: 'Bengaluru',
      area: 'Whitefield',
      availabilityStart: new Date('2026-12-01T00:00:00Z'),
      availabilityEnd: new Date('2027-02-15T00:00:00Z'),
      maxBorrowDays: 5,
      status: 'AVAILABLE',
      createdAt: new Date('2026-12-09T10:00:00Z'),
    },
    {
      id: 3,
      ownerId: 10,
      title: 'Yonex Badminton Racket Set',
      description: 'Two graphite rackets with net and shuttlecocks.',
      category: 'Sports Equipment',
      condition: 'GOOD',
      images: ['https://res.cloudinary.com/demo/image/upload/badminton.jpg'],
      city: 'Bengaluru',
      area: 'Indiranagar',
      availabilityStart: new Date('2026-12-01T00:00:00Z'),
      availabilityEnd: new Date('2027-02-15T00:00:00Z'),
      maxBorrowDays: 7,
      status: 'AVAILABLE',
      createdAt: new Date('2026-12-08T10:00:00Z'),
    },
    {
      id: 4,
      ownerId: 10,
      title: 'Trek FX2 Hybrid Bicycle',
      description: 'City commuter bike with lock.',
      category: 'Bicycles',
      condition: 'GOOD',
      images: ['https://res.cloudinary.com/demo/image/upload/bike.jpg'],
      city: 'Bengaluru',
      area: 'Indiranagar',
      availabilityStart: new Date('2026-12-01T00:00:00Z'),
      availabilityEnd: new Date('2027-02-15T00:00:00Z'),
      maxBorrowDays: 4,
      status: 'BORROWED',
      createdAt: new Date('2026-12-07T10:00:00Z'),
    },
  ];

  let server;
  let baseUrl;
  let origItemFindMany;

  before(async () => {
    origItemFindMany = prisma.item.findMany;

    prisma.item.findMany = async ({ where, take = 150, include } = {}) => {
      const filtered = itemsStore
        .filter((item) => {
          if (where?.status && item.status !== where.status) return false;
          if (where?.availabilityEnd?.gte && item.availabilityEnd < where.availabilityEnd.gte) {
            return false;
          }
          if (where?.ownerId?.not !== undefined && item.ownerId === where.ownerId.not) {
            return false;
          }
          return true;
        })
        .slice(0, take);

      return filtered.map((item) => {
        const out = { ...item };
        if (include?.owner) {
          const owner = ownersStore.find((o) => o.id === item.ownerId);
          out.owner = pickFields(owner, include.owner.select);
        }
        return out;
      });
    };

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://localhost:${server.address().port}/api`;
        resolve();
      });
    });
  });

  after(async () => {
    prisma.item.findMany = origItemFindMany;
    await new Promise((resolve) => server.close(resolve));
  });

  it('extracts item, category, duration, location, and borrow intent from natural language', () => {
    const parsed = parseUserRequirement('I need a drill machine for two days near my location.', {
      city: 'Bengaluru',
      area: 'Indiranagar',
    });

    assert.equal(parsed.category, 'Tools');
    assert.equal(parsed.durationDays, 2);
    assert.equal(parsed.intent, 'Borrow');
    assert.equal(parsed.location, 'Indiranagar, Bengaluru');
    assert.ok(parsed.keywords.includes('drill'));
    assert.ok(parsed.expandedKeywords.includes('cordless drill'));
  });

  it('handles exact matches with deterministic weighted scoring and reasons', async () => {
    const payload = {
      query: 'I need a drill machine for two days near my location.',
      lat: 12.9784,
      lng: 77.6408,
      city: 'Bengaluru',
      area: 'Indiranagar',
    };

    const res1 = await fetch(`${baseUrl}/ai/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data1 = await res1.json();

    assert.equal(res1.status, 200);
    assert.equal(data1.parsedQuery.category, 'Tools');
    assert.equal(data1.parsedQuery.durationDays, 2);
    assert.equal(data1.recommendations.length, 1);

    const top = data1.recommendations[0];
    assert.equal(top.item.title, 'Bosch Cordless Hammer Drill');
    assert.equal(top.matchPercentage, 100);
    assert.deepEqual(top.scoreBreakdown, {
      categorySimilarity: 100,
      locationScore: 100,
      availabilityScore: 100,
      durationScore: 100,
    });
    assert.match(top.reason, /Tools/i);
    assert.equal('latitude' in top.item.owner, false);

    // Deterministic check: repeated call returns exact same percentage
    const res2 = await fetch(`${baseUrl}/ai/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data2 = await res2.json();
    assert.equal(data2.recommendations[0].matchPercentage, top.matchPercentage);
  });

  it('handles partial matches via synonyms and duration compatibility', async () => {
    const res = await fetch(`${baseUrl}/ai/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'Looking for a notebook computer for 10 days',
        lat: 12.9784,
        lng: 77.6408,
      }),
    });
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(data.parsedQuery.category, 'Laptops');
    assert.equal(data.parsedQuery.durationDays, 10);
    assert.equal(data.recommendations.length, 1);

    const match = data.recommendations[0];
    assert.equal(match.item.title, 'MacBook Pro 14 M3');
    // Partial match: synonym hit in Laptops, farther away (Whitefield), maxBorrowDays 5 < 10
    assert.ok(match.matchPercentage > 40 && match.matchPercentage < 90);
    assert.equal(match.scoreBreakdown.durationScore, 25);
  });

  it('filters out unavailable/borrowed exact matches and suggests available alternatives', async () => {
    const res = await fetch(`${baseUrl}/ai/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'I need a bicycle for two days near my location.',
        lat: 12.9784,
        lng: 77.6408,
      }),
    });
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(data.parsedQuery.category, 'Bicycles');
    // Trek Bicycle is BORROWED, so it must NOT appear in recommendations
    assert.equal(data.recommendations.length, 0);
    // Related available category (Sports Equipment -> Yonex Badminton Set) suggested as alternative
    assert.ok(data.alternatives.length >= 1);
    assert.equal(data.alternatives[0].item.title, 'Yonex Badminton Racket Set');
    assert.match(data.alternatives[0].reason, /Suggested alternative/i);
  });

  it('returns sorted recommendations on GET /api/ai/recommendations', async () => {
    const res = await fetch(`${baseUrl}/ai/recommendations?lat=12.9784&lng=77.6408`);
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(data.recommendations.length, 3);
    assert.ok(
      data.recommendations[0].matchPercentage >= data.recommendations[1].matchPercentage
    );
    assert.ok(
      data.recommendations[1].matchPercentage >= data.recommendations[2].matchPercentage
    );
  });
});
