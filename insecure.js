// INSECURE VERSION. Vulnerable on purpose, for local testing only.
const path = require('node:path');
const express = require('express');
const db = require('./db');
const { esc, page, loginForm } = require('./page');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));

app.get('/', (req, res) => {
  res.send(page('Student login (INSECURE)', loginForm));
});

app.post('/login', (req, res) => {
  const username = String(req.body?.username || '');
  const password = String(req.body?.password || '');

  // VULNERABLE: user input is joined directly into the SQL text.
  const sql = `SELECT * FROM users WHERE username = '${username}' AND password = '${password}'`;

  let user;
  try {
    user = db.prepare(sql).get();
  } catch (err) {
    return res.status(500).send(page('Login result (INSECURE)',
      `<p class="bad">Database error: ${esc(err.message)}</p><p>Query used:</p><code>${esc(sql)}</code><a href="/">Try again</a>`));
  }

  if (!user) {
    return res.status(401).send(page('Login result (INSECURE)',
      `<p class="bad">Invalid username or password</p><p>Query used:</p><code>${esc(sql)}</code><a href="/">Try again</a>`));
  }

  res.send(page('Login result (INSECURE)',
    `<p class="good">Logged in as "${esc(user.username)}"</p><p>Query used:</p><code>${esc(sql)}</code><a href="/">Back to login</a>`));
});

// 127.0.0.1 means only this computer can open the app.
app.listen(3001, '127.0.0.1', (err) => {
  if (err) throw err;
  console.log('INSECURE version: http://localhost:3001');
});
