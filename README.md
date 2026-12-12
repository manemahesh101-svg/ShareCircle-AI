# ShareCircle AI

**Intelligent Neighborhood Item Sharing and Borrowing Platform**

ShareCircle AI is a full-stack community marketplace web application that enables neighbors to share physical items, discover nearby listings, match requirements using a pure-JavaScript scoring engine, manage borrowing requests and return confirmations, and build community trust through verified post-exchange ratings.

---

## Project Objective

Replace unnecessary one-time purchases and reduce household clutter by giving local communities a structured, trustworthy workflow to:

- Register and authenticate securely with neighborhood location details.
- List physical items with multiple images, condition grades, and availability windows.
- Discover nearby available items using filters, approximate Haversine distance, and radius bounds.
- Get deterministic, explainable item recommendations from natural-language search queries without external ML servers or third-party AI APIs.
- Coordinate borrowing requests, prevent double-booking, track active and overdue returns, and leave post-completion reviews.

---

## Implemented Features

1. **Authentication & User Profiles**
   - Registration with full name, email, password confirmation (`bcryptjs` hashing), city, neighborhood area, and optional phone number.
   - JWT authentication stored in `HttpOnly` cookies (`SameSite=Lax` in development, `SameSite=None; Secure` in production).
   - Protected routes on both frontend (`ProtectedRoute`) and backend (`protect` middleware).
   - Profile management (name, city, area, phone, optional approximate coordinates, and profile image upload via Cloudinary or URL) plus public neighbor profile pages.
2. **Item Management**
   - Multi-image upload (`multer` memory buffer → Cloudinary `secure_url` stored in MySQL `JSON` column; file type and 5 MB size validation).
   - Full CRUD operations (`POST`, `GET`, `PUT`, `DELETE`) with strict item ownership enforcement.
   - Listing activation/deactivation (`AVAILABLE` ↔ `UNAVAILABLE`) and availability/duration updates.
   - Categories: `Books`, `Electronics`, `Laptops`, `Tools`, `Sports Equipment`, `Bicycles`, `Home Appliances`, `Other`.
3. **Item Discovery**
   - Database-level search by title/description, category, condition, city, area, and availability date windows.
   - Sorting by recently added or nearest location.
   - Configurable nearby search radius (`radiusKm`) using SQL bounding boxes + distance filtering and JavaScript Haversine distance (`distanceKm`), without exposing exact residential addresses or owner coordinates publicly.
4. **Pure-JavaScript Smart Matching Engine**
   - Natural-language parsing (`matching.service.js`): text normalization, stop-word removal, keyword extraction, synonym expansion, category detection, duration extraction (numeric & word numbers), and borrow intent detection.
   - Weighted deterministic scoring (`0`–`100`):
     - Item/Category Similarity: `40%`
     - Location Proximity: `25%`
     - Availability: `20%`
     - Duration Compatibility: `15%`
   - Human-readable recommendation reasons and automatic alternative suggestions when exact matches are unavailable.
5. **Borrowing Requests & Concurrency Control**
   - Borrow request creation modal with date validation against item availability and `maxBorrowDays`.
   - Prevents self-borrowing, duplicate identical active requests, unavailable item requests, and overlapping accepted periods.
   - Sent Requests, Received Requests, and Request Details views with owner Accept/Reject and borrower Cancel actions.
   - Atomic MySQL transactions with `SELECT ... FOR UPDATE` row-level locking on approval to prevent double-booking and duplicate transactions.
6. **Transaction & Return Tracking**
   - Lifecycle statuses: `SCHEDULED`, `ACTIVE`, `RETURN_REQUESTED`, `COMPLETED`, `OVERDUE`, `CANCELLED`.
   - Views for My Borrowings, Items Lent by Me, Active Transactions, Borrowing History, and Transaction Details.
   - Two-step return confirmation: borrower initiates return (`RETURN_REQUESTED`) while item stays `BORROWED`; owner confirms return (`COMPLETED`), recording `actualReturnDate` and restoring item `AVAILABLE` status.
   - Automatic `OVERDUE` status calculation when `expectedReturnDate` passes.
7. **Ratings & Reviews**
   - Post-completion 1–5 star ratings and optional written feedback between borrower and owner.
   - Prevents self-reviews, reviews on incomplete transactions, non-participant reviews, and duplicate reviews per transaction (`@@unique([transactionId, reviewerId])`).
   - Aggregated average rating and total review count displayed on user profiles.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite, JavaScript, Tailwind CSS v4, React Router DOM, Axios, Lucide React, React Context API |
