import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { safeEvent } from '../../safeEvent.mjs';

test('removes customer data while retaining diagnostic locations', () => {
  const clean = safeEvent({
    request: { headers: { authorization: 'private' } },
    user: { email: 'private' },
    breadcrumbs: [{ message: 'private' }],
    exception: { values: [{ value: 'private', stacktrace: {
      frames: [{ filename: '/private/app.js?token=private', lineno: 32, vars: { secret: 'private' } }],
    } }] },
  });
  assert.ok(!JSON.stringify(clean).includes('private'));
  assert.equal(clean.exception.values[0].stacktrace.frames[0].filename, 'app.js');
});

test('only server failures generate an event', async () => {
  process.env.SENTRY_DSN = 'https://public@localhost/1';
  const { monitorResponses } = await import('../monitoring.js');
  const Sentry = await import('@sentry/node');
  const reports = [];
  Sentry.getClient().getTransport().send = async envelope => {
    reports.push(envelope[1][0][1]);
    return { statusCode: 200 };
  };
  for (const statusCode of [200, 401, 404, 503]) {
    const res = Object.assign(new EventEmitter(), { statusCode, locals: {} });
    monitorResponses({}, res, () => res.emit('finish'));
  }
  await Sentry.flush(2000);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].tags.status, '503');
  await Sentry.close();
});
