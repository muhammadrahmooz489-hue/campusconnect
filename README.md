# CampusConnect Student Portal

Applying web security measures with Node.js, Express.js, SQLite, Multer and express-session.

| File | What it is |
| --- | --- |
| `insecure.js` | Login that is open to SQL injection, on purpose |
| `secure.js` | Login with prepared queries, protected picture upload, profile update and course registration |
| `db.js` | SQLite database with test accounts |
| `page.js` | Shared page layout |
| `sample-files/` | Files for testing the upload |
| `screenshots/` | Test results |

## Run it

Needs Node.js 22.13 or newer.

```
npm install
npm run insecure
npm run secure
```

Run the last two in separate terminals.

- Insecure version: http://localhost:3001
- Secure version: http://localhost:3000

Test accounts: `ali` / `ali123` and `sana` / `sana123`

Both versions only accept connections from the same computer. Do not put them online.

## Tests

| Test | Result |
| --- | --- |
| Username `' OR '1'='1' --` on the insecure version | Logs in as "ali" |
| The same username on the secure version | Rejected |
| Normal login on the secure version | Works |
| Upload `valid.png` or `valid.jpg` | Accepted, saved under a random name |
| Upload `unsupported.html` | Rejected: only JPG and PNG |
| Upload `fake-image.png` (a web page renamed) | Rejected: not a real image |
| Upload `oversized.jpg` (3.8 MB) | Rejected: larger than 2 MB |

The test accounts use plain-text passwords to keep the demo simple. A real system should hash them, for example with bcrypt.