| **Backend** | Node.js, Express.js (ES Modules), JWT (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv`, `multer` |
| **Database** | MySQL with Prisma ORM (`prisma` / `@prisma/client` v6) |
| **Image Storage** | Cloudinary (`cloudinary` v2) |
| **AI Matching** | Pure JavaScript (`server/src/services/matching.service.js`) |
| **Testing & Linting** | Node.js built-in test runner (`node --test`), Supertest, Oxlint |

---

## Architecture Explanation

ShareCircle AI uses a decoupled client-server architecture:

1. **Client SPA (`client/`):** A Vite + React single-page application communicating over Axios (`withCredentials: true`) using `AuthContext` for session state (`GET /api/auth/me`) and modular API service files (`src/api/`).
2. **REST API (`server/`):** An Express.js ES Modules application structured into `routes/`, `controllers/`, `middleware/` (`authMiddleware`, `uploadMiddleware`, `requestLogger`, `errorHandler`), `services/` (`matching.service.js`), `utils/` (`authUtils`, `itemValidation`, `itemDiscovery`, `locationUtils`, `requestValidation`), and `config/` (`env`, `prisma`, `cloudinary`).
3. **Database Layer (`prisma/`):** A single Prisma schema targeting MySQL with 6 normalized tables, foreign keys, unique constraints, and indexes. Concurrency-sensitive operations (accepting requests, confirming returns) run inside `prisma.$transaction` with `FOR UPDATE` locks.
4. **Media Pipeline:** Multipart uploads are buffered in memory via `multer`, validated for MIME type (`JPEG`/`PNG`/`WebP`) and size (`<= 5 MB`), and streamed to Cloudinary; only `secure_url` strings are persisted in MySQL.

```text
ShareCircle-AI/
├── client/                  # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── api/             # Axios instance & endpoint services
│   │   ├── components/      # Reusable UI components & modals
│   │   ├── constants/       # Item categories, conditions & upload limits
│   │   ├── context/         # AuthContext & useAuth hook
│   │   ├── layouts/         # PublicLayout & DashboardLayout
│   │   ├── pages/           # Application pages
│   │   ├── App.jsx          # Router & route guards
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   ├── vercel.json          # SPA rewrite rules for Vercel
│   └── vite.config.js
├── prisma/
│   └── schema.prisma        # MySQL schema (6 models)
├── server/                  # Node.js + Express REST API (ES Modules)
│   ├── src/
│   │   ├── config/          # env, prisma, cloudinary
│   │   ├── constants/       # Item constants
│   │   ├── controllers/     # Auth, User, Item, Request, Transaction, Review, AI
│   │   ├── middleware/      # Auth, Multer upload, Logger, Error handler
│   │   ├── routes/          # Express routers
│   │   ├── services/        # Pure JS matching.service.js
│   │   ├── utils/           # Validation, Haversine, Discovery, Auth helpers
│   │   ├── app.js           # Express app configuration
│   │   └── server.js        # Server bootstrap & graceful shutdown
│   ├── tests/               # Node & Supertest integration suites
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

---

## Database ER Diagram

```mermaid
erDiagram
    USERS {
        int id PK
        string name
        string email UK
        string password
        string phone
        string city
        string area
        float latitude
        float longitude
        string profileImage
        enum role
        datetime createdAt
    }

    ITEMS {
        int id PK
        int ownerId FK
        string title
        text description
        string category
        enum condition
        json images
        string city
        string area
        datetime availabilityStart
        datetime availabilityEnd
        int maxBorrowDays
        enum status
        datetime createdAt
    }

    BORROW_REQUESTS {
        int id PK
        int itemId FK
        int borrowerId FK
        datetime startDate
        datetime endDate
        text message
        enum status
        datetime createdAt
    }

    TRANSACTIONS {
        int id PK
        int requestId FK,UK
        int itemId FK
        int borrowerId FK
        int ownerId FK
        datetime borrowDate
        datetime expectedReturnDate
        datetime actualReturnDate
        enum status
    }

    REVIEWS {
        int id PK
        int transactionId FK
        int reviewerId FK
        int reviewedUserId FK
        int rating
        text comment
        datetime createdAt
    }

    NOTIFICATIONS {
        int id PK
        int userId FK
        string message
        boolean isRead
        datetime createdAt
    }

    USERS ||--o{ ITEMS : "owns"
    USERS ||--o{ BORROW_REQUESTS : "sends"
    ITEMS ||--o{ BORROW_REQUESTS : "receives"
    BORROW_REQUESTS ||--o| TRANSACTIONS : "creates"
    ITEMS ||--o{ TRANSACTIONS : "involved_in"
    USERS ||--o{ TRANSACTIONS : "borrows"
    USERS ||--o{ TRANSACTIONS : "lends"
    TRANSACTIONS ||--o{ REVIEWS : "has"
    USERS ||--o{ REVIEWS : "writes"
    USERS ||--o{ REVIEWS : "receives"
    USERS ||--o{ NOTIFICATIONS : "receives"
```

---

## API Endpoints

### Health
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server & MySQL connectivity check |

### Authentication (`/api/auth`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register new user & set `HttpOnly` JWT cookie |
| `POST` | `/api/auth/login` | Public | Verify credentials & set `HttpOnly` JWT cookie |
| `POST` | `/api/auth/logout` | Public | Clear authentication cookie |
| `GET` | `/api/auth/me` | Protected | Get currently authenticated user |

### Users (`/api/users`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users/profile` | Protected | View authenticated user profile |
| `PUT` | `/api/users/profile` | Protected | Update name, city, area, phone, coordinates, or profile image |

### Items (`/api/items`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/items` | Optional | Paginated item discovery (search, category, condition, city, area, dates, radius, nearest sort) |
| `GET` | `/api/items/my` | Protected | Paginated listings owned by authenticated user |
| `GET` | `/api/items/:id` | Public | Single item details with safe owner summary |
| `POST` | `/api/items/upload` | Protected | Upload 1–5 images (`JPEG`/`PNG`/`WebP`, max 5 MB each) to Cloudinary |
| `POST` | `/api/items` | Protected | Create a new item listing |
| `PUT` | `/api/items/:id` | Protected | Update item listing (owner only) |
| `PATCH` | `/api/items/:id/status` | Protected | Activate or deactivate listing (owner only) |
| `PATCH` | `/api/items/:id/availability` | Protected | Update availability dates & max borrow days (owner only) |
| `DELETE` | `/api/items/:id` | Protected | Delete non-borrowed item listing (owner only) |

### Smart Matching (`/api/ai`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/ai/match` | Optional | Natural-language smart matching with dynamic weighted scores & alternatives |
| `GET` | `/api/ai/recommendations` | Optional | Ranked available recommendations for user's location |

### Borrowing Requests (`/api/requests`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/requests` | Protected | Create borrowing request with date & overlap validation |
| `GET` | `/api/requests/sent` | Protected | Paginated requests sent by user |
| `GET` | `/api/requests/received` | Protected | Paginated requests received for user's items |
| `GET` | `/api/requests/:id` | Protected | Request details (borrower or item owner only) |
| `PATCH` | `/api/requests/:id/accept` | Protected | Accept request & atomically create transaction (owner only) |
| `PATCH` | `/api/requests/:id/reject` | Protected | Reject pending request (owner only) |
| `PATCH` | `/api/requests/:id/cancel` | Protected | Cancel pending request (borrower only) |

### Transactions & Returns (`/api/transactions`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/transactions/borrowed` | Protected | Paginated borrowings where user is borrower |
| `GET` | `/api/transactions/lent` | Protected | Paginated transactions where user is owner |
| `GET` | `/api/transactions/active` | Protected | Paginated active/scheduled/overdue/return-requested exchanges |
| `GET` | `/api/transactions/history` | Protected | Paginated completed & cancelled exchanges |
| `GET` | `/api/transactions/:id` | Protected | Transaction details with overdue check (participants only) |
| `PATCH` | `/api/transactions/:id/request-return` | Protected | Initiate return confirmation (borrower only) |
| `PATCH` | `/api/transactions/:id/confirm-return` | Protected | Confirm return, complete transaction & restore item availability (owner only) |
| `PATCH` | `/api/transactions/:id/cancel` | Protected | Cancel `SCHEDULED` transaction before borrow start |

### Reviews (`/api/reviews`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/reviews` | Protected | Submit 1–5 star rating & optional comment for completed transaction |
| `GET` | `/api/reviews/user/:userId` | Public | Public user summary, average rating, total reviews & paginated reviews |
| `GET` | `/api/reviews/my` | Protected | Authenticated user's `received` or `given` review history |

---

## Local Installation Instructions

### Prerequisites

- Node.js `v18+` (developed and verified on `v22.20.0`)
- npm `v9+`
- MySQL `8.x`
- Cloudinary account (for uploading local image files)

### 1. Clone and Install Dependencies

```bash
git clone <your-github-repo-url>
cd ShareCircle-AI

# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

### 2. Configure Environment Variables

Copy the example templates (never commit `.env` files to GitHub):

```bash
# From ShareCircle-AI/
cp server/.env.example server/.env
cp client/.env.example client/.env
```

#### Backend Environment Variables (`server/.env`)

| Variable | Required | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | Yes | `development` locally or `production` when deployed |
| `PORT` | No | API server port (defaults to `5000`; Render/Railway inject `PORT` automatically) |
| `CLIENT_URL` | Yes | Allowed frontend origin(s) for CORS (comma-separated supported, e.g. `http://localhost:5173`) |
| `DATABASE_URL` | Yes | MySQL connection URI, e.g. `mysql://USER:PASSWORD@HOST:3306/sharecircle_ai` |
| `JWT_SECRET` | Yes | Long random secret key used to sign JWT cookies |
| `JWT_EXPIRES_IN` | No | JWT lifetime (defaults to `7d`) |
| `CLOUDINARY_CLOUD_NAME` | For file uploads | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | For file uploads | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | For file uploads | Cloudinary API secret |

#### Frontend Environment Variables (`client/.env`)

| Variable | Required | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | Yes | Backend API base URL (e.g., `http://localhost:5000/api` locally or `https://your-api.onrender.com/api` in production) |

### 3. Database Setup & Prisma Migration Commands

Create the MySQL database first:

```sql
CREATE DATABASE sharecircle_ai;
```

Run Prisma commands from `ShareCircle-AI/server/`:

```bash
# Validate schema syntax
npm run prisma:validate

# Generate Prisma Client
npm run prisma:generate

# Create and apply migrations in local development
npm run prisma:migrate -- --name init

# Apply existing migrations in production / CI
npm run prisma:migrate:deploy

# Check migration status
npm run prisma:migrate:status
```

### 4. Run Locally

```bash
# Terminal 1 — Start backend API (from ShareCircle-AI/server)
npm run dev

# Terminal 2 — Start frontend Vite dev server (from ShareCircle-AI/client)
npm run dev
```

### 5. Run Tests & Production Build Checks

```bash
# Backend integration & Supertest audit suites (from ShareCircle-AI/server)
npm test

# Frontend lint & production bundle (from ShareCircle-AI/client)
npm run lint
npm run build
```

---

## Production Deployment Guide

### Step 1: Provision Managed MySQL Database

1. Create a MySQL `8.x` database on a managed provider (such as **Railway MySQL**, **Aiven**, or **DigitalOcean Managed MySQL**).
2. Copy the provided MySQL connection string (`mysql://USER:PASSWORD@HOST:PORT/DATABASE?sslaccept=strict` if SSL is required by your provider).

### Step 2: Configure Cloudinary

1. Create a free Cloudinary account.
2. Copy your **Cloud Name**, **API Key**, and **API Secret** from the Cloudinary Dashboard.

### Step 3: Deploy Backend to Render or Railway

Because `prisma/schema.prisma` resides at the repository root (`prisma/`) while the backend resides in `server/`, configure the service from the **repository root (`ShareCircle-AI`)**:

- **Root Directory:** `.` (repository root, so `server/` can access `../prisma/schema.prisma`)
- **Build Command:**
  ```bash
  cd server && npm install && npm run prisma:generate && npm run prisma:migrate:deploy
  ```
- **Start Command:**
  ```bash
  cd server && npm start
  ```
- **Environment Variables:**
  - `NODE_ENV=production`
  - `CLIENT_URL=https://your-frontend.vercel.app`
  - `DATABASE_URL=<your-managed-mysql-url>`
  - `JWT_SECRET=<strong-random-64-char-secret>`
  - `JWT_EXPIRES_IN=7d`
  - `CLOUDINARY_CLOUD_NAME=<your-cloud-name>`
  - `CLOUDINARY_API_KEY=<your-api-key>`
  - `CLOUDINARY_API_SECRET=<your-api-secret>`

> **Note on Cookies Across Domains:** In production (`NODE_ENV=production`), the backend sets `HttpOnly`, `Secure`, and `SameSite=None` cookies and enables `trust proxy` (`app.set('trust proxy', 1)`). Ensure both frontend (Vercel) and backend (Render/Railway) use HTTPS and `CLIENT_URL` matches your exact Vercel URL without a path suffix.

### Step 4: Deploy Frontend to Vercel

1. Push the repository to GitHub.
2. Import the repository in **Vercel**:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `client`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable in Vercel:
   - `VITE_API_URL=https://your-backend-service.onrender.com/api` (replace with your Render/Railway backend URL + `/api`).
4. Deploy. `client/vercel.json` is included so React Router paths (`/marketplace`, `/smart-match`, `/items/:id`, `/dashboard`, etc.) rewrite cleanly to `/index.html`.
5. Update `CLIENT_URL` on Render/Railway if your Vercel domain changed, and verify `GET https://<your-backend>/api/health` returns `"status": "ok"` and `"database": "connected"`.
