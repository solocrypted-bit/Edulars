# bloomEd API

The bloomEd backend is a standalone Node.js/Express service using MongoDB
Atlas, JWT authentication, role-scoped access, and Swagger/OpenAPI. The static
frontend is maintained separately in the sibling `bloomEd-frontend/` folder.

## Runtime and security

- Node.js 20 or newer. Render starts the service with `npm start`.
- The server binds to `0.0.0.0` and the platform-provided `PORT`.
- MongoDB and a `JWT_SECRET` of at least 32 characters are mandatory. Startup
  fails closed when either is missing or invalid.
- Passwords are hashed with bcrypt before storage. Login tokens expire after
  eight hours.
- Helmet, CORS origin allowlisting, JSON body limits, login throttling,
  request logging, graceful shutdown, and liveness/readiness probes are
  configured.
- Authenticated routes enforce role permissions and automatically scope every
  school-owned record to the authenticated user's school.
- A separate super-admin login uses `SUPER_ADMIN_EMAIL` and
  `SUPER_ADMIN_PASSWORD_HASH`; no shared/default credentials are provided.

## Local development (Windows)

From this `bloomEd-backend/` directory:

```powershell
npm.cmd ci
```

Create a private `.env` file. Set `MONGODB_URI` and a private, random
`JWT_SECRET` (minimum 32 characters). Configure `SUPER_ADMIN_EMAIL` and a
bcrypt hash in `SUPER_ADMIN_PASSWORD_HASH` to enable developer access. Generate
the hash in PowerShell without putting the password in command history:

```powershell
$securePassword = Read-Host "Super-admin password" -AsSecureString
$plainPassword = [System.Net.NetworkCredential]::new("", $securePassword).Password
$env:SUPER_ADMIN_PASSWORD = $plainPassword
node -e "require('bcryptjs').hash(process.env.SUPER_ADMIN_PASSWORD, 12).then(console.log)"
Remove-Item Env:SUPER_ADMIN_PASSWORD
```

Save only the generated bcrypt hash in the private backend environment. The
frontend runs at `http://127.0.0.1:5500`; development CORS accepts that origin
and `http://localhost:5500`.

```powershell
npm.cmd run dev
```

The API listens at `http://localhost:5000`. `npm.cmd start` runs the same API
without nodemon. MongoDB must be reachable before the server starts. If Node
cannot resolve Atlas SRV records via the system resolver, optionally configure
`DNS_SERVERS` for local development; normally leave it unset on Render.

Open `http://127.0.0.1:5500/super-admin.html` to use the developer console.
It lists schools, school admins, and account status. The backend checks the
configured super-admin credentials on every login; the dashboard URL itself is
not an access control. Only a signed-in super-admin can create a school
administrator. Creating one generates an abbreviation-based school ID and
administrator ID and activates the verified school immediately.

## Render deployment

1. Create a MongoDB Atlas database/user and permit connections from the Render
   service. Prefer a narrow Atlas network allowlist.
2. Deploy this folder as a Render Blueprint using `render.yaml`.
3. Configure `MONGODB_URI`, `FRONTEND_URL` (exact frontend origin without a
   path or trailing slash), and `API_PUBLIC_URL` in Render.
4. Configure `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD_HASH` in Render's
   private environment settings. `render.yaml` generates a JWT secret; keep
   all secrets in environment settings, not source control.
5. After deploy, confirm `/api/health/ready` returns HTTP 200 and open
   `/api/docs`.
6. Visit `/super-admin.html` on the frontend and use the authenticated
   super-admin console to create schools and administrators.

The frontend defaults to the local API for localhost and to
`https://edulars-api.onrender.com/api` otherwise. If Render assigns a different
public API URL, set `window.bloomEd_API_URL` before `js/data.js` loads in the
frontend's `main.html`. The configured `FRONTEND_URL` must match the browser's
origin for CORS to allow requests.

## API documentation

- Swagger UI: `/api/docs`
- OpenAPI JSON: `/api-docs-json`
- Health: `GET /api/health/live`, `GET /api/health/ready`
- Authentication: `GET /api/auth/branding`, `POST /api/auth/login`,
  `GET /api/auth/me`
