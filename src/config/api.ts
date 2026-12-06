/**
 * The SS Europa API, the same one the student website uses.
 *
 * Release builds always use the live API. Debug builds use DEV_API_BASE_URL: a local API (`dotnet run` on port 5080)
 * reached from a USB-connected phone or emulator through `adb reverse tcp:5080 tcp:5080`.
 */
const LIVE_API_BASE_URL = 'https://api.sseuropa.com';
const DEV_API_BASE_URL = 'http://localhost:5080';

export const API_BASE_URL = __DEV__ ? DEV_API_BASE_URL : LIVE_API_BASE_URL;
export const API_TIMEOUT_MS = 20_000;

/** The student website, for links the app hands over to the browser. */
export const WEBSITE_URL = 'https://student.sseuropa.com';

/** Shown on the profile screen. Keep in step with versionName in android/app/build.gradle. */
export const APP_VERSION = '1.0.0';

/** Legal pages on the public website (also the URLs given to Google Play / the App Store). */
export const LEGAL_LINKS = {
  privacy: 'https://sseuropa.com/privacy-policy',
  terms: 'https://sseuropa.com/terms',
  deleteAccount: 'https://sseuropa.com/delete-account',
};
