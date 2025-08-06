import express from 'express';
import cors from 'cors';
import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';
import { v4 as uuid } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';

// Resolve __dirname in ES module scope
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize LowDB
const adapter = new JSONFile(path.join(__dirname, 'db.json'));
const db = new Low(adapter);
await db.read();
// Initialize default structure
db.data ||= { products: [] };
await db.write();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Middleware to capture client IP
app.use((req, res, next) => {
  req.clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
  next();
});

// Placeholder API endpoints ------------------------------------------------

// GET catalogue (visible & not expired)
app.get('/api/catalogue', (req, res) => {
  const now = Date.now();
  const catalogue = db.data.products.filter(p => p.isAvailable && (!p.catalogueExpiresAt || p.catalogueExpiresAt > now));
  res.json(catalogue);
});

// GET all products for current user (admin sees all) - to be expanded later
app.get('/api/products', (req, res) => {
  const { isAdmin } = req.query; // simple flag for now
  let products = db.data.products;
  if (!isAdmin) {
    products = products.filter(p => p.ownerIp === req.clientIp);
  }
  res.json(products);
});

// POST new product (owner is client IP)
app.post('/api/products', (req, res) => {
  const { name, quantity, flavors = [], isAvailable = true, expiryOption = 'forever' } = req.body;
  const expiryMap = { hour: 3600, day: 86400, week: 604800, forever: null };
  const seconds = expiryMap[expiryOption] ?? null;
  const product = {
    id: uuid(),
    name,
    quantity,
    flavors,
    isAvailable,
    catalogueExpiresAt: seconds ? Date.now() + seconds * 1000 : null,
    createdAt: Date.now(),
    ownerIp: req.clientIp
  };
  db.data.products.push(product);
  db.write();
  res.status(201).json(product);
});

// TODO: PUT /api/products/:id (update)
// TODO: DELETE /api/products/:id (delete with ownership check)
// TODO: Admin endpoints

// --------------------------------------------------------------------------

app.listen(PORT, () => {
  console.log(`ShopShelf server running at http://localhost:${PORT}`);
  console.log(`Accessible on your local network at http://<your-local-ip>:${PORT}`);
});