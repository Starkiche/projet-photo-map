-- Schema Postgres pour photo-map
-- À exécuter une fois sur la base Neon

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
  "noteLieu" DOUBLE PRECISION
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
  "interetsAVisiter" TEXT
);

CREATE TABLE IF NOT EXISTS voyages (
  id SERIAL PRIMARY KEY,
  folder TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL DEFAULT 'voyage',
  title TEXT NOT NULL,
  resume TEXT,
  country TEXT,
  locations TEXT NOT NULL DEFAULT '[]',
  "startDate" TEXT,
  "endDate" TEXT,
  participants TEXT NOT NULL DEFAULT '[]',
  picture TEXT NOT NULL DEFAULT '',
  notes TEXT,
  day_adresses TEXT,
  spine_color TEXT,
  spine_pattern TEXT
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
  time TEXT,
  "publicId" TEXT,
  "isDisplayedOnHomePage" BOOLEAN NOT NULL DEFAULT FALSE,
  "isMain" BOOLEAN NOT NULL DEFAULT FALSE,
  "cameraModel" TEXT NOT NULL DEFAULT '',
  "largeurPX" INTEGER NOT NULL DEFAULT 0,
  "longueurPX" INTEGER NOT NULL DEFAULT 0,
  "sizeLevel" INTEGER DEFAULT 1,
  linked_address_id INTEGER REFERENCES addresses(id) ON DELETE SET NULL,
  linked_lieu_id INTEGER REFERENCES lieux(id) ON DELETE SET NULL,
  UNIQUE(voyage_folder, photo_id)
);

CREATE TABLE IF NOT EXISTS pays (
  id SERIAL PRIMARY KEY,
  nom TEXT NOT NULL UNIQUE,
  latitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  stats TEXT NOT NULL DEFAULT '{}',
  histoire TEXT,
  culture TEXT,
  "interetsAVisiter" TEXT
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
