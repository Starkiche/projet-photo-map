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
  hide_tutorials BOOLEAN NOT NULL DEFAULT FALSE,
  plan TEXT NOT NULL DEFAULT 'free',
  premium_until TIMESTAMPTZ,
  premium_ended_at TIMESTAMPTZ,
  premium_reminder_sent_at TIMESTAMPTZ,
  premium_cleanup_at TIMESTAMPTZ,
  premium_since TIMESTAMPTZ,
  premium_cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  reset_token TEXT,
  reset_token_expires_at TIMESTAMP,
  reset_token_sent_at TIMESTAMP,
  last_seen_at TIMESTAMPTZ,
  app_opened_at TIMESTAMPTZ,
  cgu_accepted_at TIMESTAMPTZ,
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
  birth_date DATE,
  password_hash TEXT NOT NULL,
  confirmation_token TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  last_sent_at TIMESTAMP NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMP NOT NULL,
  -- NULL : demande en attente de validation par un admin (aucun email envoyé)
  approved_at TIMESTAMPTZ,
  cgu_accepted_at TIMESTAMPTZ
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
  "isTopAddress" BOOLEAN NOT NULL DEFAULT FALSE,
  r2_bytes BIGINT,
  pic_thumbs JSONB NOT NULL DEFAULT '{}'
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
  card_style TEXT,
  premium_card_style TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  user_id INTEGER REFERENCES users(id),
  visibility TEXT NOT NULL DEFAULT 'public',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  "hiddenFromFeed" BOOLEAN NOT NULL DEFAULT FALSE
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
  user_id INTEGER REFERENCES users(id),
  visibility TEXT NOT NULL DEFAULT 'public',
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "displayedOnHomePageAt" TIMESTAMP,
  tags TEXT NOT NULL DEFAULT '[]',
  "hiddenFromFeed" BOOLEAN NOT NULL DEFAULT FALSE,
  "originalPhoto" TEXT,
  "editSettings" TEXT,
  "videoUrl" TEXT,
  "videoKey" TEXT,
  duration DOUBLE PRECISION,
  -- Fichier d'origine tel qu'envoyé (octets) et version retouchée pleine résolution (lib/photoSource.ts)
  source_key TEXT,
  source_size BIGINT,
  r2_bytes BIGINT,
  source_mime TEXT,
  source_name TEXT,
  edited_key TEXT,
  -- Miniature carrée de la page « Toutes mes photos » et url dont elle est tirée (lib/gridThumbs.ts)
  grid_thumb_key TEXT,
  grid_thumb_src TEXT,
  row_thumb_key TEXT,
  row_thumb_src TEXT,
  UNIQUE(voyage_folder, photo_id)
);

-- Signalements de photos par les utilisateurs, traités depuis le board admin (routes/photoReports.ts).
CREATE TABLE IF NOT EXISTS photo_reports (
  id SERIAL PRIMARY KEY,
  photo_id INTEGER NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  comment TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (photo_id, reporter_id)
);

