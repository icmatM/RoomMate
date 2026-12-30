CREATE TABLE IF NOT EXISTS rooms (
  id INT PRIMARY KEY, name TEXT UNIQUE NOT NULL, library TEXT NOT NULL,
  floor TEXT NOT NULL, capacity INT NOT NULL CHECK(capacity>0),
  facilities TEXT NOT NULL, opens INT NOT NULL, closes INT NOT NULL,
  CHECK (0 <= opens AND opens < closes AND closes <= 24)
);
INSERT INTO rooms VALUES
 (1,'Narra','Main Library','2nd floor',8,'Whiteboard,TV display',8,18),
 (2,'Acacia','Main Library','2nd floor',12,'Projector,Whiteboard',8,18),
 (3,'Molave','Graduate Library','1st floor',6,'Monitor,Whiteboard',8,18),
 (4,'Yakal','Graduate Library','1st floor',10,'Projector,HDMI',8,18),
 (5,'Kamagong','Main Library','3rd floor',16,'Projector,Whiteboard',8,18),
 (6,'Talisay','Graduate Library','2nd floor',4,'TV display,HDMI',8,18)
 ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS members (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fullname TEXT NOT NULL, school_id TEXT UNIQUE NOT NULL,
  office TEXT NOT NULL, email TEXT UNIQUE NOT NULL, passhash TEXT
);
INSERT INTO members (fullname,school_id,office,email)
SELECT 'Alex Reyes','DEMO-001','College of Computer Studies','alex@example.test'
WHERE NOT EXISTS (SELECT 1 FROM members WHERE school_id='DEMO-001');
INSERT INTO members (fullname,school_id,office,email)
SELECT 'Sam Cruz','DEMO-002','Academic Affairs','sam@example.test'
WHERE NOT EXISTS (SELECT 1 FROM members WHERE school_id='DEMO-002');

CREATE TABLE IF NOT EXISTS bookings (
  ref TEXT PRIMARY KEY, member_id INT NOT NULL REFERENCES members(id),
  room_id INT NOT NULL REFERENCES rooms(id), day DATE NOT NULL,
  first_hour INT NOT NULL CHECK(first_hour BETWEEN 0 AND 23),
  hours INT NOT NULL CHECK(hours BETWEEN 1 AND 3),
  party INT NOT NULL CHECK(party>0), purpose TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), cancelled_at TIMESTAMPTZ,
  UNIQUE(ref,member_id,room_id,day)
);
CREATE INDEX IF NOT EXISTS member_history ON bookings(member_id,day);
-- A booking occupies one row per whole hour. Cancellation frees those rows.
CREATE TABLE IF NOT EXISTS occupied (
  room_id INT NOT NULL, day DATE NOT NULL, hour INT NOT NULL CHECK(hour BETWEEN 0 AND 23),
  ref TEXT NOT NULL, member_id INT NOT NULL,
  PRIMARY KEY(room_id,day,hour),
  UNIQUE(member_id,day,hour),
  FOREIGN KEY(ref,member_id,room_id,day) REFERENCES bookings(ref,member_id,room_id,day)
);
-- Fictional reservations for the classroom demonstration, without personal data.
CREATE TABLE IF NOT EXISTS sample_blocks (
  room_id INT REFERENCES rooms(id), day DATE, hour INT, PRIMARY KEY(room_id,day,hour)
);
