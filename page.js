// Turns special characters into plain text, so user input cannot become HTML.
function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Puts the page content inside the shared layout.
function page(title, body) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} - CampusConnect</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header>CampusConnect Student Portal</header>
  <main><h1>${title}</h1>${body}</main>
</body>
</html>`;
}

const loginForm = `
  <form method="post" action="/login" autocomplete="off">
    <label for="username">Username</label>
    <input id="username" name="username">
    <label for="password">Password</label>
    <input id="password" name="password" type="password">
    <button>Log in</button>
  </form>`;

module.exports = { esc, page, loginForm };
