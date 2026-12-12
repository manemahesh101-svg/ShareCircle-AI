import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dotenv = require('../server/node_modules/dotenv');
dotenv.config({ path: path.resolve(__dirname, '../server/.env') });

const { default: prisma } = await import('../server/src/config/prisma.js');
const bcrypt = require('../server/node_modules/bcryptjs');

const DEMO_PASSWORD = 'DemoUser@123';

const DEMO_USERS = [
  {
    name: 'Priya Nair',
    email: 'priya.demo@sharecircle.local',
    phone: '+91 98450 11201',
    city: 'Bengaluru',
    area: 'Indiranagar',
    latitude: 12.9784,
    longitude: 77.6408,
  },
  {
    name: 'Arjun Verma',
    email: 'arjun.demo@sharecircle.local',
    phone: '+91 98450 11202',
    city: 'Bengaluru',
    area: 'Koramangala',
    latitude: 12.9352,
    longitude: 77.6245,
  },
  {
    name: 'Ananya Rao',
    email: 'ananya.demo@sharecircle.local',
    phone: '+91 98450 11203',
    city: 'Bengaluru',
    area: 'HSR Layout',
    latitude: 12.9121,
    longitude: 77.6446,
  },
  {
    name: 'Karthik Iyer',
    email: 'karthik.demo@sharecircle.local',
    phone: '+91 98450 11204',
    city: 'Bengaluru',
    area: 'Whitefield',
    latitude: 12.9698,
    longitude: 77.75,
  },
];

