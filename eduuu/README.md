# EDULARS

EDULARS is a browser-based school management application. The frontend and
Node.js API are separate projects: the frontend is in `eduuu/` and the backend
is in the sibling `eduuu-api/` folder. Authenticated requests use JWT tokens;
school records are loaded from and saved through the MongoDB-backed API.

## Run locally on Windows

### Start the backend

Open PowerShell in `eduuu-api/` and run:

```powershell
npm.cmd ci
npm.cmd run dev
```

The API listens on `http://localhost:5000`. It requires a working MongoDB URI
and a `JWT_SECRET` of at least 32 characters in the backend's private `.env`.
The server does not fall back to in-memory records when MongoDB is unavailable.
See [`eduuu-api/README.md`](../eduuu-api/README.md) for setup and deployment.

### Start the frontend

Double-click `Run EDULARS.vbs` to launch the frontend at
http://127.0.0.1:5500/main.html. The backend allows both localhost frontend
origins in development. Alternatively, open `eduuu/` in Visual Studio Code and
use Live Server.

The frontend defaults to the local API when opened from `localhost` or
`127.0.0.1`. When deployed, it uses the Render service URL
`https://edulars-api.onrender.com/api`. If the service uses a custom URL, set
`window.EDULARS_API_URL` before `js/data.js` loads in `main.html`, for example:

```html
<script>window.EDULARS_API_URL = 'https://your-api-host.example/api';</script>
```

Add the deployed frontend's exact origin to the backend's `FRONTEND_URL`
setting. Do not include a path or trailing slash.

### Deploy the static frontend

The `eduuu/` folder is the complete static frontend; it has no build step or
server-side runtime. Deploy that folder to a static host and serve `main.html`
as the site entry point. Keep the `components/` and `js/` folders at their
existing relative paths. The API remains a separate service for sign-in and
school data. Set `window.EDULARS_API_URL` before `js/data.js` loads when using
a different API host, and add the static site's exact origin to the API's
`FRONTEND_URL`. Do not put backend secrets in the static frontend.

## Welcome, sign-in, and school registration

The welcome screen leads to sign-in. Administrators use their email, school
ID, administrator ID, and password. Teachers, students, and parents use their
school ID as the username and the personal login ID provided by the school
administrator as the password.

The developer-only console is available at `/super-admin.html`. It requires
the backend's privately configured `SUPER_ADMIN_EMAIL` and
`SUPER_ADMIN_PASSWORD_HASH`. Only a signed-in super-admin can register a
school administrator. The console generates the school ID and administrator
ID, marks the school and administrator verified and active, and provides
school suspension, administrator activation/deactivation, and password reset.
The URL is not secret; access is enforced by the API.

Administrators can create classes, teacher accounts, and student records in
the frontend. Teacher and student accounts receive generated personal login
IDs, shown once after account creation. The API stores only password hashes.
The admin can choose the school's primary color under Settings; it is shared
with teachers and other users who sign in with that school's ID.
The admin can also upload a PNG, JPEG, or WebP school logo up to 10 MB in
source size. It is resized and compressed in the browser to 1 MB or less before
saving. The school name and logo then appear in the navigation; the school name
appears in the lesson-note heading.
Images added to lesson notes are also resized and compressed; animated GIFs
retain their animation and must be no larger than 300 KB.

Parent accounts can be created by an authenticated administrator through
`POST /api/users` with role `parent`; the generated personal login ID is
returned once. Set the student's parent email to that account's email to link
the parent to the student record.

## Frontend features and persistence

- **Administrator:** dashboard, student and teacher directories, classes,
  tuition schedules, lesson-plan review, fee payments and invoices, library,
  timetable, announcements, reports, and settings.
- **Teacher:** assigned classes and students, attendance, assignments,
  assignment responses, lesson plans, and announcements.
- **Student:** assignments and submissions, grades, timetable, lesson plans,
  attendance, library, fees, and announcements.
- **Parent:** child profile, grades, attendance, fees, invoices, announcements,
  and messages to the child's teachers.

Directory, assignment, attendance, lesson-plan, fee, invoice, library,
timetable, message, announcement, and settings mutations use authenticated API
requests. A successful UI save is followed by a reload from the API; failed
requests are shown as errors rather than treated as saved. Authentication
tokens are kept in `sessionStorage` and cleared on logout.

Fee payments entered through this interface are administrative/parent records;
the application does not currently integrate a payment processor. Email/SMS
delivery is also not configured.

## Project layout

```text
eduuu/
├── main.html                  App shell and JavaScript loading order
├── main.js                    Loads HTML component fragments
├── components/                Login, navigation, content, and modal markup
└── js/
    ├── data.js                API client, application state, role menus
    ├── login.js               API authentication and session handling
    ├── navigation.js          Route selection and page rendering
    └── pages/                 Role-specific frontend screens

eduuu-api/
├── src/models/                Mongoose schemas
├── src/routes/                Authentication, read, and write API routes
├── src/services/              Role and record access rules
└── README.md                  Backend setup, deployment, and API details
```

The frontend has no build step or `package.json`; it loads its presentation
libraries from CDNs. The backend requires Node.js 20 or newer. Swagger is
available at `/api/docs` and the OpenAPI JSON at `/api-docs-json`.
