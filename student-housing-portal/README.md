# GNIT Student Housing Portal — Backend API

A production-ready Node.js / Express.js / MongoDB backend for a student housing
portal exclusive to **Guru Nanak Institute of Technology (GNIT)** students —
helping them discover verified PGs, messes, and rental rooms near campus.

---

## ✨ Tech Stack

| Concern              | Technology                          |
|-----------------------|--------------------------------------|
| Runtime               | Node.js (>=18)                      |
| Framework              | Express.js                          |
| Database               | MongoDB + Mongoose                  |
| Auth                    | JWT (access + refresh), bcryptjs    |
| File uploads            | Multer (memory storage) + Cloudinary|
| Real-time chat           | Socket.IO                           |
| Validation               | express-validator                   |
| Security                 | Helmet, CORS, express-mongo-sanitize, xss-clean, express-rate-limit |
| Logging                   | Morgan                             |
| Email                      | Nodemailer                        |

---

## 🏗️ Architecture (MVC)

```
student-housing-portal/
├── server.js                  # Entry point: HTTP server + Socket.IO bootstrap
├── src/
│   ├── app.js                  # Express app: middleware + route mounting
│   ├── config/
│   │   ├── db.js                # MongoDB connection
│   │   └── cloudinary.js        # Cloudinary SDK config
│   ├── models/                  # Mongoose schemas (M)
│   │   ├── User.js
│   │   ├── Listing.js
│   │   ├── Chat.js
│   │   ├── Message.js
│   │   ├── Favourite.js
│   │   └── Report.js
│   ├── controllers/             # Business logic (C)
│   │   ├── authController.js
│   │   ├── userController.js
│   │   ├── listingController.js
│   │   ├── favouriteController.js
│   │   ├── chatController.js
│   │   ├── reportController.js
│   │   └── adminController.js
│   ├── routes/                  # Route definitions (V → API surface)
│   │   ├── authRoutes.js
│   │   ├── userRoutes.js
│   │   ├── listingRoutes.js
│   │   ├── favouriteRoutes.js
│   │   ├── chatRoutes.js
│   │   ├── reportRoutes.js
│   │   └── adminRoutes.js
│   ├── middleware/
│   │   ├── auth.js               # JWT verification (protect)
│   │   ├── role.js                # Role-based authorization
│   │   ├── validate.js            # express-validator result handler
│   │   ├── upload.js              # Multer configs
│   │   ├── rateLimiter.js         # General + auth rate limiters
│   │   ├── errorHandler.js        # Centralized error handler
│   │   └── notFound.js            # 404 handler
│   ├── validators/                 # express-validator rule chains
│   ├── utils/
│   │   ├── ApiError.js
│   │   ├── ApiResponse.js
│   │   ├── asyncHandler.js
│   │   ├── generateTokens.js
│   │   ├── sendEmail.js
│   │   └── seedAdmin.js
│   └── sockets/
│       └── socketHandler.js        # Real-time chat (Socket.IO)
├── package.json
├── .env.example
└── .gitignore
```

---

## 🚀 Getting Started

### 1. Install dependencies
```bash
cd student-housing-portal
npm install
```

### 2. Configure environment variables
```bash
cp .env.example .env
```
Fill in: `MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, Cloudinary
credentials, SMTP credentials, and `ALLOWED_STUDENT_EMAIL_DOMAIN`
(defaults to `gnit.ac.in` so only official college emails can register as
students).

### 3. Run MongoDB
Use a local MongoDB instance or a MongoDB Atlas connection string in `MONGO_URI`.

### 4. Seed the first admin account
```bash
npm run seed:admin
```
This reads `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`.

### 5. Start the server
```bash
npm run dev     # development (nodemon)
npm start       # production
```

The API will be available at `http://localhost:5000/api/v1` and a health
check at `http://localhost:5000/health`.

---

## 🔐 Authentication Flow

- **Register** → student (`/auth/register/student`, restricted to the
  college email domain) or owner (`/auth/register/owner`).
