/* ============================================================
   Click Fanni admin dashboard configuration.
   Same identity, same demo database and same backend contract as
   the customer/technician site, but a fully separate session:
   the admin token/user keys differ from the public site keys, so
   signing in here never signs the customer/technician out (and
   the public site rejects the Admin role anyway).
   API_BASE_URL is '../api' because the dashboard is published
   under the site subpath (.../click-fanni/dashboard/), so the
   shared backend stays at .../click-fanni/api. When the
   dashboard is deployed at a domain root, '../api' still
   resolves to '/api'. Point it to an absolute URL only if the
   API lives on another domain.
   Load order: admin-auth (head guard) -> config -> i18n ->
   locations -> demo-data -> api -> logo-data -> dom -> ui ->
   admin-service -> dashboard.
   ============================================================ */
window.APP_CONFIG = {
  APP_NAME: 'كليك فني',
  APP_NAME_EN: 'Click Fanni',
  SLOGAN: 'صلح بيتك بضغطة',
  SLOGAN_EN: 'Fix your home in one click',
  API_BASE_URL: '../api',
  // Temporary presentation mode, identical to the public site.
  // Set DEMO_MODE to false (here and on the public site) to use
  // the real backend with no demo fallback.
  DEMO_MODE: true,
  // Default platform commission (5%); the live value is stored in
  // the shared settings and editable from the dashboard settings.
  PLATFORM_COMMISSION_RATE: 0.05,
  // SAME demo database key as the public site: on the same origin
  // both apps read and write one shared localStorage database.
  DEMO_DB_KEY: 'clickFanniDemoDB_v1',
  CURRENCY: 'ج.م',
  CURRENCY_EN: 'EGP',
  LOCALE: 'ar-EG',
  LOCALE_EN: 'en-EG',
  LANGUAGE_KEY: 'clickFanniLanguage',
  // Separate admin session keys (public site: clickFanniToken/User).
  TOKEN_KEY: 'clickFanniAdminToken',
  USER_KEY: 'clickFanniAdminUser'
};
