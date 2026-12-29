const { HttpError } = require('../lib/errors');

function notFoundHandler(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}` } });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.details !== undefined && { details: err.details }) },
    });
  }
  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Malformed JSON body' } });
  }
  // DB check constraint backstop (should be unreachable thanks to the conditional updates)
  if (err.code === '23514') {
    return res.status(409).json({ error: { code: 'CONSTRAINT_VIOLATION', message: 'Request conflicts with a data rule' } });
  }
  console.error('[error]', err);
  return res.status(500).json({ error: { code: 'INTERNAL', message: 'Unexpected server error' } });
}

module.exports = { notFoundHandler, errorHandler };
