-- Schema Postgres pour photo-map
-- À exécuter une fois sur la base Neon

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  first_name TEXT,
  last_name TEXT,
  birth_date DATE,
  avatar_url TEXT,
  cover_url TEXT,
  bio TEXT,
  interests TEXT NOT NULL DEFAULT '[]',
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invites (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id),
  used_by INTEGER REFERENCES users(id),
  used_at TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Inscription en attente de confirmation par email : rien n'existe dans `users` tant que le lien
-- envoyé par email n'a pas été cliqué (voir backend/src/routes/auth.ts, confirmEmail).
CREATE TABLE IF NOT EXISTS pending_registrations (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  username TEXT NOT NULL,
  birth_date DATE NOT NULL,
  password_hash TEXT NOT NULL,
  confirmation_token TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  last_sent_at TIMESTAMP NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pending_registrations_email ON pending_registrations(email);

CREATE TABLE IF NOT EXISTS follows (
  follower_id INTEGER NOT NULL REFERENCES users(id),
  followed_id INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, followed_id),
  CHECK (follower_id <> followed_id)
);

CREATE TABLE IF NOT EXISTS follow_requests (
  follower_id INTEGER NOT NULL REFERENCES users(id),
  followed_id INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, followed_id),
  CHECK (follower_id <> followed_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  recipient_id INTEGER NOT NULL REFERENCES users(id),
  actor_id INTEGER REFERENCES users(id),
  type TEXT NOT NULL,
  target_type TEXT,
  target_id INTEGER,
  read_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id, read_at, created_at DESC);

CREATE TABLE IF NOT EXISTS addresses (
  id SERIAL PRIMARY KEY,
  "typeOfAdress" TEXT NOT NULL DEFAULT '[]',
  title TEXT NOT NULL,
  "pointsForts" TEXT NOT NULL DEFAULT '[]',
  "locationName" TEXT NOT NULL,
  country TEXT NOT NULL,
  city TEXT,
  latitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  "mainPicSrc" TEXT NOT NULL DEFAULT '',
  "additionalPicsSrc" TEXT NOT NULL DEFAULT '[]',
  description TEXT NOT NULL DEFAULT '',
  "googleMapsLink" TEXT NOT NULL DEFAULT '',
  "webSiteLink" TEXT,
  "noteConsomables" DOUBLE PRECISION,
  "noteLieu" DOUBLE PRECISION,
  user_id INTEGER REFERENCES users(id),
  visibility TEXT NOT NULL DEFAULT 'public',
  "isTopAddress" BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS lieux (
  id SERIAL PRIMARY KEY,
  nom TEXT NOT NULL,
  "nomNormalise" TEXT NOT NULL UNIQUE,
  latitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  pays TEXT,
  stats TEXT NOT NULL DEFAULT '{}',
  "titreAffiche" TEXT,
  photo TEXT,
  "additionalPics" TEXT NOT NULL DEFAULT '[]',
  histoire TEXT,
  culture TEXT,
  "interetsAVisiter" TEXT,
  user_id INTEGER REFERENCES users(id),
  visibility TEXT NOT NULL DEFAULT 'public'
);

CREATE TABLE IF NOT EXISTS voyages (
  id SERIAL PRIMARY KEY,
  folder TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  resume TEXT,
  countries TEXT NOT NULL DEFAULT '[]',
  locations TEXT NOT NULL DEFAULT '[]',
  "startDate" TEXT,
  "endDate" TEXT,
  picture TEXT NOT NULL DEFAULT '',
  notes TEXT,
  day_adresses TEXT,
  spine_color TEXT,
  spine_pattern TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  user_id INTEGER REFERENCES users(id),
  visibility TEXT NOT NULL DEFAULT 'public'
);

CREATE TABLE IF NOT EXISTS photos (
  id SERIAL PRIMARY KEY,
  voyage_folder TEXT NOT NULL,
  photo_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL DEFAULT '',
  thumb TEXT NOT NULL DEFAULT '',
  "full" TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'image',
  latitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  size DOUBLE PRECISION NOT NULL DEFAULT 0,
  date TEXT NOT NULL DEFAULT '',
  "publicId" TEXT,
  "isDisplayedOnHomePage" BOOLEAN NOT NULL DEFAULT FALSE,
  "isMain" BOOLEAN NOT NULL DEFAULT FALSE,
  "cameraModel" TEXT NOT NULL DEFAULT '',
  "iso" INTEGER,
  "aperture" DOUBLE PRECISION,
  "shutterSpeed" DOUBLE PRECISION,
  "focalLength" DOUBLE PRECISION,
  "largeurPX" INTEGER NOT NULL DEFAULT 0,
  "longueurPX" INTEGER NOT NULL DEFAULT 0,
  "sizeLevel" INTEGER DEFAULT 1,
  linked_address_id INTEGER REFERENCES addresses(id) ON DELETE SET NULL,
  linked_lieu_id INTEGER REFERENCES lieux(id) ON DELETE SET NULL,
  user_id INTEGER REFERENCES users(id),
  visibility TEXT NOT NULL DEFAULT 'public',
  UNIQUE(voyage_folder, photo_id)
);

CREATE TABLE IF NOT EXISTS likes (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  target_type TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, target_type, target_id)
);
CREATE INDEX IF NOT EXISTS idx_likes_target ON likes(target_type, target_id);

CREATE TABLE IF NOT EXISTS comments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  target_type TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  edited_at TIMESTAMP,
  deleted_at TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_comments_target ON comments(target_type, target_id);

-- Table de référence en lecture seule (liste des pays du monde), utilisée pour l'autocomplete
-- du champ "pays" des albums. Peuplée par un seed idempotent au démarrage (voir server.ts).
CREATE TABLE IF NOT EXISTS pays (
  id SERIAL PRIMARY KEY,
  nom TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS page_views (
  id SERIAL PRIMARY KEY,
  path TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);
