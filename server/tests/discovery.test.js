import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_sharecircle_discovery';
process.env.JWT_EXPIRES_IN = '1h';

const { default: prisma } = await import('../src/config/prisma.js');
const { default: app } = await import('../src/app.js');
const { calculateHaversineDistanceKm, getBoundingBox } = await import(
  '../src/utils/locationUtils.js'
);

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

describe('Item Discovery, Filtering, Sorting & Haversine Distance', () => {
  const usersStore = [
    {
      id: 1,
      name: 'Search User',
      email: 'searcher@example.com',
      password: 'hashed_password',
      phone: '+91 90000 00001',
      city: 'Bengaluru',
      area: 'Indiranagar',
      latitude: 12.9784,
      longitude: 77.6408,
      profileImage: null,
      role: 'USER',
      createdAt: new Date('2026-12-01T10:00:00Z'),
    },
    {
      id: 2,
      name: 'Nearby Owner',
      email: 'nearby@example.com',
      password: 'hashed_password',
      phone: '+91 90000 00002',
      city: 'Bengaluru',
      area: 'Domlur',
      latitude: 12.961,
      longitude: 77.6387,
      profileImage: null,
      role: 'USER',
      createdAt: new Date('2026-12-01T10:00:00Z'),
    },
    {
      id: 3,
      name: 'Far Owner',
      email: 'far@example.com',
      password: 'hashed_password',
      phone: '+91 90000 00003',
      city: 'Bengaluru',
      area: 'Whitefield',
      latitude: 12.9698,
      longitude: 77.75,
      profileImage: null,
      role: 'USER',
      createdAt: new Date('2026-12-01T10:00:00Z'),
    },
  ];

  const itemsStore = [
    {
      id: 10,
      ownerId: 3,
      title: 'ThinkPad X1 Carbon Laptop',
      description: 'Ultralight business laptop for coding and travel.',
      category: 'Laptops',
      condition: 'LIKE_NEW',
      images: ['https://res.cloudinary.com/demo/image/upload/thinkpad.jpg'],
      city: 'Bengaluru',
      area: 'Whitefield',
      availabilityStart: new Date('2026-12-01T00:00:00Z'),
      availabilityEnd: new Date('2027-02-01T00:00:00Z'),
      maxBorrowDays: 10,
      status: 'AVAILABLE',
      createdAt: new Date('2026-12-10T10:00:00Z'),
    },
    {
      id: 11,
      ownerId: 2,
      title: 'Bosch Hammer Drill',
      description: 'Cordless drill for quick home mounting.',
      category: 'Tools',
      condition: 'GOOD',
      images: ['https://res.cloudinary.com/demo/image/upload/drill.jpg'],
      city: 'Bengaluru',
      area: 'Domlur',
      availabilityStart: new Date('2026-12-01T00:00:00Z'),
      availabilityEnd: new Date('2027-01-15T00:00:00Z'),
      maxBorrowDays: 5,
      status: 'AVAILABLE',
      createdAt: new Date('2026-12-11T10:00:00Z'),
    },
    {
      id: 12,
      ownerId: 2,
      title: 'Expired Unavailable Book',
      description: 'Old book listing no longer available.',
      category: 'Books',
      condition: 'FAIR',
      images: ['https://res.cloudinary.com/demo/image/upload/book.jpg'],
      city: 'Bengaluru',
      area: 'Domlur',
      availabilityStart: new Date('2026-10-01T00:00:00Z'),
      availabilityEnd: new Date('2026-10-15T00:00:00Z'),
      maxBorrowDays: 7,
      status: 'UNAVAILABLE',
      createdAt: new Date('2026-12-12T08:00:00Z'),
    },
  ];

  let server;
  let baseUrl;
  let origCount;
  let origFindMany;
  let origQueryRaw;

  function filterItems(where = {}) {
    return itemsStore.filter((item) => {
      if (where.id?.in && !where.id.in.includes(item.id)) return false;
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
        const matched = where.OR.some((clause) => {
          const [[field, cond]] = Object.entries(clause);
          return String(item[field] || '')
            .toLowerCase()
            .includes(String(cond.contains || '').toLowerCase());
        });
        if (!matched) return false;
      }
      return true;
    });
  }

  before(async () => {
    origCount = prisma.item.count;
    origFindMany = prisma.item.findMany;
    origQueryRaw = prisma.$queryRaw;

    prisma.item.count = async ({ where } = {}) => filterItems(where).length;

    prisma.item.findMany = async ({ where, skip = 0, take = 50, orderBy, include } = {}) => {
      let rows = filterItems(where);
      if (orderBy?.createdAt === 'desc') {
        rows = [...rows].sort((a, b) => b.createdAt - a.createdAt);
      }
      rows = rows.slice(skip, skip + take);
      return rows.map((item) => {
        const result = { ...item };
        if (include?.owner) {
          const owner = usersStore.find((u) => u.id === item.ownerId);
          result.owner = pickFields(owner, include.owner.select);
        }
        return result;
      });
    };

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

    prisma.$queryRaw = async (templateStrings, ...rawValues) => {
      const { sql: sqlText, values } = flattenSql(templateStrings, rawValues);
      const refLat = Number(values.find((v) => Math.abs(Number(v) - 12.9784) < 0.001));
      const refLng = Number(values.find((v) => Math.abs(Number(v) - 77.6408) < 0.001));

      const isCount = sqlText.includes('COUNT(*)');
      let radiusLimit = null;
      if (sqlText.includes('<= ?')) {
        const beforeRadius = sqlText.split('<= ?')[0];
        const paramIdx = beforeRadius.split('?').length - 1;
        radiusLimit = Number(values[paramIdx]);
      }

      const matched = itemsStore
        .filter((item) => {
          if (sqlText.includes("i.status = 'AVAILABLE'") && item.status !== 'AVAILABLE') {
            return false;
          }
          const owner = usersStore.find((u) => u.id === item.ownerId);
          const dist = calculateHaversineDistanceKm(
            refLat,
            refLng,
            owner.latitude,
            owner.longitude
          );
          if (radiusLimit !== null && dist > radiusLimit) return false;
          return true;
        })
        .map((item) => {
          const owner = usersStore.find((u) => u.id === item.ownerId);
          return {
            id: item.id,
            dist: calculateHaversineDistanceKm(refLat, refLng, owner.latitude, owner.longitude),
            createdAt: item.createdAt,
          };
        })
        .sort((a, b) => a.dist - b.dist || b.createdAt - a.createdAt);

      if (isCount) {
        return [{ total: BigInt(matched.length) }];
      }

      const limit = Number(values[values.length - 2]) || 9;
      const offset = Number(values[values.length - 1]) || 0;
      return matched.slice(offset, offset + limit).map((row) => ({ id: row.id }));
    };

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://localhost:${server.address().port}/api`;
        resolve();
      });
    });
  });

  after(async () => {
    prisma.item.count = origCount;
    prisma.item.findMany = origFindMany;
    prisma.$queryRaw = origQueryRaw;
    await new Promise((resolve) => server.close(resolve));
  });

  it('computes Haversine distances and bounding boxes accurately in JavaScript', () => {
    assert.equal(calculateHaversineDistanceKm(12.9784, 77.6408, 12.9784, 77.6408), 0);
    const distDomlur = calculateHaversineDistanceKm(12.9784, 77.6408, 12.961, 77.6387);
    assert.ok(distDomlur > 1.5 && distDomlur < 2.5);

    const box = getBoundingBox(12.9784, 77.6408, 5);
    assert.ok(box.minLat < 12.9784 && box.maxLat > 12.9784);
    assert.ok(box.minLng < 77.6408 && box.maxLng > 77.6408);
  });

  it('validates invalid discovery filter inputs', async () => {
    const badCat = await fetch(`${baseUrl}/items?category=Invalid`);
    assert.equal(badCat.status, 400);

    const badSort = await fetch(`${baseUrl}/items?sort=random`);
    assert.equal(badSort.status, 400);

    const badDates = await fetch(
      `${baseUrl}/items?availableFrom=2026-12-20&availableTo=2026-12-15`
    );
    assert.equal(badDates.status, 400);

    const badCoords = await fetch(`${baseUrl}/items?lat=12.97`);
    assert.equal(badCoords.status, 400);
  });

  it('searches by name and filters by category, city, area, condition, and availability', async () => {
    const searchRes = await fetch(`${baseUrl}/items?search=ThinkPad&availableOnly=true`);
    const searchData = await searchRes.json();
    assert.equal(searchRes.status, 200);
    assert.equal(searchData.items.length, 1);
    assert.equal(searchData.items[0].title, 'ThinkPad X1 Carbon Laptop');

    const condRes = await fetch(
      `${baseUrl}/items?city=Bengaluru&area=Domlur&condition=GOOD&availableOnly=true`
    );
    const condData = await condRes.json();
    assert.equal(condRes.status, 200);
    assert.equal(condData.items.length, 1);
    assert.equal(condData.items[0].title, 'Bosch Hammer Drill');

    // Requesting 8 days (Dec 14 - Dec 21) excludes Bosch Hammer Drill (maxBorrowDays: 5)
    const durRes = await fetch(
      `${baseUrl}/items?availableFrom=2026-12-14&availableTo=2026-12-21`
    );
    const durData = await durRes.json();
    assert.equal(durRes.status, 200);
    assert.equal(durData.items.length, 1);
    assert.equal(durData.items[0].id, 10);
  });

  it('sorts by nearest location, filters by radius, attaches approximate distance, and hides private owner fields', async () => {
    const nearRes = await fetch(
      `${baseUrl}/items?lat=12.9784&lng=77.6408&sort=nearest&availableOnly=true`
    );
    const nearData = await nearRes.json();
    assert.equal(nearRes.status, 200);
    assert.equal(nearData.items.length, 2);
    // Domlur (~1.9 km) must come before Whitefield (~11.9 km)
    assert.equal(nearData.items[0].area, 'Domlur');
    assert.equal(nearData.items[1].area, 'Whitefield');
    assert.ok(nearData.items[0].distanceKm < nearData.items[1].distanceKm);

    // Ensure private owner details / exact coordinates are never exposed
    const ownerObj = nearData.items[0].owner;
    assert.equal('latitude' in ownerObj, false);
    assert.equal('longitude' in ownerObj, false);
    assert.equal('email' in ownerObj, false);
    assert.equal('phone' in ownerObj, false);

    // Radius filter (5 km) excludes Whitefield (~11.9 km)
    const radiusRes = await fetch(
      `${baseUrl}/items?lat=12.9784&lng=77.6408&radiusKm=5&sort=nearest&availableOnly=true`
    );
    const radiusData = await radiusRes.json();
    assert.equal(radiusRes.status, 200);
    assert.equal(radiusData.items.length, 1);
    assert.equal(radiusData.items[0].area, 'Domlur');
  });
});
