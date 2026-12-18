import * as Sentry from '@sentry/node';
import { safeEvent } from '../safeEvent.mjs';

const dsn = process.env.SENTRY_DSN ?? (process.env.NODE_ENV === 'production'
  ? 'https://82dad38b534d363f1e15125dc51d6ff5@o4512604907962368.ingest.us.sentry.io/4512609738817536'
  : '');

if (dsn) Sentry.init({
  dsn,
  environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
  sendDefaultPii: false,
  maxBreadcrumbs: 0,
  beforeSend: safeEvent,
});

export function monitorResponses(req, res, next) {
  if (dsn) res.once('finish', () => {
    if (res.statusCode < 500) return;
    Sentry.captureException(res.locals.monitoringError || new Error('API failure'), { tags: { status: res.statusCode } });
    if (process.env.VERCEL) void Sentry.flush(1500);
  });
  next();
}