const DEMO_ITEMS = [
  {
    ownerEmail: 'priya.demo@sharecircle.local',
    title: 'Dell Laptop',
    category: 'Laptops',
    condition: 'GOOD',
    description:
      'Slim silver Dell Inspiron 14 laptop (16GB RAM, 512GB SSD, USB-C charger included). Ideal for coding workshops, remote interviews, or weekend project sprints.',
    images: ['/images/demo/dell-laptop.jpg'],
    maxBorrowDays: 7,
  },
  {
    ownerEmail: 'arjun.demo@sharecircle.local',
    title: 'Canon DSLR Camera',
    category: 'Electronics',
    condition: 'LIKE_NEW',
    description:
      'Canon EOS DSLR camera with 24-105mm zoom lens, neck strap, two batteries, and carry pouch. Great for family portraits, events, or travel photography.',
    images: ['/images/demo/canon-dslr.jpg'],
    maxBorrowDays: 5,
  },
  {
    ownerEmail: 'priya.demo@sharecircle.local',
    title: 'Mountain Bicycle',
    category: 'Bicycles',
    condition: 'GOOD',
    description:
      'Sturdy 21-speed alloy-frame mountain bicycle with front suspension, disc brakes, bottle cage, and U-lock included for morning trail rides.',
    images: ['/images/demo/mountain-bicycle.jpg'],
    maxBorrowDays: 4,
  },
  {
    ownerEmail: 'priya.demo@sharecircle.local',
    title: 'Cordless Drill Machine',
    category: 'Tools',
    condition: 'LIKE_NEW',
    description:
      'Rechargeable cordless hammer drill machine with variable torque clutch, battery pack, charger, and masonry & wood drill bit set.',
    images: ['/images/demo/cordless-drill.jpg'],
    maxBorrowDays: 5,
  },
  {
    ownerEmail: 'ananya.demo@sharecircle.local',
    title: 'Java Programming Books',
    category: 'Books',
    condition: 'GOOD',
    description:
      'Curated bundle of clean computer science and Java programming textbooks covering OOP, collections, concurrency, and system design fundamentals.',
    images: ['/images/demo/java-books.jpg'],
    maxBorrowDays: 14,
  },
  {
    ownerEmail: 'arjun.demo@sharecircle.local',
    title: 'Bluetooth Speaker',
    category: 'Electronics',
    condition: 'LIKE_NEW',
    description:
      'Waterproof portable Bluetooth speaker with 360-degree stereo sound and 15-hour battery life. Perfect for terrace gatherings or picnics.',
    images: ['/images/demo/bluetooth-speaker.jpg'],
    maxBorrowDays: 3,
  },
  {
    ownerEmail: 'ananya.demo@sharecircle.local',
    title: 'Cricket Kit',
    category: 'Sports Equipment',
    condition: 'GOOD',
    description:
      'Complete neighborhood weekend cricket kit with English willow bat, leather match ball, batting gloves, leg pads, and padded shoulder bag.',
    images: ['/images/demo/cricket-kit.jpg'],
    maxBorrowDays: 4,
  },
  {
    ownerEmail: 'karthik.demo@sharecircle.local',
    title: 'Office Chair',
    category: 'Other',
    condition: 'GOOD',
    description:
      'Breathable ergonomic mesh office chair with adjustable height, lumbar support, and smooth-rolling wheels for temporary home-office setups.',
    images: ['/images/demo/office-chair.jpg'],
    maxBorrowDays: 10,
  },
  {
    ownerEmail: 'karthik.demo@sharecircle.local',
    title: 'Projector',
    category: 'Electronics',
    condition: 'LIKE_NEW',
    description:
      'Full HD DLP home cinema projector with HDMI cable and remote control. Crisp brightness for movie nights, match screenings, or presentations.',
    images: ['/images/demo/projector.jpg'],
    maxBorrowDays: 3,
  },
  {
    ownerEmail: 'ananya.demo@sharecircle.local',
    title: 'Guitar',
    category: 'Other',
    condition: 'GOOD',
    description:
      'Warm-toned wooden classical acoustic guitar with fresh nylon strings, soft padded gig bag, and digital clip-on tuner included.',
    images: ['/images/demo/guitar.jpg'],
    maxBorrowDays: 7,
  },
  {
    ownerEmail: 'arjun.demo@sharecircle.local',
    title: 'Electric Screwdriver',
    category: 'Tools',
    condition: 'LIKE_NEW',
    description:
      '18V cordless electric screwdriver and precision bit driver kit for quick furniture assembly, shelving installs, and household repairs.',
    images: ['/images/demo/electric-screwdriver.jpg'],
    maxBorrowDays: 5,
  },
  {
    ownerEmail: 'karthik.demo@sharecircle.local',
    title: 'Camping Tent',
    category: 'Other',
    condition: 'GOOD',
    description:
      'Spacious 4-person weatherproof dome camping tent with fiberglass poles, rainfly, stakes, and compact carry bag for weekend getaways.',
    images: ['/images/demo/camping-tent.jpg'],
    maxBorrowDays: 6,
  },
  {
    ownerEmail: 'priya.demo@sharecircle.local',
    title: 'Tablet',
    category: 'Electronics',
    condition: 'LIKE_NEW',
    description:
      '13-inch Pro tablet with magnetic folio keyboard and digital stylus. Great for sketching, digital note-taking, and reading PDFs on the go.',
    images: ['/images/demo/tablet.jpg'],
    maxBorrowDays: 5,
  },
  {
    ownerEmail: 'ananya.demo@sharecircle.local',
    title: 'Badminton Racket',
    category: 'Sports Equipment',
    condition: 'GOOD',
    description:
      'Lightweight carbon-graphite badminton racket pair with feather shuttlecocks and protective zip cover for evening court games.',
    images: ['/images/demo/badminton-racket.jpg'],
    maxBorrowDays: 7,
  },
  {
    ownerEmail: 'arjun.demo@sharecircle.local',
    title: 'Study Table',
    category: 'Other',
    condition: 'GOOD',
    description:
      'Clean minimalist wooden study table with spacious surface for a laptop, monitor, and notebooks. Easy to transport for exam prep or short stays.',
    images: ['/images/demo/study-table.jpg'],
    maxBorrowDays: 14,
  },
  {
    ownerEmail: 'karthik.demo@sharecircle.local',
    title: 'Scientific Calculator',
    category: 'Electronics',
    condition: 'LIKE_NEW',
    description:
      'Casio dual-power scientific and engineering calculator supporting fractions, trigonometry, statistics, and scientific constants.',
    images: ['/images/demo/scientific-calculator.jpg'],
    maxBorrowDays: 7,
  },
  {
    ownerEmail: 'priya.demo@sharecircle.local',
    title: 'Espresso Coffee Maker',
    category: 'Home Appliances',
    condition: 'LIKE_NEW',
    description:
      'Compact stainless-steel manual espresso coffee maker with dosing scoop and grinder for hosting brunch guests at home.',
    images: ['/images/demo/coffee-maker.jpg'],
    maxBorrowDays: 4,
  },
];