- Developer console: `POST /api/super-admin/login`,
  `POST /api/super-admin/schools`,
  `GET /api/super-admin/schools`,
  `DELETE /api/super-admin/schools/{schoolId}` (permanently deletes the school
  and its tenant data),
  `PATCH /api/super-admin/schools/{schoolId}/status`,
  `PATCH /api/super-admin/schools/{schoolId}/admins/{adminId}`
- Dashboard: `GET /api/dashboard`
- Directory reads: `GET /api/students`, `/api/teachers`, `/api/classes`
- Directory writes (administrator): `POST`, `PUT`, `DELETE` on
  `/api/students`, `/api/teachers`, and `/api/classes`
- Delegated teacher admin access (administrator only): `GET`, `POST`
  `/api/admin-access`, `DELETE /api/admin-access/{teacherId}`. Grants are
  limited to selected feature groups and are checked by the API on each
  request. The teacher's personal login ID is used only as a lookup credential;
  it is never stored in the access list.
- Account creation (administrator): `POST /api/users` with name, email, and a
  non-admin role (`teacher`, `student`, or `parent`). The API generates a
  personal login ID and returns it once; the school ID is the username and
  that personal ID is the initial password.
- Academics reads: `GET /api/academics/grades`,
  `/api/academics/lesson-plans`, `/api/academics/attendance`
- Academics writes: `POST /api/academics/grades`,
  `/api/academics/attendance`, `/api/academics/lesson-plans`;
  `PUT /api/academics/lesson-plans/{id}` for editing/submitting/reviewing
- Assignments: `GET`, `POST /api/assignments`; student submissions use
  `GET`, `POST /api/assignment-submissions`
- Finance reads: `GET /api/finance/fees`, `/api/finance/payments`,
  `/api/finance/invoices`
- Finance writes: `POST /api/finance/payments`, `/api/finance/invoices`;
  administrators update tuition with `PATCH /api/classes/{id}/fee`
- School life reads: `GET /api/school-life/announcements`,
  `/api/school-life/library`, `/api/school-life/library/borrowed`,
  `/api/school-life/timetable`, `/api/school-life/messages`
- School life writes: `POST /api/school-life/announcements`,
  `/api/school-life/library`, `/api/school-life/library/{id}/borrow`,
  `/api/school-life/library/returns/{id}`, `/api/school-life/timetable`,
  `/api/school-life/messages`
- Settings/reports: `GET`, `PUT /api/settings`; `GET /api/reports`

Protected endpoints require an `Authorization` header with a Bearer JWT.
Collection endpoints support an optional `limit` query parameter (maximum
500). Write endpoints validate input and enforce role and record ownership.
Teacher and student accounts are created from the frontend with generated
personal login IDs; parent accounts are created by an administrator and linked
to students using the parent's email address. Personal IDs are returned only
when the account is created, while their password hashes are stored by the
API. Student and teacher record IDs are shown alongside their one-time login
credentials. Administrators can grant teachers selected student directory,
teacher directory, class management, academics, finance, reports, and school
life features from Settings. Revoke a teacher's access there; deactivating the
teacher also clears their grants. Administrators can set the school's primary
color and upload a PNG, JPEG, or
WebP logo (up to 1 MB) in Settings. Both are stored with that school's settings
and shared with teachers and other users who sign in to that school. The school
name and uploaded logo appear in the navigation, and the school name appears
in the lesson-note heading.

Fee payments entered in the application are records; there is no payment
processor integration. Email/SMS delivery for school notifications is not
configured.
MongoDB transactions used for school setup, payment, and fee-schedule updates
require a replica set; Atlas provides this.

## Optional demo seed

Demo sample records are never added automatically and are refused in
production. In a non-production environment, set `DEMO_PASSWORD` to a private
password of at least 12 characters, then run `npm.cmd run seed:demo`. This
creates fictional records and accounts for development only. Do not use demo
data for real student or payment records.

## Checks

```powershell
npm.cmd run check
npm.cmd run test:tenancy
npm.cmd run test:school-theme
npm.cmd run test:admin-access
```

The check validates JavaScript syntax without requiring a live MongoDB
connection. The focused tests validate tenant isolation and school color
settings without a live MongoDB connection.
