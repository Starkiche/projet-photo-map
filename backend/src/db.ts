import Database from 'better-sqlite3'
import path from 'path'

const dbPath = path.join(process.cwd(), 'data/photo-map.db')

const db = new Database(dbPath)

db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS addresses (
    id INTEGER PRIMARY KEY,
    typeOfAdress TEXT NOT NULL DEFAULT '[]',
    title TEXT NOT NULL,
    pointsForts TEXT NOT NULL DEFAULT '[]',
    locationName TEXT NOT NULL,
    country TEXT NOT NULL,
    city TEXT,
    latitude REAL NOT NULL DEFAULT 0,
    longitude REAL NOT NULL DEFAULT 0,
    mainPicSrc TEXT NOT NULL DEFAULT '',
    additionalPicsSrc TEXT NOT NULL DEFAULT '[]',
    description TEXT NOT NULL DEFAULT '',
    googleMapsLink TEXT NOT NULL DEFAULT '',
    webSiteLink TEXT,
    noteConsomables REAL,
    noteLieu REAL
  );

  CREATE TABLE IF NOT EXISTS voyages (
    id INTEGER PRIMARY KEY,
    folder TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL DEFAULT 'voyage',
    title TEXT NOT NULL,
    resume TEXT,
    country TEXT,
    locations TEXT NOT NULL DEFAULT '[]',
    startDate TEXT,
    endDate TEXT,
    participants TEXT NOT NULL DEFAULT '[]',
    picture TEXT NOT NULL DEFAULT '',
    notes TEXT
  );

  CREATE TABLE IF NOT EXISTS photos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    voyage_folder TEXT NOT NULL,
    photo_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    thumb TEXT NOT NULL DEFAULT '',
    full TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL DEFAULT 'image',
    latitude REAL NOT NULL DEFAULT 0,
    longitude REAL NOT NULL DEFAULT 0,
    size REAL NOT NULL DEFAULT 0,
    date TEXT NOT NULL DEFAULT '',
    time TEXT,
    publicId TEXT,
    isDisplayedOnHomePage INTEGER NOT NULL DEFAULT 0,
    isMain INTEGER NOT NULL DEFAULT 0,
    cameraModel TEXT NOT NULL DEFAULT '',
    largeurPX INTEGER NOT NULL DEFAULT 0,
    longueurPX INTEGER NOT NULL DEFAULT 0,
    sizeLevel INTEGER DEFAULT 1,
    UNIQUE(voyage_folder, photo_id)
  );

  CREATE TABLE IF NOT EXISTS pays (
    id INTEGER PRIMARY KEY,
    nom TEXT NOT NULL UNIQUE,
    latitude REAL NOT NULL DEFAULT 0,
    longitude REAL NOT NULL DEFAULT 0,
    stats TEXT NOT NULL DEFAULT '{}',
    histoire TEXT,
    culture TEXT,
    interetsAVisiter TEXT
  );

  CREATE TABLE IF NOT EXISTS lieux (
    id INTEGER PRIMARY KEY,
    nom TEXT NOT NULL,
    nomNormalise TEXT NOT NULL UNIQUE,
    latitude REAL NOT NULL DEFAULT 0,
    longitude REAL NOT NULL DEFAULT 0,
    pays TEXT,
    stats TEXT NOT NULL DEFAULT '{}',
    titreAffiche TEXT,
    photo TEXT,
    additionalPics TEXT NOT NULL DEFAULT '[]',
    histoire TEXT,
    culture TEXT,
    interetsAVisiter TEXT
  );
`)

// Migration : ajout colonne url sur photos (R2)
const photosCols = (db.prepare(`PRAGMA table_info(photos)`).all() as { name: string }[]).map(c => c.name)
if (!photosCols.includes('url')) {
  db.exec(`ALTER TABLE photos ADD COLUMN url TEXT NOT NULL DEFAULT ''`)
}

// Migration : ajout colonne day_adresses sur voyages
const voyagesCols = (db.prepare(`PRAGMA table_info(voyages)`).all() as { name: string }[]).map(c => c.name)
if (!voyagesCols.includes('day_adresses')) {
  db.exec(`ALTER TABLE voyages ADD COLUMN day_adresses TEXT`)
}
if (!voyagesCols.includes('spine_color')) {
  db.exec(`ALTER TABLE voyages ADD COLUMN spine_color TEXT`)
}
if (!voyagesCols.includes('spine_pattern')) {
  db.exec(`ALTER TABLE voyages ADD COLUMN spine_pattern TEXT`)
}

// Migration : ajout des colonnes photo/additionalPics si elles n'existent pas (DB existante)
const lieuxCols = (db.prepare(`PRAGMA table_info(lieux)`).all() as { name: string }[]).map(c => c.name)
if (!lieuxCols.includes('photo')) {
  db.exec(`ALTER TABLE lieux ADD COLUMN photo TEXT`)
}
if (!lieuxCols.includes('additionalPics')) {
  db.exec(`ALTER TABLE lieux ADD COLUMN additionalPics TEXT NOT NULL DEFAULT '[]'`)
}

// Migration : liaison photo → adresse/lieu
if (!photosCols.includes('linked_address_id')) {
  db.exec(`ALTER TABLE photos ADD COLUMN linked_address_id INTEGER REFERENCES addresses(id) ON DELETE SET NULL`)
}
if (!photosCols.includes('linked_lieu_id')) {
  db.exec(`ALTER TABLE photos ADD COLUMN linked_lieu_id INTEGER REFERENCES lieux(id) ON DELETE SET NULL`)
}

export default db
