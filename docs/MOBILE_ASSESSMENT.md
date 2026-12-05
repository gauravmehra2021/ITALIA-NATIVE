# SS Europa Student App — Phase 1–2 Assessment & Roadmap

Date: 2026-12-05. Based on reading the source of ITALIA-NATIVE (8cc0273), ITALIA-STUDENT (945bf6b),
ITALIA-backend (e1d1fdb) and ITALIA-ADMIN (d2df722). Nothing was changed while making this assessment.

## 1. Headline findings

1. **The app already exists, but it is not connected to the real learning platform.** It talks to a separate
   `MobileV1Controller` (`/api/v1/...`) that the student web does not use. Much of that controller is placeholder:
   - Dashboard stats (85 min, 82 %, 460 XP, 5-day streak) and the whole Progress screen are **hardcoded**.
   - "Lessons" come from the old `Material` collection, not the real Course → Unit → Module → Lesson curriculum
     the admin panel manages. `Completed` is always `false`. When a course has no materials (probably every real
     course), it returns **invented lessons** pointing at `assets.sseuropa.demo`.
   - Quizzes list every assessment in the database regardless of course. The answer check is
     `AnswerId.Contains('1') || Contains('2')`, which is not a real check.
   - Certificates use fake `sseuropa.demo` links, and Subscription returns a fake PayPal card.
   - Live classes use the old one-off `ClassSession`. The web switched to weekly `DailyClass` on 2026-12-03.
   - "Enroll" loops over every course. This is not a security hole, because `EnrollAsync` still enforces batch
     access, but it is wasted work.
2. **The app falls back to fake data on any error.** `src/api/services.ts` → `getOrFetch` catches every failure
   and shows `demoData.ts` ("Alex Morgan", "English for Everyday Life", fake quizzes), and enrolment and quiz
   errors are swallowed too. A student with a bad connection sees someone else's fake courses. This breaks the
   "no dummy data" rule.
3. **There is no lesson player.** The web's core experience is not in the app: the lesson with its blocks (text,
   vocabulary, dialogue, table, tip, video, audio, image, protected PDF, roleplay), the exercises (ListenPick,
   PickTranslation, PickWord, MatchPairs, FillBlank, WordOrder, TrueFalse), and the result (stars, XP, streak,
   unlock of the next lesson). The app does not save progress, so the web and the app cannot agree on it.
4. **Notifications are the one real, working part.** They use real endpoints, SignalR live updates, read/delete and
   paging. They can be kept with small changes.
5. **Session rule conflict.** `AuthService.CompleteLoginAsync` allows **one active session per student**. A login on
   web revokes the app's refresh token, so the app logs out within about 60 minutes, and the other way round. The
   app also emails a new OTP on **every** login, while the web asks for an OTP only when one is pending. As built,
   a student cannot stay signed in on both web and app.
6. **Accounts made by the team are not handled.** For students created from a paid enquiry, the web forces them to
   choose their own password (`mustChangePassword`). The app's login flow skips this.
7. **The Android identity is still the template's:** `applicationId com.myfirstapp`, package name "MyFirstApp", and
   the release build is signed with the **debug keystore**. Changing the applicationId means already-installed
   copies cannot update in place.
8. **Missing compared with web:** EN / PA / HI / UR languages and content translations, announcements on Home,
   My profile (phone number, change password), daily classes, module locking, and the "video pending" state.
9. **In the app but not in the web:** the Quizzes tab, Certificates, and the AI Tutor tab. The web has no quiz or
   certificate pages, and it hides the AI Tutor with `AI_TUTOR_ENABLED=false`. On the web, tests are Exam-kind
   lessons inside modules.

## 2. Ecosystem inventory