ALTER TABLE photos ADD COLUMN IF NOT EXISTS view_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE photos ADD COLUMN IF NOT EXISTS download_count INTEGER NOT NULL DEFAULT 0;
-- Vues d'une photo : une par personne et par jour (compteurs photos.view_count / download_count).
CREATE TABLE IF NOT EXISTS photo_views (
  photo_id INTEGER NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  viewed_on DATE NOT NULL DEFAULT CURRENT_DATE,
  PRIMARY KEY (photo_id, user_id, viewed_on)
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

-- Listes d'adresses communautaires ("Adresses de la communauté", Explorer) — toujours visibles par
-- tout le monde, contribution_scope restreint seulement le droit d'y ajouter une adresse.
CREATE TABLE IF NOT EXISTS address_lists (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  user_id INTEGER NOT NULL REFERENCES users(id),
  contribution_scope TEXT NOT NULL DEFAULT 'everyone',
  default_zoom INTEGER,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS address_list_items (
  id SERIAL PRIMARY KEY,
  list_id INTEGER NOT NULL REFERENCES address_lists(id) ON DELETE CASCADE,
  address_id INTEGER NOT NULL REFERENCES addresses(id) ON DELETE CASCADE,
  added_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (list_id, address_id)
);
CREATE INDEX IF NOT EXISTS idx_address_list_items_list ON address_list_items(list_id);

-- Planificateur de voyage ("Planifier un voyage") : voir les commentaires détaillés dans
-- server.ts (initDb) pour la logique de chaque colonne.
CREATE TABLE IF NOT EXISTS trip_plans (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  destination TEXT NOT NULL,
  start_date TEXT,
  end_date TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trip_participants (
  id SERIAL PRIMARY KEY,
  trip_plan_id INTEGER NOT NULL REFERENCES trip_plans(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id),
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'participant',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_trip_participants_plan ON trip_participants(trip_plan_id);

CREATE TABLE IF NOT EXISTS trip_items (
  id SERIAL PRIMARY KEY,
  trip_plan_id INTEGER NOT NULL REFERENCES trip_plans(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  title TEXT,
  start_date TEXT,
  end_date TEXT,
  note_text TEXT,
  transport_type TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  amount NUMERIC(10, 2),
  currency TEXT NOT NULL DEFAULT 'EUR',
  payer_participant_ids TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_trip_items_plan ON trip_items(trip_plan_id);

CREATE TABLE IF NOT EXISTS trip_places (
  id SERIAL PRIMARY KEY,
  trip_item_id INTEGER NOT NULL REFERENCES trip_items(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  address_id INTEGER REFERENCES addresses(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  photo_url TEXT,
  note_text TEXT,
  amount NUMERIC(10, 2),
  currency TEXT NOT NULL DEFAULT 'EUR',
  payer_participant_ids TEXT,
  "typeOfAdress" TEXT NOT NULL DEFAULT '[]',
  -- Découpage jour par jour d'un bloc : affectation jour/moment de ce lieu, NULL = non classé
  -- (lieu créé avant cette colonne, ou bloc sans dates).
  day_date DATE,
  time_of_day TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_trip_places_item ON trip_places(trip_item_id);

-- Billets de transport (train/avion/voiture/bateau/autre) rattachés à un jour précis d'un bloc.
CREATE TABLE IF NOT EXISTS trip_tickets (
  id SERIAL PRIMARY KEY,
  trip_item_id INTEGER NOT NULL REFERENCES trip_items(id) ON DELETE CASCADE,
  day_date DATE,
  time_of_day TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  transport_type TEXT NOT NULL DEFAULT 'train',
  departure_place TEXT,
  arrival_place TEXT,
  departure_time TEXT,
  arrival_time TEXT,
  note_text TEXT,
  amount NUMERIC(10, 2),
  currency TEXT NOT NULL DEFAULT 'EUR',
  payer_participant_ids TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_trip_tickets_item ON trip_tickets(trip_item_id);
-- Hébergements d'une étape (nuits de check_in_date incluse à check_out_date exclue).
CREATE TABLE IF NOT EXISTS trip_stays (
    id SERIAL PRIMARY KEY,
    trip_item_id INTEGER NOT NULL REFERENCES trip_items(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    check_in_date DATE NOT NULL,
    check_out_date DATE NOT NULL,
    check_in_time TEXT,
    check_out_time TEXT,
    link TEXT,
    note_text TEXT,
    amount NUMERIC(10, 2),
    currency TEXT NOT NULL DEFAULT 'EUR',
    price_mode TEXT NOT NULL DEFAULT 'total',
    payer_participant_ids TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );

-- Notes d'une journée d'étape (moment, ou « À caler » si time_of_day est NULL).
CREATE TABLE IF NOT EXISTS trip_day_notes (
  id SERIAL PRIMARY KEY,
  trip_item_id INTEGER NOT NULL REFERENCES trip_items(id) ON DELETE CASCADE,
  day_date DATE NOT NULL,
  time_of_day TEXT,
  text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Billets joints à une adresse (même principe que ceux d'un billet).
CREATE TABLE IF NOT EXISTS trip_place_files (
    id SERIAL PRIMARY KEY,
    place_id INTEGER NOT NULL REFERENCES trip_places(id) ON DELETE CASCADE,
    participant_id INTEGER REFERENCES trip_participants(id) ON DELETE SET NULL,
    r2_key TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  );

-- Fichiers des billets (plusieurs par billet, rattachés ou non à un participant).
CREATE TABLE IF NOT EXISTS trip_ticket_files (
  id SERIAL PRIMARY KEY,
  ticket_id INTEGER NOT NULL REFERENCES trip_tickets(id) ON DELETE CASCADE,
  participant_id INTEGER REFERENCES trip_participants(id) ON DELETE SET NULL,
  r2_key TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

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

-- Reconnaissance des personnes sur ses photos (routes/faces.ts, lib/faces.ts) : données privées du
-- propriétaire des photos (jamais montrées à quelqu'un d'autre), effacées quand il désactive la fonction.
ALTER TABLE users ADD COLUMN IF NOT EXISTS faces_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS library_layout JSONB;

-- Notifications sur le téléphone (lib/push.ts) : réglages par catégorie (NULL = tout activé) et
-- appareils abonnés.
ALTER TABLE users ADD COLUMN IF NOT EXISTS push_prefs JSONB;
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON push_subscriptions(user_id);
-- Personnes dont on ne veut plus de notifications (bouton « … » d'une notification), ni dans la
-- cloche ni sur le téléphone (notificationWantedSql, lib/notificationQuery.ts).
CREATE TABLE IF NOT EXISTS notification_mutes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  muted_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, muted_user_id)
);
-- Tâches quotidiennes déjà faites (ex. rappel du défi, lib/challengeReminder.ts).
CREATE TABLE IF NOT EXISTS scheduled_job_runs (
  job TEXT NOT NULL,
  run_date DATE NOT NULL,
  ran_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (job, run_date)
);
-- Image (photos.url) dont les visages ont été trouvés ; différente de url = à réanalyser (retouche).
ALTER TABLE photos ADD COLUMN IF NOT EXISTS faces_scan_src TEXT;
CREATE TABLE IF NOT EXISTS face_people (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_face_people_user_name ON face_people(user_id, lower(name));
CREATE TABLE IF NOT EXISTS photo_faces (
  id SERIAL PRIMARY KEY,
  photo_id INTEGER NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  box_x REAL NOT NULL,
  box_y REAL NOT NULL,
  box_w REAL NOT NULL,
  box_h REAL NOT NULL,
  score REAL NOT NULL DEFAULT 0,
  descriptor BYTEA NOT NULL,
  thumb BYTEA,
  person_id INTEGER REFERENCES face_people(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'unknown',
  similarity REAL,
  rejected_person_ids INTEGER[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_photo_faces_photo ON photo_faces(photo_id);
CREATE INDEX IF NOT EXISTS idx_photo_faces_user_status ON photo_faces(user_id, status);
CREATE INDEX IF NOT EXISTS idx_photo_faces_person ON photo_faces(person_id);
