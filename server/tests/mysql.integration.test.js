import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);
const UPLOADS_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../uploads'
);

const hasLiveMysql = Boolean(
  process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('mysql://')
);

const { default: prisma } = await import('../src/config/prisma.js');
const { default: app } = await import('../src/app.js');

describe(
  'Live MySQL End-to-End Integration Suite',
  { skip: !hasLiveMysql && 'DATABASE_URL (mysql://) not configured' },
  () => {
    const runTag = Date.now();
    const ownerEmail = `e2e.owner.${runTag}@example.com`;
    const borrowerEmail = `e2e.borrower.${runTag}@example.com`;
    const bystanderEmail = `e2e.bystander.${runTag}@example.com`;
    const uploadedLocalFiles = [];

    after(async () => {
      for (const relPath of uploadedLocalFiles) {
        await fs.unlink(path.join(UPLOADS_ROOT, relPath)).catch(() => {});
      }
      await prisma.user.deleteMany({
        where: {
          email: { in: [ownerEmail, borrowerEmail, bystanderEmail] },
        },
      });
      await prisma.$disconnect();
    });

    it('persists and verifies complete ShareCircle AI lifecycle against live MySQL', async () => {
      const ownerAgent = request.agent(app);
      const borrowerAgent = request.agent(app);
      const bystanderAgent = request.agent(app);

      // 1. Health check confirms live MySQL connectivity
      const healthRes = await request(app).get('/api/health').expect(200);
      assert.equal(healthRes.body.status, 'ok');
      assert.equal(healthRes.body.database, 'connected');

      // 2. Register owner, borrower, and bystander in MySQL
      const regOwner = await ownerAgent
        .post('/api/auth/register')
        .send({
          name: 'E2E Owner',
          email: ownerEmail,
          password: 'Password123!',
          confirmPassword: 'Password123!',
          city: 'Bengaluru',
          area: 'Indiranagar',
        })
        .expect(201);
      const ownerId = regOwner.body.user.id;
      assert.equal('password' in regOwner.body.user, false);

      // Duplicate email rejected
      await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Duplicate',
          email: ownerEmail,
          password: 'Password123!',
          confirmPassword: 'Password123!',
          city: 'Bengaluru',
          area: 'Indiranagar',
        })
        .expect(409);

      // Invalid login rejected, valid login succeeds
      await ownerAgent
        .post('/api/auth/login')
        .send({ email: ownerEmail, password: 'WrongPassword!' })
        .expect(401);
      await ownerAgent
        .post('/api/auth/login')
        .send({ email: ownerEmail, password: 'Password123!' })
        .expect(200);

      const regBorrower = await borrowerAgent
        .post('/api/auth/register')
        .send({
          name: 'E2E Borrower',
          email: borrowerEmail,
          password: 'Password123!',
          confirmPassword: 'Password123!',
          city: 'Bengaluru',
          area: 'Domlur',
        })
        .expect(201);
      const borrowerId = regBorrower.body.user.id;

      await bystanderAgent
        .post('/api/auth/register')
        .send({
          name: 'E2E Bystander',
          email: bystanderEmail,
          password: 'Password123!',
          confirmPassword: 'Password123!',
          city: 'Bengaluru',
          area: 'Whitefield',
        })
        .expect(201);

      // 3. JWT & Profile Retrieval / Update in MySQL
      const meRes = await ownerAgent.get('/api/auth/me').expect(200);
      assert.equal(meRes.body.user.email, ownerEmail);

      await ownerAgent
        .put('/api/users/profile')
        .send({
          name: 'E2E Owner Updated',
          latitude: 12.9784,
          longitude: 77.6408,
          profileImage: `data:image/png;base64,${TINY_PNG.toString('base64')}`,
        })
        .expect(200)
        .then((res) => {
          const profUrl = res.body.user.profileImage;
          assert.ok(profUrl.includes('/uploads/profiles/') || profUrl.startsWith('https://'));
          if (profUrl.includes('/uploads/profiles/')) {
            uploadedLocalFiles.push(`profiles/${profUrl.split('/uploads/profiles/')[1]}`);
          }
        });

      await borrowerAgent
        .put('/api/users/profile')
        .send({ latitude: 12.961, longitude: 77.6387 })
        .expect(200);

      // 4. Image Upload + Item Creation, Editing, Search & Discovery (with MySQL $queryRaw Haversine SQL)
      const uploadRes = await ownerAgent
        .post('/api/items/upload')
        .attach('images', TINY_PNG, { filename: 'drill.png', contentType: 'image/png' })
        .expect(200);
      assert.equal(uploadRes.body.images.length, 1);
      const uploadedImageUrl = uploadRes.body.images[0];
      if (uploadedImageUrl.includes('/uploads/items/')) {
        const relFile = `items/${uploadedImageUrl.split('/uploads/items/')[1]}`;
        uploadedLocalFiles.push(relFile);
        const staticRes = await request(app).get(`/uploads/${relFile}`).expect(200);
        assert.match(staticRes.headers['content-type'], /image\/png/);
      }

      const itemRes = await ownerAgent
        .post('/api/items')
        .send({
          title: `Bosch Drill ${runTag}`,
          category: 'Tools',
          description: '18V cordless hammer drill machine for home projects.',
          condition: 'LIKE_NEW',
          images: [uploadedImageUrl],
          city: 'Bengaluru',
          area: 'Indiranagar',
          availabilityStart: '2026-12-10',
          availabilityEnd: '2027-02-28',
          maxBorrowDays: 5,
        })
        .expect(201);
      const itemId = itemRes.body.item.id;

      const editRes = await ownerAgent
        .put(`/api/items/${itemId}`)
        .send({ title: `Bosch Hammer Drill ${runTag}` })
        .expect(200);
      assert.equal(editRes.body.item.title, `Bosch Hammer Drill ${runTag}`);

      const searchRes = await borrowerAgent
        .get(`/api/items?search=${runTag}&category=Tools&sort=nearest&radiusKm=10&availableOnly=true`)
        .expect(200);
      assert.equal(searchRes.body.items.length, 1);
      assert.equal(searchRes.body.items[0].id, itemId);
      assert.ok(typeof searchRes.body.items[0].distanceKm === 'number');

      // 5. Smart Matching against real MySQL records
      const aiRes = await borrowerAgent
        .post('/api/ai/match')
        .send({ query: 'I need a drill machine for two days near my location.' })
        .expect(200);
      assert.ok(aiRes.body.recommendations.some((r) => r.item.id === itemId));

      // 6. Borrowing Request Creation, Reject, Accept (FOR UPDATE) & Transaction Creation
      const todayStr = new Date().toISOString().slice(0, 10);
      const inTwoDaysStr = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);

      const req1Res = await borrowerAgent
        .post('/api/requests')
        .send({
          itemId,
          startDate: todayStr,
          endDate: inTwoDaysStr,
          message: 'Borrowing for shelf installation.',
        })
        .expect(201);
      const req1Id = req1Res.body.request.id;

      const req2Res = await bystanderAgent
        .post('/api/requests')
        .send({
          itemId,
          startDate: todayStr,
          endDate: inTwoDaysStr,
        })
        .expect(201);
      const req2Id = req2Res.body.request.id;

      await ownerAgent.patch(`/api/requests/${req2Id}/reject`).expect(200);

      const acceptRes = await ownerAgent.patch(`/api/requests/${req1Id}/accept`).expect(200);
      const txId = acceptRes.body.request.transaction.id;
      assert.equal(acceptRes.body.request.status, 'ACCEPTED');
      assert.equal(acceptRes.body.request.item.status, 'BORROWED');

      // 7. Return Confirmation & Item Restoration
      const retReqRes = await borrowerAgent
        .patch(`/api/transactions/${txId}/request-return`)
        .expect(200);
      assert.equal(retReqRes.body.transaction.status, 'RETURN_REQUESTED');
      assert.equal(retReqRes.body.transaction.item.status, 'BORROWED');

      const confirmRes = await ownerAgent
        .patch(`/api/transactions/${txId}/confirm-return`)
        .expect(200);
      assert.equal(confirmRes.body.transaction.status, 'COMPLETED');
      assert.ok(confirmRes.body.transaction.actualReturnDate);
      assert.equal(confirmRes.body.transaction.item.status, 'AVAILABLE');

      // 8. Review Submission & Average Rating Aggregation in MySQL
      await borrowerAgent
        .post('/api/reviews')
        .send({ transactionId: txId, rating: 5, comment: 'Excellent drill and smooth return!' })
        .expect(201);

      const pubRes = await request(app).get(`/api/reviews/user/${ownerId}`).expect(200);
      assert.equal(pubRes.body.ratingSummary.averageRating, 5);
      assert.equal(pubRes.body.ratingSummary.totalReviews, 1);

      const borrowedHist = await borrowerAgent.get('/api/transactions/history').expect(200);
      assert.ok(borrowedHist.body.transactions.some((t) => t.id === txId));
      assert.equal(borrowedHist.body.transactions.find((t) => t.id === txId).borrowerId, borrowerId);

      // 9. Item Deletion in MySQL
      await ownerAgent.delete(`/api/items/${itemId}`).expect(200);
      await request(app).get(`/api/items/${itemId}`).expect(404);
    });
  }
);