| Area | Web student (source of truth) | Backend endpoint | Current app |
|---|---|---|---|
| Sign-in | email+password → token; OTP only on verify | `POST /api/auth/login`, `/verify-otp` | `/api/v1/auth/login` → OTP every time |
| Sign-up | name, email, password, phone (+code) → OTP | `/api/auth/register` | `/api/v1/auth/register` ✓ |
| Forgot / reset | code by email | `/api/auth/forgot-password`, `/reset-password` | ✓ (same service) |
| Must change password | forced screen | `/api/auth/change-password` | ✗ |
| Refresh token | none (re-login after 60 min) | `/api/v1/auth/refresh` (real) | ✓ |
| Home | XP, streak, lessons, words, continue course, announcements, today's classes | `/api/learn/me`, `/api/announcements`, `/api/daily-classes/mine` | hardcoded `/api/v1/.../dashboard` |
| Courses | batch courses + enrol | `/api/learn/courses`, `/courses/{id}/enroll` | `Material`-based |
| Course outline | units → modules → lessons, locks, stars, next lesson | `/api/learn/courses/{id}` | ✗ |
| Lesson player | blocks + exercises + result | `/api/learn/lessons/{id}`, `/complete` | ✗ |
| Protected PDF | in-app viewer, 10-min signed link | `/api/documents/link` | ✗ (opened links externally) |
| Video / audio | private S3, signed links | via lesson DTO (`MediaLinks`) | external link only |
| Live classes | weekly classes, link only while open | `/api/daily-classes/mine` | old `ClassSession` |
| Progress | real per-course progress from outlines | `/api/learn/me` + outlines | hardcoded |
| Notifications | list, paging, read, delete, live | `/api/notifications/*`, `/hubs/notifications` | ✓ real (v1 wrappers) |
| Profile | name, phone, password, language | `/api/account/profile`, `/api/learn/me/language` | read-only |
| Languages | EN / PA / HI / UR + content translations | `/api/learn/translations` | ✗ |

## 3. Architecture decision (recommended)

**The app uses exactly the same endpoints as the student web** (`/api/auth`, `/api/learn`, `/api/documents`,
`/api/daily-classes`, `/api/notifications`, `/api/announcements`, `/api/account`). Same business logic, same
records, and progress shared automatically. The one exception is `POST /api/v1/auth/refresh`: it is real and works
on the same session table, so the app keeps it.

- `MobileV1Controller` is **left untouched**, so copies of the old app that are already installed keep working. The
  new app stops calling it. Once the old app is gone, it can be retired; that would be a separate decision.
- The app needs **no backend change**, except for the session rule (section 5). That one needs your decision.
- `demoData.ts` and every fallback to it are deleted. Errors show real error states with Retry.

### App structure
```
src/api        http client (envelope unwrap, refresh, timeout, errors) + one service file per area
src/auth       session (Keychain), must-change-password gate
src/features   home, courses, lesson (player, blocks, exercises), classes, progress, notifications, profile
src/components shared UI (Screen, Card, Button, states, ProgressBar, Stars)
src/i18n       EN/PA/HI/UR strings ported from web + content translations
src/theme      colours/spacing/typography (SS Europa navy/blue)
```
- **Navigation:** a bottom tab bar (Home · Courses · Classes · Progress · Profile), with stack screens for course,
  lesson, notifications and the PDF viewer. The Android back button closes the lesson and asks to confirm if
  practice is in progress.
- **State:** a small `useResource`-style hook plus React context for the session, learner summary, language and
  notifications. No Redux; the app does not need it.
- **Media:** video and audio play in the app with `react-native-video`. PDFs open in an in-app viewer
  (`react-native-pdf`, or a WebView with pdf.js) from the signed 10-minute link, with no download or share, the same
  rule as the web. Speech uses the `react-native-tts` already installed, with the Italian voice.
- **Network:** timeouts, a clear offline banner, retry, guards against submitting twice, and saving lesson
  completion again if the connection drops. There is no offline content cache, because PDFs are protected and must
  not be downloadable.
