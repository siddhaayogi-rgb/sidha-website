const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "site-data.json");

if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 14 ||
    !process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  console.error("Startup blocked: set ADMIN_PASSWORD (14+ characters) and SESSION_SECRET (32+ characters) in hosting environment variables.");
  process.exit(1);
}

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
    { id: "a1", title: "Small rituals, meaningful change", category: "Mindful living", excerpt: "Explore how thoughtful everyday habits can help create a more balanced routine.", active: true }
  ],
  messages: []
};

function readData() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch { return structuredClone(starter); }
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
    articles: d.articles.filter(x => x.active)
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
app.get("/api/admin/data", requireAdmin, (req, res) => res.json(readData()));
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
    messages: body.messages.slice(-500)
  });
  res.json({ ok: true });
});

app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"] }));
app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => console.log("The Siddha is running on port " + PORT));