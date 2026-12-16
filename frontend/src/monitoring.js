import { init } from '@sentry/react';
import { safeEvent } from '../../safeEvent.mjs';

const dsn = import.meta.env.VITE_SENTRY_DSN ?? (import.meta.env.PROD
  ? 'https://a5b469008ca5f63662b7a422ba1d6adc@o4512604907962368.ingest.us.sentry.io/4512609738686464'
  : '');

if (dsn) init({
  dsn,
  environment: import.meta.env.MODE,
  sendDefaultPii: false,
  maxBreadcrumbs: 0,
  beforeSend: safeEvent,
});
