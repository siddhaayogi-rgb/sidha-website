const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "site-data.json");
const UPLOAD_DIR = process.env.MEDIA_DIR || path.join(__dirname, "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 14 ||
    !process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  console.error("Startup blocked: set ADMIN_PASSWORD (14+ characters) and SESSION_SECRET (32+ characters) in hosting environment variables.");
  process.exit(1);
}

const defaultJournalPhotos = [
  { id: "journal-hero", url: "/Hero.jpeg", type: "image", title: "The Siddha Journal", caption: "", active: true },
  { id: "journal-shared-photo", url: "/WhatsApp%20Image%202026-12-17%20at%2011.07.27.jpeg", type: "image", title: "A Moment from The Siddha", caption: "", active: true },
  { id: "journal-img-0358", url: "/IMG_0358.JPG", type: "image", title: "The Siddha Journal", caption: "", active: true },
  { id: "journal-img-0566", url: "/IMG_0566.JPG", type: "image", title: "A Moment from The Siddha", caption: "", active: true },
  { id: "journal-img-0563", url: "/IMG_0563.JPG", type: "image", title: "The Siddha Journal", caption: "", active: true }
];

const starter = {
  settings: {
    brand: "The Siddha",
    tagline: "A more balanced way to live.",
    announcement: "A mindful approach to everyday wellbeing",
    email: "hello@thesiddha.com",
    regionNote: "Thoughtfully created for a global community"
  },
  products: [
    { id: "p1", name: "Daily Balance", category: "Wellness", description: "A simple ritual to bring intention and balance into your day.", price: "Coming soon", active: true },
    { id: "p2", name: "Mindful Living", category: "Lifestyle", description: "Everyday essentials for a calmer, more considered routine.", price: "Coming soon", active: true },
    { id: "p3", name: "The Siddha Journal", category: "Guides", description: "Ideas and practical inspiration for living well.", price: "Free", active: true }
  ],
  articles: [
    { id: "a1", title: "Real Experiences & Transformation Journeys", category: "Real Experiences", excerpt: "Here we will share real experiences from Shailendra Siddha’s own sadhana journey. We will also bring you the genuine experiences of clients who have visited us and worked with us. With each client’s clear permission, we will share the changes they personally experienced after their one-to-one sessions, along with their honest feedback. This space will also feature student feedback, learning journeys and reflections from their practice. Every story will be based on real experiences, shared respectfully and without exaggeration. Over time, we will add more details about each journey and the experiences people choose to share. These are personal stories of practice, learning and transformation.", active: true }
  ],
  messages: [],
  galleries: { journal: defaultJournalPhotos, films: [], repositoryDefaultsVersion: 2 }
};

function readData() {
  try {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    if (!data.galleries) data.galleries = { journal: [], films: [], repositoryDefaultsVersion: 0 };
    if (!Array.isArray(data.galleries.journal)) data.galleries.journal = [];
    if (!Array.isArray(data.galleries.films)) data.galleries.films = [];
    if ((data.galleries.repositoryDefaultsVersion || 0) < 2) {
      const existing = new Set(data.galleries.journal.map(item => item.id));
      data.galleries.journal.push(...structuredClone(defaultJournalPhotos).filter(item => !existing.has(item.id)));
      data.galleries.repositoryDefaultsVersion = 2;
      writeData(data);
    }
    return data;
  } catch { return structuredClone(starter); }
}
function writeData(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const temp = DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(temp, DATA_FILE);
}
if (!fs.existsSync(DATA_FILE)) writeData(starter);

app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "20kb" }));
app.use(session({
  name: "siddha.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 8 * 60 * 60 * 1000 }
}));

const loginLimiter = rateLimit({ windowMs: 15 *  60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
const requireAdmin = (req, res, next) => req.session && req.session.isAdmin ? next() : res.status(401).json({ error: "Please sign in again." });

app.get("/api/site", (req, res) => {
  const d = readData();
  res.json({
    settings: d.settings,
    products: d.products.filter(x => x.active),
    articles: d.articles.filter(x => x.active),
    galleries: d.galleries || { journal: [], films: [] }
  });
});
app.post("/api/contact", (req, res) => {
  const { name, email, message, country } = req.body || {};
  if (!name || !email || !message || String(message).length > 3000) return res.status(400).json({ error: "Please complete all fields." });
  const d = readData();
  d.messages.push({ id: Date.now().toString(36), name: String(name).slice(0,100), email: String(email).slice(0,160), country: String(country || "").slice(0,80), message: String(message).slice(0,3000), createdAt: new Date().toISOString(), status: "New" });
  writeData(d);
  res.json({ ok: true, message: "Thank you. Your message has been received." });
});

app.post("/api/admin/login", loginLimiter, (req, res) => {
  const password = String((req.body || {}).password || "");
  if (password.length > 256 || password !== process.env.ADMIN_PASSWORD) return res.status(401).json({ error: "Incorrect password." });
  req.session.isAdmin = true;
  res.json({ ok: true });
});
app.post("/api/admin/logout", (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get("/api/admin/me", (req, res) => res.json({ authenticated: !!(req.session && req.session.isAdmin) }));
app.get("/api/admin/data", requireAdmin, (req, res) => { const d = readData(); res.json({ ...d, galleries: d.galleries || { journal: [], films: [] } }); });
const allowedMedia = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "video/mp4", "video/webm", "video/quicktime"]);
const mediaUpload = multer({ storage: multer.diskStorage({ destination: (_req, _file, cb) => cb(null, UPLOAD_DIR), filename: (_req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()) }), limits: { fileSize: 200 * 1024 * 1024 }, fileFilter: (_req, file, cb) => cb(null, allowedMedia.has(file.mimetype)) });
app.post("/api/admin/upload", requireAdmin, (req, res) => { mediaUpload.single("media")(req, res, err => { if (err) return res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "File is larger than 200 MB." : "Choose a supported image or video." }); if (!req.file) return res.status(400).json({ error: "Choose a supported image or video." }); res.json({ url: "/uploads/" + req.file.filename, type: req.file.mimetype.startsWith("video/") ? "video" : "image" }); }); });
app.put("/api/admin/data", requireAdmin, (req, res) => {
  const body = req.body || {};
  if (!body.settings || !Array.isArray(body.products) || !Array.isArray(body.articles) || !Array.isArray(body.messages)) {
    return res.status(400).json({ error: "Invalid data format." });
  }
  if (JSON.stringify(body).length > 500000) return res.status(413).json({ error: "Content is too large." });
  writeData({
    settings: {
      brand: String(body.settings.brand || "The Siddha").slice(0,80),
      tagline: String(body.settings.tagline || "").slice(0,180),
      announcement: String(body.settings.announcement || "").slice(0,180),
      email: String(body.settings.email || "").slice(0,160),
      regionNote: String(body.settings.regionNote || "").slice(0,180)
    },
    products: body.products.slice(0,100),
    articles: body.articles.slice(0,100),
    messages: body.messages.slice(-500),
    galleries: { journal: Array.isArray(body.galleries?.journal) ? body.galleries.journal.slice(0,500) : [], films: Array.isArray(body.galleries?.films) ? body.galleries.films.slice(0,500) : [], repositoryDefaultsVersion: 2 }
  });
  res.json({ ok: true });
});

app.use("/uploads", express.static(UPLOAD_DIR, { fallthrough: false, maxAge: "7d" }));
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"] }));
app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => console.log("The Siddha is running on port " + PORT));