- **Login** → returns a short-lived **access token** (response body) and a
  long-lived **refresh token** (httpOnly cookie + response body, for mobile
  clients that can't use cookies).
- **Refresh** → `POST /auth/refresh-token` exchanges a valid refresh token
  for a new access token. Refresh tokens are stored per-user (supports
  multiple devices) and invalidated on logout or password reset.
- **Authorization header**: `Authorization: Bearer <accessToken>` is
  required on all protected routes.
- **Role-based access**: `student`, `owner`, `admin` — enforced via the
  `authorize(...)` middleware.
- Owners must additionally be **verified by an admin**
  (`ownerDetails.isVerified`) before they can publish listings.

---

## 📚 API Reference (v1, base path `/api/v1`)

### Auth — `/auth`
| Method | Endpoint                  | Access | Description |
|--------|----------------------------|--------|--------------|
| POST   | `/register/student`        | Public | Register a student (college email only) |
| POST   | `/register/owner`          | Public | Register a property owner |
| POST   | `/login`                   | Public | Login (any role) |
| POST   | `/refresh-token`           | Public | Exchange refresh token for new access token |
| POST   | `/logout`                  | Private | Invalidate refresh token |
| POST   | `/verify-email`            | Public | Verify email via token |
| POST   | `/forgot-password`         | Public | Request password reset email |
| POST   | `/reset-password`          | Public | Reset password via token |

### Users — `/users`
| Method | Endpoint                    | Access | Description |
|--------|-------------------------------|--------|--------------|
| GET    | `/me`                          | Private | Get own profile |
| PATCH  | `/me`                           | Private | Update profile |
| POST   | `/me/photo`                     | Private | Upload profile photo |
| POST   | `/me/verification-docs`         | Owner   | Submit verification documents |

### Listings — `/listings`
| Method | Endpoint                                | Access | Description |
|--------|-------------------------------------------|--------|--------------|
| GET    | `/`                                        | Public | Search/filter/paginate listings |
| GET    | `/my-listings`                             | Owner  | Owner's own listings |
| POST   | `/`                                        | Owner (verified) | Create listing (multipart, field `images`) |
| GET    | `/:id`                                     | Public | Get single listing |
| PATCH  | `/:id`                                     | Owner/Admin | Update listing |
| DELETE | `/:id`                                     | Owner/Admin | Soft delete listing |
| DELETE | `/:id/permanent`                           | Admin  | Hard delete + remove images |
| POST   | `/:id/images`                              | Owner  | Add more images |
| DELETE | `/:id/images/:imageId`                     | Owner  | Remove one image |
| PATCH  | `/:id/status`                              | Owner  | Mark available/occupied |
| POST   | `/:id/interested`                          | Student | Mark interest |
| GET    | `/:id/interested-students`                 | Owner/Admin | View interested students |

**Search/filter query params:** `keyword, area, landmark, minRent, maxRent,
propertyType, roomType, genderPreference, wifi, foodAvailable, AC,
attachedBathroom, page, limit, sortBy, order`

### Favourites — `/favourites`
| Method | Endpoint            | Access  | Description |
|--------|-----------------------|---------|--------------|
| GET    | `/`                    | Student | List saved listings |
| POST   | `/:listingId`          | Student | Save a listing |
| DELETE | `/:listingId`          | Student | Remove a listing |

### Chats — `/chats`
| Method | Endpoint                          | Access | Description |
|--------|--------------------------------------|--------|--------------|
| POST   | `/`                                   | Private | Start/fetch a chat with an owner |
| GET    | `/`                                    | Private | List my chats |
| GET    | `/:chatId/messages`                    | Private | Paginated chat history |
| POST   | `/:chatId/messages`                    | Private | Send message (REST fallback; multipart for images) |
| POST   | `/:chatId/share-contact`               | Owner   | Manually share phone number |
| POST   | `/:chatId/share-location`              | Owner   | Manually share exact map location |
| PATCH  | `/:chatId/read`                        | Private | Mark messages read |
| POST   | `/:chatId/block`                       | Private | Block the other participant |
| POST   | `/:chatId/unblock`                     | Private | Unblock |

### Reports — `/reports`
| Method | Endpoint        | Access  | Description |
|--------|-------------------|---------|--------------|
| POST   | `/`                | Student | Report a fake/misleading listing |
| GET    | `/my-reports`      | Student | View own submitted reports |

### Admin — `/admin` (all routes admin-only)
| Method | Endpoint                       | Description |
|--------|-----------------------------------|--------------|
| GET    | `/dashboard`                       | Summary stats |
| GET    | `/analytics`                       | Aggregated analytics |
| GET    | `/students`                        | List/search students |
| GET    | `/owners`                          | List/search owners |
| PATCH  | `/owners/:id/verify`               | Verify an owner |
| PATCH  | `/owners/:id/unverify`             | Revoke owner verification |
| PATCH  | `/users/:id/block`                 | Block any user |
| PATCH  | `/users/:id/unblock`               | Unblock a user |
| GET    | `/listings/pending`                | Listings awaiting approval |
| PATCH  | `/listings/:id/approve`            | Approve listing |
| PATCH  | `/listings/:id/reject`             | Reject listing (with reason) |
| DELETE | `/listings/:id`                    | Remove fake listing permanently |
| GET    | `/reports`                         | View all reports (filter by status) |
| PATCH  | `/reports/:id`                     | Review a report |

---

## 💬 Real-time Chat (Socket.IO)

Connect with the access token:
```js
const socket = io('http://localhost:5000', {
  auth: { token: accessToken },
});
```

**Client → Server events**
- `join_chat` `{ chatId }`
- `leave_chat` `{ chatId }`
- `send_message` `{ chatId, messageType, text | sharedContact | sharedLocation }` (ack callback supported)
- `typing` / `stop_typing` `{ chatId }`
- `mark_read` `{ chatId }`

**Server → Client events**
- `new_message` — new message payload
- `typing` / `stop_typing` — `{ chatId, userId }`
- `messages_read` — `{ chatId, readBy }`
- `user_online` / `user_offline` — `{ userId, lastSeen? }`
- `error_message` — `{ message }`

Contact and exact-location sharing are **owner-initiated only** — students
never see precise coordinates or phone numbers until the owner explicitly
shares them inside the chat, both via REST (`/chats/:chatId/share-contact`,
`/chats/:chatId/share-location`) and the equivalent Socket.IO `send_message`
event.

---

## 🛡️ Security Measures

- **Helmet** — secure HTTP headers
- **CORS** — restricted to `CLIENT_URL`, credentials enabled
- **express-rate-limit** — general API limiter + strict auth-route limiter
- **express-mongo-sanitize** — strips `$`/`.` operators from input to prevent NoSQL injection
- **xss-clean** — sanitizes request data against XSS payloads
- **express-validator** — schema validation on every mutating route
- **bcryptjs** — password hashing (configurable salt rounds)
- **JWT** — short-lived access tokens + rotated refresh tokens stored server-side, invalidated on logout/password reset/block
- **Role-based authorization** at the route level
- Listings require **admin approval** before being publicly visible, and owners require **admin verification** before publishing

---

## 📦 Consistent Response Shape

All endpoints respond with:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Listings fetched successfully",
  "data": { }
}
```
Errors:
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [{ "field": "rent", "message": "Rent must be a positive number" }]
}
```

---

## 🧩 Listing Model Fields

`title, description, rent, securityDeposit, propertyType, roomType,
genderPreference, foodAvailable, wifi, attachedBathroom, AC,
availableSeats, availableFrom, area, landmark, approximateLatitude,
approximateLongitude, exactLocationHidden (default true), images, ownerId,
status, verified, approvalStatus, createdAt`

Exact coordinates are intentionally **not** exposed publicly
(`exactLocationHidden: true` by default) — only an approximate area/landmark
is shown on listings; the owner shares the precise Google Maps pin manually
once a real conversation has started.

---

## 📝 Notes for Production

- Set `NODE_ENV=production` to disable verbose error stacks and enable secure cookies.
- Put MongoDB indexes (already defined in schemas) under monitoring for slow queries as data grows.
- Consider a process manager (PM2) or container orchestration (Docker/K8s) for deployment.
- Add a CI pipeline to run lint/tests before deploy (not included in this scaffold).
