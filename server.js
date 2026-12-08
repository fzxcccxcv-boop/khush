const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Persistent storage folder (mount a Railway Volume to /app/data)
const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOAD_DIR));

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOAD_DIR),
  filename: (_, file, cb) => {
    const safeName = `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
    cb(null, safeName);
  }
});
const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } });

// Fetch saved config for all visitors
app.get('/api/config', (req, res) => {
  if (!fs.existsSync(CONFIG_FILE)) {
    return res.json({});
  }
  res.sendFile(CONFIG_FILE);
});

// Save config (protected by an optional OWNER_PIN env variable)
app.post('/api/config', (req, res) => {
  const pin = process.env.OWNER_PIN;
  if (pin && req.headers['x-owner-pin'] !== pin) {
    return res.status(401).json({ error: 'Invalid Owner PIN' });
  }
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(req.body, null, 2));
  res.json({ ok: true });
});

// Upload photo, audio, or wallpaper file
app.post('/api/upload', upload.single('file'), (req, res) => {
  const pin = process.env.OWNER_PIN;
  if (pin && req.headers['x-owner-pin'] !== pin) {
    return res.status(401).json({ error: 'Invalid Owner PIN' });
  }
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  res.json({ url: `/uploads/${req.file.filename}` });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
