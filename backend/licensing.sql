CREATE TABLE IF NOT EXISTS members (
    handle TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL,
    salt BLOB NOT NULL, password_hash BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS member_sessions (
    token_hash TEXT PRIMARY KEY, handle TEXT NOT NULL REFERENCES members, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS artworks (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES members, title TEXT NOT NULL,
    collection TEXT NOT NULL, region TEXT NOT NULL, sha256 TEXT NOT NULL UNIQUE,
    extension TEXT NOT NULL, master BLOB NOT NULL, preview BLOB NOT NULL,
    terms TEXT NOT NULL, commission_bps INTEGER NOT NULL CHECK (commission_bps BETWEEN 0 AND 9999),
    status TEXT NOT NULL DEFAULT 'draft', flagged INTEGER NOT NULL DEFAULT 0,
    review_note TEXT NOT NULL DEFAULT '', reviewer TEXT REFERENCES members,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS artwork_shares (
    work TEXT NOT NULL REFERENCES artworks, artist TEXT NOT NULL REFERENCES members,
    bps INTEGER NOT NULL CHECK (bps BETWEEN 1 AND 10000), accepted INTEGER NOT NULL,
    PRIMARY KEY (work, artist)
);
CREATE TABLE IF NOT EXISTS buyer_sheets (
    id TEXT PRIMARY KEY, buyer TEXT NOT NULL REFERENCES members, workshop TEXT REFERENCES members,
    share_code TEXT NOT NULL UNIQUE, request_id TEXT NOT NULL,
    brief TEXT NOT NULL, snapshot TEXT NOT NULL, created_at TEXT NOT NULL,
    state TEXT NOT NULL DEFAULT 'draft', choice INTEGER, signed_by TEXT, approved_at TEXT,
    payment_ref TEXT UNIQUE, paid_at TEXT, payment_operator TEXT REFERENCES members, use_clearance TEXT,
    UNIQUE(buyer, request_id)
);
CREATE TABLE IF NOT EXISTS sheet_sources (
    sheet TEXT NOT NULL REFERENCES buyer_sheets, work TEXT NOT NULL REFERENCES artworks,
    PRIMARY KEY (sheet, work)
);
CREATE TABLE IF NOT EXISTS sheet_art (
    sheet TEXT PRIMARY KEY REFERENCES buyer_sheets, original_rgb BLOB NOT NULL, labels BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS sheet_plates (
    sheet TEXT NOT NULL REFERENCES buyer_sheets, option INTEGER NOT NULL, preview BLOB NOT NULL,
    PRIMARY KEY (sheet, option)
);
CREATE TABLE IF NOT EXISTS exclusive_reservations (
    work TEXT PRIMARY KEY REFERENCES artworks, sheet TEXT NOT NULL REFERENCES buyer_sheets
);
CREATE TABLE IF NOT EXISTS earnings (
    sheet TEXT NOT NULL REFERENCES buyer_sheets, artist TEXT NOT NULL REFERENCES members,
    amount_minor INTEGER NOT NULL, payout_ref TEXT UNIQUE, paid_at TEXT, operator TEXT REFERENCES members,
    PRIMARY KEY (sheet, artist)
);
CREATE TABLE IF NOT EXISTS fabric_samples (
    id TEXT PRIMARY KEY, sheet TEXT NOT NULL REFERENCES buyer_sheets, author TEXT NOT NULL REFERENCES members,
    verdict TEXT NOT NULL, note TEXT NOT NULL, photo BLOB NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sheets_buyer ON buyer_sheets(buyer);
CREATE INDEX IF NOT EXISTS shares_by_artist ON artwork_shares(artist);
CREATE INDEX IF NOT EXISTS earnings_by_artist ON earnings(artist);