async function seed() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const usersByEmail = new Map();

  for (const userSpec of DEMO_USERS) {
    let user = await prisma.user.findUnique({
      where: { email: userSpec.email },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          ...userSpec,
          password: passwordHash,
          role: 'USER',
        },
      });
      console.log(`Created demo user: ${user.name} (${user.email})`);
    } else {
      console.log(`Demo user exists: ${user.name} (${user.email})`);
    }

    usersByEmail.set(userSpec.email, user);
  }

  const now = Date.now();
  const availabilityStart = new Date(now - 2 * 24 * 60 * 60 * 1000);
  const availabilityEnd = new Date(now + 60 * 24 * 60 * 60 * 1000);

  let createdCount = 0;
  let existingCount = 0;
  let firstDrillItem = null;

  for (const spec of DEMO_ITEMS) {
    const owner = usersByEmail.get(spec.ownerEmail);
    if (!owner) continue;

    let existing = await prisma.item.findFirst({
      where: {
        ownerId: owner.id,
        title: spec.title,
      },
    });

    if (!existing) {
      existing = await prisma.item.create({
        data: {
          ownerId: owner.id,
          title: spec.title,
          description: spec.description,
          category: spec.category,
          condition: spec.condition,
          images: spec.images,
          city: owner.city,
          area: owner.area,
          availabilityStart,
          availabilityEnd,
          maxBorrowDays: spec.maxBorrowDays,
          status: 'AVAILABLE',
        },
      });
      createdCount += 1;
    } else {
      existingCount += 1;
    }

    if (spec.title === 'Cordless Drill Machine') {
      firstDrillItem = existing;
    }
  }

  // Seed one completed exchange + mutual trust review between demo users (idempotent)
  const priya = usersByEmail.get('priya.demo@sharecircle.local');
  const arjun = usersByEmail.get('arjun.demo@sharecircle.local');

  if (priya && arjun && firstDrillItem) {
    const existingDemoTx = await prisma.transaction.findFirst({
      where: {
        itemId: firstDrillItem.id,
        borrowerId: arjun.id,
        ownerId: priya.id,
        status: 'COMPLETED',
      },
    });

    if (!existingDemoTx) {
      const start = new Date(now - 10 * 24 * 60 * 60 * 1000);
      const end = new Date(now - 8 * 24 * 60 * 60 * 1000);

      const req = await prisma.borrowRequest.create({
        data: {
          itemId: firstDrillItem.id,
          borrowerId: arjun.id,
          startDate: start,
          endDate: end,
          message: 'Borrowing for two days to mount bookshelves at home.',
          status: 'ACCEPTED',
        },
      });

      const tx = await prisma.transaction.create({
        data: {
          requestId: req.id,
          itemId: firstDrillItem.id,
          borrowerId: arjun.id,
          ownerId: priya.id,
          borrowDate: start,
          expectedReturnDate: end,
          actualReturnDate: end,
          status: 'COMPLETED',
        },
      });

      await prisma.review.createMany({
        data: [
          {
            transactionId: tx.id,
            reviewerId: arjun.id,
            reviewedUserId: priya.id,
            rating: 5,
            comment: 'Super helpful neighbor! The drill battery was fully charged and worked great.',
          },
          {
            transactionId: tx.id,
            reviewerId: priya.id,
            reviewedUserId: arjun.id,
            rating: 5,
            comment: 'Returned clean and right on schedule. Great neighbor to share with!',
          },
        ],
      });
      console.log('Seeded completed sample demo exchange and reviews.');
    }
  }

  console.log(
    `Seed finished: ${createdCount} new demo items inserted, ${existingCount} demo items already present.`
  );
}

seed()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
