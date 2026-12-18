// Allow only diagnostic locations. Raw messages and request data may contain checkout details.
export function safeEvent(event) {
  const values = event.exception?.values;
  if (!values?.length) return null;
  return {
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    environment: event.environment,
    level: event.level,
    tags: { status: String(event.tags?.status || "").match(/^5[0-9]{2}$/)?.[0] || "exception" },
    exception: {
      values: values.map(({ type, stacktrace }) => ({
        type: ['Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError'].includes(type) ? type : 'Error',
        value: 'Application exception',
        stacktrace: stacktrace && {
          frames: stacktrace.frames?.map(({ filename, lineno, colno, in_app }) => ({
            filename: filename?.split(/[?#]/)[0].split('/').pop()?.match(/^[\w.-]+\.[cm]?jsx?$/)?.[0] || 'unknown',
            lineno, colno, in_app,
          })),
        },
      })),
    },
  };
}