- **Security:** tokens stay in Keychain/Keystore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`), nothing sensitive is logged,
  release builds get a real keystore, no secrets ship in the bundle, and cleartext HTTP is off in release.

## 4. Module roadmap (each: build → wire real API → states → test against local API → test web parity)

| # | Module | Done when |
|---|---|---|
| 0 | Foundation: remove demo fallbacks, new http client for `/api/*` envelope, theme, i18n scaffold, app identity | builds; no fake data path left |
| 1 | Auth: login, sign-up (+phone), OTP, forgot/reset, must-change-password, refresh, logout, session expiry | same account works on web + app |
| 2 | Home: summary, continue course, announcements, today's classes | numbers match web for same student |
| 3 | Courses + outline: batch courses, enrol, units/modules/lessons, locks, next lesson | same visible courses/locks as web |
| 4 | Lesson player: all 10 block types, video/audio, protected PDF | renders every seeded lesson |
| 5 | Exercises + completion: 7 exercise types, result, stars/XP/streak, unlock | completing on app shows on web |
| 6 | Live classes (weekly, join only while open) | matches web list |
| 7 | Progress | matches web progress page |
| 8 | Notifications (keep, move to `/api/notifications`, open targets) | live + read state shared with web |
| 9 | Profile: phone, password, language, sign out | edits visible on web/admin |
| 10 | Release: keystore, versioning, proguard, release APK, device test, regression on web/admin | green flag |

Removed from the app because the web does not have them, or they are fake: the Quizzes tab, Certificates,
Subscription, and the AI Tutor while it is off on the web.

## 5. Decisions needed from the owner

1. **Session rule.** Should one student be able to stay signed in on the web *and* the app at once? Allowing it
   needs a small backend change (one web session plus one app session) that touches shared login code.
2. **Android package id.** Change `com.myfirstapp` to e.g. `com.sseuropa.student` (recommended before any public
   release; existing installs would need a reinstall)?
3. **Real device.** None is connected now; final sign-off needs an Android phone with USB debugging.
4. **Closed-app push notifications** need a Firebase project (google-services.json) from the client's account.
   Without it, notifications arrive only while the app is open.

## 6. Testing strategy
- Run the local API (in-memory store, port 5080) with seeded courses: same student on web and app, and check
  progress, enrolment and notifications both ways.
- Run the backend test suite before and after any backend change (the existing `SSeuropa.Tests`).
- Unit tests for the http client (envelope, refresh, 401 → logout) and for exercise answer checking.
- Run on the emulator for every module, and on a real device before the green flag. Check the release APK build.
- Regression: build the web student and admin apps, and run the backend tests. No web or admin code changes are
  planned.

## 7. Progress log
| Module | Status | Notes |
|---|---|---|
| Assessment | done | this document |
| 0 Backend: web + app sessions | built, 147/147 backend tests pass | `client` claim (web/app); one session of each kind; sign-out per kind; password change ends both. Not committed / not deployed. |
| 1 Foundation | built | http client (envelope, one shared refresh, sign-out on refused refresh), Keychain session, device id `app-…`, i18n (website dictionaries + app strings), theme, UI kit, offline banner |
| 2 Auth | built | sign in / register (+ phone) / OTP / forgot + reset / forced first password; same rules as the website |
| 3 Home, Courses, Course | built | real `/api/learn/*` data; batch-gated enroll; unit/module/lesson locks from the API |
| 4–5 Lesson player | built | blocks (text, vocab, dialogue, role-play tap/type, table, tip, video, audio, image, PDF), exercises (choice, match, word order), result saved with `/complete`; leave-confirm on back during practice |
| 6 PDF viewer | built | signed 10-min link, pdf.js in a local WebView page, name + email watermark, no download/print |
| 7 Live classes | built | `/api/daily-classes/mine`, join window 5 min before → end, refetch each minute |
| 8 Progress, Profile | built | same numbers as the website; phone, language, password, sign out (app only) |
| 9 Notifications | built | list/paging/read/delete + SignalR live + in-app banner |
| 10 Android release | in progress | id `com.sseuropa.student`, name "SS Europa", upload keystore (git-ignored), version 1.0.0 (1) |
| Unit tests | 11/11 pass | lesson rules (same as website) + API client refresh/sign-out |
| 11 Push (Firebase) | built, tested on phone | app in background and fully closed: pop-up with title/text; one phone per student; token removed on sign-out; server sends only when `Fcm__ServiceAccountFile` is set. Android only. |
| Real-phone QA (Samsung M31, 2026-12-05) | done | see "Fixes from real-phone testing" below |

### Fixes from real-phone testing (2026-12-05)
- **Keyboard covered fields** (the app is edge to edge, so Android no longer resizes for the keyboard): `hooks/useKeyboardScroll.ts` scrolls the focused field above the keyboard's top edge, on sign-in, change password, Profile and lessons. The lesson's bottom bar hides while the keyboard is open (`hooks/useKeyboardOpen.ts`), so the role-play answer box stays visible.
- **Enter key**: password fields go to the next field; the last one submits; the button stays disabled until every field is filled.
- **Urdu right to left**: the whole app mirrors for Urdu like the website. Android applies a direction only when React starts, so `i18n/direction.ts` reloads once (native module `AppRestart`, `android/.../AppRestartPackage.kt`) after the choice is saved to the account. Lesson content (Italian) stays left to right (`LtrContent`); arrows flip; the Italian flag stripe keeps its order.
- Language chip "(Urdu) اردو" order; empty stars visible on the dark course header; Progress unit counts leave out pending videos (1/13, not 1/17); "Back to course" on the result screen; notification delete confirm text in all four languages; "1 unit / 1 module" (was "1 units"); the course title on a course card opens the course.
- Not changed (website, out of scope): the website's Progress page still counts pending videos (1/17), and says "1 units".

### Known limitations (to decide later)
- Urdu: bullets in translated lesson lists stay on the left; English words inside Urdu screens are right-aligned (Android behaviour).
- Role-play: no microphone in the app yet (needs a speech-recognition library); replies are tapped or typed.
- iPhone: not built yet (needs Apple Developer account, APNs key in Firebase, a Mac).
- Screenshots of the PDF viewer are not blocked (the website cannot block them either); the watermark identifies the student.
