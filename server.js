const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 4200;

// Disable COOP header for OAuth popup support
app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'unsafe-none');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  next();
});

// Serve static files from the dist directory
const distPath = path.join(__dirname, 'dist/expensense');
app.use(express.static(distPath));

// SPA route handling - serve index.html for all routes
app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
  console.log('COOP header disabled for OAuth popup support');
});

