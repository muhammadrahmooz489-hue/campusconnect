// SECURE VERSION. Prepared queries for all input, and protected file uploads.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const session = require('express-session');
const multer = require('multer');
const db = require('./db');
const { esc, page, loginForm } = require('./page');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'strict' },
}));

// Only lets logged-in students continue.
function requireLogin(req, res, next) {
  const user = req.session.userId
    && db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId);
  if (!user) return res.redirect('/');
  req.user = user;
  next();
}

// ---------- Task 1: login ----------

app.get('/', (req, res) => {
  res.send(page('Student login (SECURE)', loginForm));
});

app.post('/login', (req, res, next) => {
  const username = String(req.body?.username || '');
  const password = String(req.body?.password || '');

  // The ? placeholders keep user input as DATA. It is never read as SQL.
  const sql = 'SELECT * FROM users WHERE username = ? AND password = ?';

  // Prepared statement: the SQL is compiled first, the values are bound after.
  const user = db.prepare(sql).get(username, password);
  if (!user) {
    return res.status(401).send(page('Login result (SECURE)',
      `<p class="bad">Invalid username or password</p><p>Query used:</p><code>${sql}</code><a href="/">Try again</a>`));
  }

  // A new session ID at login, so an old one cannot be reused.
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.userId = user.id;
    res.redirect('/profile');
  });
});

app.post('/logout', (req, res, next) => {
  req.session.destroy((err) => (err ? next(err) : res.redirect('/')));
});

// ---------- Profile and course registration ----------

app.get('/profile', requireLogin, (req, res) => {
  const user = req.user;
  const courses = db.prepare(`
    SELECT courses.*, registrations.user_id AS registered
    FROM courses
    LEFT JOIN registrations ON registrations.course_id = courses.id AND registrations.user_id = ?
    ORDER BY courses.code`).all(user.id);

  const picture = user.picture
    ? '<img src="/picture" alt="Your profile picture">'
    : '<p>No profile picture yet.</p>';

  const courseRows = courses.map((course) => `
    <li>
      <span>${esc(course.code)} ${esc(course.title)}</span>
      ${course.registered ? '<strong>Registered</strong>' : `
      <form method="post" action="/courses">
        <input type="hidden" name="courseId" value="${course.id}">
        <button>Register</button>
      </form>`}
    </li>`).join('');

  res.send(page('Student profile (SECURE)', `
    <p class="good">Logged in as "${esc(user.username)}"</p>
    ${picture}
    <p><strong>${esc(user.full_name)}</strong>, ${esc(user.department)}</p>

    <h2>Profile picture</h2>
    <form method="post" action="/upload" enctype="multipart/form-data">
      <label for="picture">JPG or PNG, up to 2 MB</label>
      <input id="picture" name="picture" type="file">
      <button>Upload</button>
    </form>

    <h2>Update profile</h2>
    <form method="post" action="/profile">
      <label for="fullName">Full name</label>
      <input id="fullName" name="fullName" value="${esc(user.full_name)}" maxlength="60" required>
      <button>Save</button>
    </form>

    <h2>Course registration</h2>
    <ul>${courseRows}</ul>

    <form method="post" action="/logout"><button>Log out</button></form>`));
});

app.post('/profile', requireLogin, (req, res) => {
  const fullName = String(req.body?.fullName || '').trim().slice(0, 60);
  if (fullName) {
    db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName, req.user.id);
  }
  res.redirect('/profile');
});

app.post('/courses', requireLogin, (req, res) => {
  const course = db.prepare('SELECT id FROM courses WHERE id = ?').get(String(req.body?.courseId || ''));
  if (course) {
    db.prepare('INSERT OR IGNORE INTO registrations (user_id, course_id) VALUES (?, ?)')
      .run(req.user.id, course.id);
  }
  res.redirect('/profile');
});

// ---------- Task 2: file upload ----------

// Control 4: this folder is NOT served by express.static.
const UPLOAD_DIR = path.join(__dirname, 'private_uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED = { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] };
const MAX_SIZE = 2 * 1024 * 1024; // 2 MB

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    // Control 3: a random name, so the user cannot choose it.
    filename: (req, file, cb) => {
      cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase());
    },
  }),
  // Control 2: file-size limit.
  limits: { fileSize: MAX_SIZE, files: 1 },
  // Control 1: the extension must be allowed and match the declared type.
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED[file.mimetype]?.includes(ext)) return cb(null, true);
    cb(new Error('ONLY_IMAGES'));
  },
});

// Extra check: the first bytes must be a real PNG or JPG signature.
const SIGNATURES = {
  'image/jpeg': Buffer.from([0xff, 0xd8, 0xff]),
  'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
};

function isRealImage(file) {
  const signature = SIGNATURES[file.mimetype];
  return fs.readFileSync(file.path).subarray(0, signature.length).equals(signature);
}

function uploadRejected(res, status, reason) {
  res.status(status).send(page('Upload result (SECURE)',
    `<p class="bad">Upload rejected: ${reason}</p><a href="/profile">Back to profile</a>`));
}

app.post('/upload', requireLogin, upload.single('picture'), (req, res) => {
  if (!req.file) return uploadRejected(res, 400, 'no file was chosen.');

  if (!isRealImage(req.file)) {
    fs.rmSync(req.file.path); // a fake file is deleted
    return uploadRejected(res, 415, 'the file content is not a real JPG or PNG image.');
  }

  db.prepare('UPDATE users SET picture = ? WHERE id = ?').run(req.file.filename, req.user.id);
  if (req.user.picture) fs.rmSync(path.join(UPLOAD_DIR, req.user.picture), { force: true });

  res.send(page('Upload result (SECURE)', `
    <p class="good">Profile picture uploaded</p>
    <img src="/picture" alt="Your profile picture">
    <p>Original name:</p><code>${esc(req.file.originalname)}</code>
    <p>Saved as:</p><code>private_uploads/${req.file.filename}</code>
    <a href="/profile">Back to profile</a>`));
});

// A student can only open their own picture, and only while logged in.
app.get('/picture', requireLogin, (req, res) => {
  if (!req.user.picture) return res.sendStatus(404);
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Cache-Control', 'no-store');
  res.sendFile(req.user.picture, { root: UPLOAD_DIR });
});

// ---------- Errors ----------

app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return uploadRejected(res, 413, 'the file is larger than 2 MB.');
  if (err.message === 'ONLY_IMAGES') return uploadRejected(res, 415, 'only JPG and PNG images are allowed.');
  console.error(err); // details stay in the terminal
  res.status(500).send(page('Error', '<p class="bad">Something went wrong</p><a href="/">Back to login</a>'));
});

app.listen(3000, '127.0.0.1', (err) => {
  if (err) throw err;
  console.log('SECURE version: http://localhost:3000');
});
