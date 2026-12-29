// The SQLite database, used by both insecure.js and secure.js.
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite'); // built into Node.js

const db = new DatabaseSync(path.join(__dirname, 'campus.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    full_name TEXT NOT NULL,
    department TEXT NOT NULL,
    picture TEXT
  );
  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS registrations (
    user_id INTEGER NOT NULL REFERENCES users(id),
    course_id INTEGER NOT NULL REFERENCES courses(id),
    PRIMARY KEY (user_id, course_id)
  );

  -- Test accounts only. Plain-text passwords keep the demo simple.
  -- A real system should hash them, for example with bcrypt.
  INSERT OR IGNORE INTO users (id, username, password, full_name, department) VALUES
    (1, 'ali', 'ali123', 'Ali Raza', 'Computer Science'),
    (2, 'sana', 'sana123', 'Sana Khan', 'Software Engineering');

  INSERT OR IGNORE INTO courses (id, code, title) VALUES
    (1, 'CS-301', 'Web Security'),
    (2, 'CS-302', 'Database Systems'),
    (3, 'CS-303', 'Computer Networks');
`);

module.exports = db;
