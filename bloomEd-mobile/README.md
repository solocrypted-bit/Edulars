# bloomEd Mobile

Native Android/iOS companion for the bloomEd school API. It supports the
existing administrator, teacher, student, and parent sign-in flows and uses
the same school records as the web frontend. Super-admin school registration
remains in the protected web console.

## Run locally

Install dependencies and configure the API URL:

```powershell
npm.cmd ci
Copy-Item .env.example .env.local
npm.cmd start
```

The default production API is `https://edulars-api.onrender.com/api`. For
Android Emulator development, set `EXPO_PUBLIC_API_URL` to
`http://10.0.2.2:5000/api`. For a physical device, use an HTTPS API or the
development computer's reachable LAN address. The backend must be running and
reachable from the device.

Sign in using the existing web credentials:

- Administrators: email, school ID, administrator ID, and password.
- Teachers, students, and parents: school ID and the personal login ID as the
  password.

The app stores its access token in Expo SecureStore. Records remain in the
existing API/database; no backend secrets or school data are bundled in the
APK. Administrators can post updates, maintain attendance, and adjust school
branding. Teachers can post assignments, lesson notes, updates, and attendance.
Students can view assignments and submit responses.

## Build an Android APK

Install the EAS CLI and sign in to an Expo account:

```powershell
npm.cmd install --global eas-cli
eas.cmd login
eas.cmd build:configure
```

Set `EXPO_PUBLIC_API_URL` in the EAS project environment (or in a local
`.env.local`) to the deployed HTTPS API. Then run:

```powershell
npm.cmd run build:apk
```

The `preview` profile in `eas.json` produces an installable APK through Expo's
cloud build service. Download the APK from the completed EAS build page. A
local Android build also requires Android Studio/SDK and a Java Development
Kit.
