const { z } = require('zod');
const { HttpError, badRequest } = require('./errors');

const isoDate = z.iso.datetime({ offset: true });

const CATEGORIES = ['Seminar', 'Workshop', 'Career', 'Competition', 'Social'];

const schemas = {
  register: z.object({
    name: z.string().trim().min(2).max(100),
    username: z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{3,30}$/, 'Use 3 to 30 letters, numbers, dots, dashes or underscores').optional(),
    email: z.email().max(255).transform((e) => e.toLowerCase()),
    password: z.string().min(8).max(128),
  }),
  // Final contract: { username, password }. The midterm client's { email, password } still works.
  login: z.union([
    z.object({ username: z.string().trim().min(1).max(50), password: z.string().min(1) }),
    z.object({ email: z.email().transform((e) => e.toLowerCase()), password: z.string().min(1) }),
  ]),
  createUser: z.object({
    name: z.string().trim().min(2).max(100),
    email: z.email().max(255).transform((e) => e.toLowerCase()),
    password: z.string().min(8).max(128),
    role: z.enum(['student', 'staff', 'admin']),
  }),
  changeRole: z.object({ role: z.enum(['student', 'staff', 'admin']) }),
  createEvent: z
    .object({
      title: z.string().trim().min(3).max(200),
      description: z.string().max(5000).default(''),
      category: z.enum(CATEGORIES).default('Seminar'),
      venue: z.string().trim().min(2).max(200),
      startsAt: isoDate,
      endsAt: isoDate,
      capacity: z.int().min(1).max(10000),
    })
    .refine((e) => new Date(e.endsAt) > new Date(e.startsAt), { message: 'endsAt must be after startsAt', path: ['endsAt'] }),
  updateEvent: z
    .object({
      title: z.string().trim().min(3).max(200),
      description: z.string().max(5000),
      category: z.enum(CATEGORIES),
      venue: z.string().trim().min(2).max(200),
      startsAt: isoDate,
      endsAt: isoDate,
      capacity: z.int().min(1).max(10000),
    })
    .partial()
    .refine((e) => Object.keys(e).length > 0, { message: 'Provide at least one field to update' }),
  createReservation: z.object({ seats: z.int().min(1).max(10).default(1) }),
  changeStatus: z.object({ status: z.enum(['confirmed', 'completed', 'cancelled']) }),
  reservationFilter: z.object({
    status: z.enum(['pending', 'confirmed', 'completed', 'cancelled']).optional(),
    eventId: z.uuid().optional(),
  }),
  resourceQuery: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    q: z.string().trim().max(100).default(''),
    category: z.enum(CATEGORIES).optional(),
    sort: z.enum(['date', 'seats', 'title']).default('date'),
    available: z.enum(['1']).optional(),
  }),
  bookingQuery: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(5000).default(200),
    q: z.string().trim().max(100).default(''),
    status: z.enum(['pending', 'confirmed', 'completed', 'cancelled']).optional(),
  }),
  checkIn: z.object({ code: z.string().trim().toUpperCase().regex(/^[0-9A-F]{10}$/, 'A ticket code has 10 characters') }),
  createBooking: z.object({ resourceId: z.uuid(), seats: z.int().min(1).max(10).default(1) }),
  uuid: z.uuid(),
};

/** Parse `data` with a schema, throwing a 400 (or the given status) with field-level details on failure. */
function parse(schema, data, status = 400) {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.') || null, message: i.message }));
    throw new HttpError(status, 'VALIDATION_ERROR', 'Request validation failed', details);
  }
  return result.data;
}

/** Validate a :id route parameter. */
function parseId(value, what = 'id') {
  const result = schemas.uuid.safeParse(value);
  if (!result.success) throw badRequest(`${what} must be a valid UUID`);
  return result.data;
}

/** Turn user text into a LIKE pattern in which % and _ are literal. */
const likePattern = (text) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

module.exports = { schemas, parse, parseId, likePattern };
