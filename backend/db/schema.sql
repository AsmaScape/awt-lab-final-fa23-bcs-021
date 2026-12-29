-- CUI Campus Resource Booking Service — Variant 1
-- Catalogue resource (A) = events (with a seat capacity)
-- Booking resource  (B) = reservations
--
-- Corrections vs. the handwritten proposal:
--   * Reservation is its own table (B), not a field nested inside a seat.
--   * The lifecycle status (pending/confirmed/completed/cancelled) belongs to the reservation, not the seat.
--   * Users are a real table with a role column (student/staff/admin) so RBAC and ownership can be enforced.
--   * Seats are modelled as a capacity count on the event + a denormalised seats_reserved counter,
--     updated atomically in the same transaction as the reservation, so the 409 "No seats left" rule
--     can never be broken by two students booking at the same moment.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('student', 'staff', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE reservation_status AS ENUM ('pending', 'confirmed', 'completed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  role          user_role    NOT NULL DEFAULT 'student',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Final exam: the API contract logs in with a username (student1 / staff1) instead of an email.
ALTER TABLE users ADD COLUMN IF NOT EXISTS username VARCHAR(50) UNIQUE;

CREATE TABLE IF NOT EXISTS events (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title          VARCHAR(200) NOT NULL,
  description    TEXT         NOT NULL DEFAULT '',
  venue          VARCHAR(200) NOT NULL,
  starts_at      TIMESTAMPTZ  NOT NULL,
  ends_at        TIMESTAMPTZ  NOT NULL,
  capacity       INTEGER      NOT NULL CHECK (capacity > 0),
  seats_reserved INTEGER      NOT NULL DEFAULT 0,
  created_by     UUID         NOT NULL REFERENCES users(id),
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT seats_within_capacity CHECK (seats_reserved >= 0 AND seats_reserved <= capacity),
  CONSTRAINT ends_after_start      CHECK (ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS reservations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    UUID               NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  student_id  UUID               NOT NULL REFERENCES users(id),
  seats       INTEGER            NOT NULL CHECK (seats BETWEEN 1 AND 10),
  status      reservation_status NOT NULL DEFAULT 'pending',
  created_at  TIMESTAMPTZ        NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ        NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_events_starts_at        ON events(starts_at);
CREATE INDEX IF NOT EXISTS idx_reservations_event      ON reservations(event_id);
CREATE INDEX IF NOT EXISTS idx_reservations_student    ON reservations(student_id);
CREATE INDEX IF NOT EXISTS idx_reservations_status     ON reservations(status);

-- Final exam extras -------------------------------------------------------------------------
ALTER TABLE events ADD COLUMN IF NOT EXISTS category VARCHAR(30) NOT NULL DEFAULT 'Seminar';

-- Random code printed on the ticket as a QR code and checked at the door.
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS ticket_code VARCHAR(10) NOT NULL
  DEFAULT upper(encode(gen_random_bytes(5), 'hex'));
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS from_waitlist BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_ticket ON reservations(ticket_code);

-- One waiting place per student per event; first come, first served by created_at.
CREATE TABLE IF NOT EXISTS waitlist (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    UUID        NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  student_id  UUID        NOT NULL REFERENCES users(id),
  seats       INTEGER     NOT NULL CHECK (seats BETWEEN 1 AND 10),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (event_id, student_id)
);
