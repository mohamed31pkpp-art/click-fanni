/* ============================================================
   Project configuration.
   API_BASE_URL is a relative path by default ('api'), so the
   frontend works as-is when the API is served from the same
   domain/path (for example https://example.com/api/...).
   Point it to an absolute URL only if the API lives elsewhere.
   Load order: auth (head guard) -> config -> i18n -> locations -> demo-data -> api -> realtime -> dom -> ui -> app -> pages.
   ============================================================ */
window.APP_CONFIG = {
  APP_NAME: 'كليك فني',
  APP_NAME_EN: 'Click Fanni',
  SLOGAN: 'صلح بيتك بضغطة',
  SLOGAN_EN: 'Fix your home in one click',
  API_BASE_URL: 'api',
  // Temporary presentation mode. Set DEMO_MODE to false to disable all local demo data
  // and use real fetch requests to API_BASE_URL with no demo fallback.
  DEMO_MODE: true,
  // Platform commission deducted from technician earnings only (5%).
  // The real backend remains the source of truth when connected.
  PLATFORM_COMMISSION_RATE: 0.05,
  DEMO_DB_KEY: 'clickFanniDemoDB_v1',
  CURRENCY: 'ج.م',
  CURRENCY_EN: 'EGP',
  LOCALE: 'ar-EG',
  LOCALE_EN: 'en-EG',
  LANGUAGE_KEY: 'clickFanniLanguage',
  TOKEN_KEY: 'clickFanniToken',
  USER_KEY: 'clickFanniUser',
  // Download links. Buttons stay visible; empty links show a user message.
  APK_DOWNLOAD_URL: '',
  GOOGLE_PLAY_URL: '',
  APP_STORE_URL: '',
  // ASP.NET Core SignalR hub URL. Leave empty until the backend hub is ready.
  SIGNALR_HUB_URL: ''
};
