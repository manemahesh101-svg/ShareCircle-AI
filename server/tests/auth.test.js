import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_sharecircle_integration';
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

describe('Authentication and User Profile API', () => {
  const usersStore = [];
  let nextId = 1;
  let server;
  let baseUrl;
  let originalFindUnique;
  let originalCreate;
  let originalUpdate;

  before(async () => {
    originalFindUnique = prisma.user.findUnique;
    originalCreate = prisma.user.create;
    originalUpdate = prisma.user.update;

    prisma.user.findUnique = async ({ where, select }) => {
      const found = usersStore.find((u) =>
        where.id !== undefined ? u.id === where.id : u.email === where.email
      );
      return pickFields(found, select);
    };

    prisma.user.create = async ({ data, select }) => {
      if (usersStore.some((u) => u.email === data.email)) {
        const err = new Error('Unique constraint failed');
        err.code = 'P2002';
        throw err;
      }
      const created = {
        id: nextId++,
        name: data.name,
        email: data.email,
        password: data.password,
        phone: data.phone ?? null,
        city: data.city,
        area: data.area,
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
      if (idx === -1) {
        const err = new Error('Record not found');
        err.code = 'P2025';
        throw err;
      }
      usersStore[idx] = { ...usersStore[idx], ...data };
      return pickFields(usersStore[idx], select);
    };

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://localhost:${port}/api`;
        resolve();
      });
    });
  });

  after(async () => {
    prisma.user.findUnique = originalFindUnique;
    prisma.user.create = originalCreate;
    prisma.user.update = originalUpdate;
    await new Promise((resolve) => server.close(resolve));
  });

  let sessionCookie = '';

  it('rejects mismatched passwords on registration', async () => {
    const res = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aarav Mehta',
        email: 'aarav@example.com',
        password: 'password123',
        confirmPassword: 'differentPassword',
        city: 'Bengaluru',
        area: 'Indiranagar',
      }),
    });

    const data = await res.json();
    assert.equal(res.status, 400);
    assert.equal(data.success, false);
    assert.match(data.message, /do not match/i);
  });

  it('registers a new user, hashes password, sets HttpOnly cookie, and hides password hash', async () => {
    const res = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aarav Mehta',
        email: 'Aarav@Example.com',
        password: 'password123',
        confirmPassword: 'password123',
        phone: '+91 98204 55120',
        city: 'Bengaluru',
        area: 'Indiranagar',
      }),
    });

    const data = await res.json();
    assert.equal(res.status, 201);
    assert.equal(data.success, true);
    assert.equal(data.user.email, 'aarav@example.com');
    assert.equal('password' in data.user, false);

    // Stored password must be hashed with bcryptjs
    assert.notEqual(usersStore[0].password, 'password123');
    assert.match(usersStore[0].password, /^\$2[aby]\$/);

    const setCookie = res.headers.get('set-cookie') || '';
    assert.match(setCookie, /sharecircle_token=/);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
    sessionCookie = setCookie.split(';')[0];
  });

  it('prevents duplicate email registration', async () => {
    const res = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Duplicate User',
        email: 'aarav@example.com',
        password: 'password123',
        confirmPassword: 'password123',
        city: 'Bengaluru',
        area: 'Indiranagar',
      }),
    });

    const data = await res.json();
    assert.equal(res.status, 409);
    assert.equal(data.success, false);
  });

  it('blocks unauthenticated access to protected routes', async () => {
    const res = await fetch(`${baseUrl}/users/profile`);
    const data = await res.json();
    assert.equal(res.status, 401);
    assert.equal(data.success, false);
  });

  it('returns authenticated user on GET /api/auth/me with HttpOnly cookie', async () => {
    const res = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.user.email, 'aarav@example.com');
    assert.equal('password' in data.user, false);
  });

  it('logs out and clears the session cookie', async () => {
    const res = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { Cookie: sessionCookie },
    });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.success, true);

    const setCookie = res.headers.get('set-cookie') || '';
    assert.match(setCookie, /sharecircle_token=;/);
  });

  it('rejects invalid login password and succeeds with valid credentials', async () => {
    const badRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'aarav@example.com',
        password: 'wrongpassword',
      }),
    });
    assert.equal(badRes.status, 401);

    const goodRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'aarav@example.com',
        password: 'password123',
      }),
    });
    const goodData = await goodRes.json();
    assert.equal(goodRes.status, 200);
    assert.equal(goodData.user.email, 'aarav@example.com');
    assert.equal('password' in goodData.user, false);

    const setCookie = goodRes.headers.get('set-cookie') || '';
    assert.match(setCookie, /sharecircle_token=/);
    sessionCookie = setCookie.split(';')[0];
  });

  it('views and updates authenticated user profile', async () => {
    const getRes = await fetch(`${baseUrl}/users/profile`, {
      headers: { Cookie: sessionCookie },
    });
    assert.equal(getRes.status, 200);

    const putRes = await fetch(`${baseUrl}/users/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        name: 'Aarav K. Mehta',
        city: 'Bengaluru',
        area: 'Koramangala',
        phone: '+91 99001 11223',
        profileImage: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
      }),
    });

    const putData = await putRes.json();
    assert.equal(putRes.status, 200);
    assert.equal(putData.user.name, 'Aarav K. Mehta');
    assert.equal(putData.user.area, 'Koramangala');
    assert.equal(putData.user.phone, '+91 99001 11223');
    assert.equal(
      putData.user.profileImage,
      'https://res.cloudinary.com/demo/image/upload/sample.jpg'
    );
    assert.equal('password' in putData.user, false);
  });
});
