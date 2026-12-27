import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { Request, Response } from 'express';
import multer from 'multer';
import { PDFDocument } from 'pdf-lib';
import QRCode from 'qrcode';
import { ensureSampleDocuments, SampleSeed } from './sampleGenerator.ts';
import type { PaperSize, PrintColorMode, PrintOrder, PrintSides, RateCard, Shop } from '../src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const SAMPLES_DIR = path.join(DATA_DIR, 'samples');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

interface DatabaseState {
  shops: Shop[];
  orders: PrintOrder[];
}

const DEFAULT_RATES: RateCard = {
  bwPerPage: 2,
  colorPerPage: 10,
  scanPerPage: 5,
  laminationPerDoc: 20,
};

function createSeedShops(now: number): Shop[] {
  return [
    {
      id: 'shop-1',
      slotLabel: '1/6',
      name: 'Sharma Xerox & Print',
      tagline: 'COLOR • B/W • SCAN • LAMINATION',
      address: 'Shop 12, Main Market Road, Sector 4',
      ownerInitial: 'R',
      ownerName: 'Ramesh Sharma',
      rates: { ...DEFAULT_RATES },
      createdAt: now - 86400000 * 6,
    },
    {
      id: 'shop-2',
      slotLabel: '2/6',
      name: 'Gupta Copy Point',
      tagline: 'INSTANT PRINT • SPIRAL BINDING • SCAN',
      address: 'Near Bus Stand, Main Market',
      ownerInitial: 'V',
      ownerName: 'Vikram Gupta',
      rates: { bwPerPage: 2, colorPerPage: 10, scanPerPage: 5, laminationPerDoc: 20 },
      createdAt: now - 86400000 * 5,
    },
    {
      id: 'shop-3',
      slotLabel: '3/6',
      name: 'Verma Digital Print',
      tagline: 'A4 • A3 • LEGAL • PHOTO PRINT',
      address: 'Ground Floor, Vidya Complex',
      ownerInitial: 'A',
      ownerName: 'Anil Verma',
      rates: { bwPerPage: 2, colorPerPage: 8, scanPerPage: 5, laminationPerDoc: 25 },
      createdAt: now - 86400000 * 4,
    },
    {
      id: 'shop-4',
      slotLabel: '4/6',
      name: 'Patel Document Hub',
      tagline: 'GOVT FORMS • XEROX • COLOR PRINT',
      address: 'Opposite College Gate, Market Lane',
      ownerInitial: 'M',
      ownerName: 'Mahesh Patel',
      rates: { bwPerPage: 1.5, colorPerPage: 10, scanPerPage: 5, laminationPerDoc: 20 },
      createdAt: now - 86400000 * 3,
    },
    {
      id: 'shop-5',
      slotLabel: '5/6',
      name: 'Singh Scan & Lamination',
      tagline: 'FAST PDF PRINT • SMART QR COUNTER',
      address: 'Stall 5, Central Arcade',
      ownerInitial: 'H',
      ownerName: 'Harpreet Singh',
      rates: { bwPerPage: 2, colorPerPage: 10, scanPerPage: 5, laminationPerDoc: 20 },
      createdAt: now - 86400000 * 2,
    },
    {
      id: 'shop-6',
      slotLabel: '6/6',
      name: 'Azad Instant Print',
      tagline: 'PRINT • COPY • SCAN • MORE',
      address: 'Corner Shop, Station Road Market',
      ownerInitial: 'F',
      ownerName: 'Farhan Azad',
      rates: { bwPerPage: 2, colorPerPage: 10, scanPerPage: 5, laminationPerDoc: 15 },
      createdAt: now - 86400000,
    },
  ];
}

function calculatePrice(
  rates: RateCard,
  pageCount: number,
  copies: number,
  printType: PrintColorMode,
  paperSize: PaperSize,
  sides: PrintSides,
  lamination: boolean
): number {
  const basePerPage = printType === 'color' ? rates.colorPerPage : rates.bwPerPage;
  const sizeMultiplier = paperSize === 'A3' ? 2 : paperSize === 'Legal' ? 1.25 : 1;
  const effectivePages = sides === 'double' ? Math.ceil(pageCount * 0.85) : pageCount;
  const printCost = effectivePages * copies * basePerPage * sizeMultiplier;
  const laminationCost = lamination ? rates.laminationPerDoc * copies : 0;
  return Math.round((printCost + laminationCost) * 100) / 100;
}

function safeUnlink(storedFileName: string | null): void {
  if (!storedFileName) return;
  const target = path.join(UPLOADS_DIR, path.basename(storedFileName));
  if (fs.existsSync(target)) {
    try {
      fs.unlinkSync(target);
    } catch {
      // ignore if already removed
    }
  }
}

function copySampleToUpload(sample: SampleSeed): string {
  const ext = path.extname(sample.fileName) || '.bin';
  const stored = `${crypto.randomUUID()}${ext}`;
  fs.copyFileSync(sample.diskPath, path.join(UPLOADS_DIR, stored));
  return stored;
}

let samples: SampleSeed[] = [];
let db: DatabaseState = { shops: [], orders: [] };

function saveDb(): void {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
}

function loadOrSeedDb(): void {
  const now = Date.now();
  if (fs.existsSync(DB_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8')) as DatabaseState;
      if (Array.isArray(parsed.shops) && parsed.shops.length > 0) {
        db = parsed;
        return;
      }
    } catch {
      // fall through to seed
    }
  }

  const shops = createSeedShops(now);
  const notesSample = samples.find((s) => s.fileName === 'Notes.pdf');
  const storedNotes = notesSample ? copySampleToUpload(notesSample) : null;

  const orders: PrintOrder[] = [
    {
      id: 'ord-seed-1',
      tokenCode: 'NP-104',
      shopId: 'shop-1',
      fileName: 'Notes.pdf',
      storedFileName: storedNotes,
      mimeType: 'application/pdf',
      fileSizeBytes: notesSample ? notesSample.fileSizeBytes : 1240000,
      pageCount: 2,
      copies: 2,
      printType: 'color',
      paperSize: 'A4',
      sides: 'single',
      pageRange: 'All',
      lamination: false,
      customerName: 'Aarav',
      note: 'Spiral bind if possible',
      estimatedPrice: 40,
      accessDurationSec: 1800,
      createdAt: now - 45000,
      expiresAt: now + 1755000,
      printedAt: null,
      deletedAt: null,
      status: 'queued',
      fileDeleted: false,
    },
    {
      id: 'ord-seed-2',
      tokenCode: 'NP-103',
      shopId: 'shop-1',
      fileName: 'Form.pdf',
      storedFileName: null,
      mimeType: 'application/pdf',
      fileSizeBytes: 812000,
      pageCount: 1,
      copies: 1,
      printType: 'bw',
      paperSize: 'A4',
      sides: 'single',
      pageRange: 'All',
      lamination: false,
      customerName: 'Priya',
      note: '',
      estimatedPrice: 2,
      accessDurationSec: 600,
      createdAt: now - 920000,
      expiresAt: now - 320000,
      printedAt: now - 840000,
      deletedAt: now - 320000,
      status: 'printed',
      fileDeleted: true,
    },
    {
      id: 'ord-seed-3',
      tokenCode: 'NP-102',
      shopId: 'shop-1',
      fileName: 'Photo.jpg',
      storedFileName: null,
      mimeType: 'image/jpeg',
      fileSizeBytes: 2450000,
      pageCount: 1,
      copies: 2,
      printType: 'color',
      paperSize: 'A4',
      sides: 'single',
      pageRange: 'All',
      lamination: true,
      customerName: 'Rohan',
      note: 'Glossy if available',
      estimatedPrice: 60,
      accessDurationSec: 600,
      createdAt: now - 1800000,
      expiresAt: now - 1200000,
      printedAt: now - 1650000,
      deletedAt: now - 1200000,
      status: 'printed',
      fileDeleted: true,
    },
  ];

  db = { shops, orders };
  saveDb();
}

// SSE client pool
const sseClients = new Set<Response>();

function broadcastEvent(type: string, payload: unknown): void {
  const frame = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

function sweepExpiredOrders(): void {
  const now = Date.now();
  let changed = false;

  for (const order of db.orders) {
    if (!order.fileDeleted && now >= order.expiresAt) {
      safeUnlink(order.storedFileName);
      order.storedFileName = null;
      order.fileDeleted = true;
      order.deletedAt = now;
      if (order.status === 'queued' || order.status === 'printing') {
        order.status = 'expired';
      }
      changed = true;
      broadcastEvent('order_updated', order);
    }
  }

  if (changed) {
    saveDb();
  }
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname) || '.bin';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
});

async function detectPageCount(filePath: string, mimeType: string, fallbackPages: number): Promise<number> {
  if (mimeType === 'application/pdf' || filePath.toLowerCase().endsWith('.pdf')) {
    try {
      const bytes = fs.readFileSync(filePath);
      const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
      return Math.max(1, pdf.getPageCount());
    } catch {
      return Math.max(1, fallbackPages);
    }
  }
  return Math.max(1, fallbackPages);
}

function getLanUrls(port: number): string[] {
  const interfaces = os.networkInterfaces();
  const urls: string[] = [];
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        urls.push(`http://${entry.address}:${port}`);
      }
    }
  }
  return urls;
}

async function start(): Promise<void> {
  samples = await ensureSampleDocuments(SAMPLES_DIR);
  loadOrSeedDb();
  sweepExpiredOrders();

  setInterval(sweepExpiredOrders, 1000);

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, time: Date.now(), shops: db.shops.length, orders: db.orders.length });
  });

  app.get('/api/network-info', (req: Request, res: Response) => {
    const port = Number(process.env.PORT || 3001);
    const originHeader = req.get('origin') || req.get('referer');
    res.json({
      lanUrls: getLanUrls(5173),
      apiLanUrls: getLanUrls(port),
      requestOrigin: originHeader || null,
    });
  });

  app.get('/api/samples', (_req: Request, res: Response) => {
    res.json(
      samples.map(({ diskPath: _d, ...rest }) => rest)
    );
  });

  app.get('/api/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, now: Date.now() })}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  app.get('/api/shops', (_req: Request, res: Response) => {
    const enriched = db.shops.map((shop) => {
      const shopOrders = db.orders.filter((o) => o.shopId === shop.id);
      const activeCount = shopOrders.filter((o) => !o.fileDeleted && o.status === 'queued').length;
      const printedCount = shopOrders.filter((o) => o.status === 'printed').length;
      return { ...shop, activeCount, printedCount };
    });
    res.json(enriched);
  });

  app.post('/api/shops', (req: Request, res: Response) => {
    const { name, tagline, address, ownerName, rates } = req.body ?? {};
    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Shop name is required.' });
      return;
    }

    const index = db.shops.length + 1;
    const cleanName = name.trim();
    const owner = typeof ownerName === 'string' && ownerName.trim() ? ownerName.trim() : 'Shopkeeper';

    const newShop: Shop = {
      id: `shop-${crypto.randomBytes(3).toString('hex')}`,
      slotLabel: `${index}/${Math.max(6, index)}`,
      name: cleanName,
      tagline: typeof tagline === 'string' && tagline.trim() ? tagline.trim().toUpperCase() : 'PRINT • COPY • SCAN • MORE',
      address: typeof address === 'string' && address.trim() ? address.trim() : 'Local Market Counter',
      ownerName: owner,
      ownerInitial: owner.charAt(0).toUpperCase(),
      rates: {
        bwPerPage: Number(rates?.bwPerPage) > 0 ? Number(rates.bwPerPage) : 2,
        colorPerPage: Number(rates?.colorPerPage) > 0 ? Number(rates.colorPerPage) : 10,
        scanPerPage: Number(rates?.scanPerPage) > 0 ? Number(rates.scanPerPage) : 5,
        laminationPerDoc: Number(rates?.laminationPerDoc) >= 0 ? Number(rates.laminationPerDoc) : 20,
      },
      createdAt: Date.now(),
    };

    db.shops.push(newShop);
    saveDb();
    broadcastEvent('shop_created', newShop);
    res.status(201).json(newShop);
  });

  app.patch('/api/shops/:id', (req: Request, res: Response) => {
    const shop = db.shops.find((s) => s.id === req.params.id);
    if (!shop) {
      res.status(404).json({ error: 'Shop not found' });
      return;
    }

    const { name, tagline, address, ownerName, rates } = req.body ?? {};
    if (typeof name === 'string' && name.trim()) shop.name = name.trim();
    if (typeof tagline === 'string' && tagline.trim()) shop.tagline = tagline.trim().toUpperCase();
    if (typeof address === 'string' && address.trim()) shop.address = address.trim();
    if (typeof ownerName === 'string' && ownerName.trim()) {
      shop.ownerName = ownerName.trim();
      shop.ownerInitial = shop.ownerName.charAt(0).toUpperCase();
    }
    if (rates && typeof rates === 'object') {
      if (Number(rates.bwPerPage) > 0) shop.rates.bwPerPage = Number(rates.bwPerPage);
      if (Number(rates.colorPerPage) > 0) shop.rates.colorPerPage = Number(rates.colorPerPage);
      if (Number(rates.scanPerPage) > 0) shop.rates.scanPerPage = Number(rates.scanPerPage);
      if (Number(rates.laminationPerDoc) >= 0) shop.rates.laminationPerDoc = Number(rates.laminationPerDoc);
    }

    saveDb();
    broadcastEvent('shop_updated', shop);
    res.json(shop);
  });

  app.get('/api/shops/:id/qr', async (req: Request, res: Response) => {
    const shop = db.shops.find((s) => s.id === req.params.id);
    if (!shop) {
      res.status(404).json({ error: 'Shop not found' });
      return;
    }

    const targetUrl = typeof req.query.url === 'string' && req.query.url.trim()
      ? req.query.url.trim()
      : `${req.protocol}://${req.get('host')}/scan/${shop.id}`;

    try {
      const svg = await QRCode.toString(targetUrl, {
        type: 'svg',
        margin: 1,
        width: 360,
        color: { dark: '#0B3B2E', light: '#FFFFFF' },
        errorCorrectionLevel: 'M',
      });
      const pngDataUrl = await QRCode.toDataURL(targetUrl, {
        margin: 2,
        width: 600,
        color: { dark: '#0B3B2E', light: '#FFFFFF' },
        errorCorrectionLevel: 'M',
      });
      res.json({ shopId: shop.id, targetUrl, svg, pngDataUrl });
    } catch (err) {
      res.status(500).json({ error: 'Failed to generate QR code', detail: String(err) });
    }
  });

  app.get('/api/orders', (req: Request, res: Response) => {
    sweepExpiredOrders();
    const shopId = typeof req.query.shopId === 'string' ? req.query.shopId : null;
    const filtered = shopId ? db.orders.filter((o) => o.shopId === shopId) : db.orders;
    const sorted = [...filtered].sort((a, b) => b.createdAt - a.createdAt);
    res.json(sorted);
  });

  app.get('/api/orders/:id', (req: Request, res: Response) => {
    sweepExpiredOrders();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    res.json(order);
  });

  app.post('/api/orders', upload.single('file'), async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const shopId = String(body.shopId || 'shop-1');
    const shop = db.shops.find((s) => s.id === shopId);
    if (!shop) {
      if (req.file) safeUnlink(req.file.filename);
      res.status(404).json({ error: 'Target shop not found' });
      return;
    }

    let fileName = '';
    let storedFileName = '';
    let mimeType = 'application/octet-stream';
    let fileSizeBytes = 0;
    let pageCount = Math.max(1, Number(body.pageCount || 1));

    if (req.file) {
      fileName = req.file.originalname;
      storedFileName = req.file.filename;
      mimeType = req.file.mimetype || 'application/octet-stream';
      fileSizeBytes = req.file.size;
      pageCount = await detectPageCount(req.file.path, mimeType, pageCount);
    } else if (body.sampleId) {
      const sample = samples.find((s) => s.id === String(body.sampleId));
      if (!sample) {
        res.status(400).json({ error: 'Invalid sample document ID' });
        return;
      }
      fileName = sample.fileName;
      storedFileName = copySampleToUpload(sample);
      mimeType = sample.mimeType;
      fileSizeBytes = sample.fileSizeBytes;
      pageCount = sample.pageCount;
    } else {
      res.status(400).json({ error: 'Either a file upload or sampleId is required.' });
      return;
    }

    const copies = Math.min(99, Math.max(1, Number(body.copies || 1)));
    const printType: PrintColorMode = body.printType === 'color' ? 'color' : 'bw';
    const paperSize: PaperSize = body.paperSize === 'A3' || body.paperSize === 'Legal' ? body.paperSize : 'A4';
    const sides: PrintSides = body.sides === 'double' ? 'double' : 'single';
    const lamination = body.lamination === 'true' || body.lamination === true;
    const accessDurationSec = Math.min(86400, Math.max(10, Number(body.accessDurationSec || 1800)));
    const pageRange = typeof body.pageRange === 'string' && body.pageRange.trim() ? body.pageRange.trim() : 'All';
    const customerName = typeof body.customerName === 'string' && body.customerName.trim()
      ? body.customerName.trim()
      : 'Walk-in Customer';
    const note = typeof body.note === 'string' ? body.note.trim() : '';

    const now = Date.now();
    const tokenNumber = 105 + db.orders.length;
    const order: PrintOrder = {
      id: `ord-${crypto.randomUUID().slice(0, 8)}`,
      tokenCode: `NP-${tokenNumber}`,
      shopId: shop.id,
      fileName,
      storedFileName,
      mimeType,
      fileSizeBytes,
      pageCount,
      copies,
      printType,
      paperSize,
      sides,
      pageRange,
      lamination,
      customerName,
      note,
      estimatedPrice: calculatePrice(shop.rates, pageCount, copies, printType, paperSize, sides, lamination),
      accessDurationSec,
      createdAt: now,
      expiresAt: now + accessDurationSec * 1000,
      printedAt: null,
      deletedAt: null,
      status: 'queued',
      fileDeleted: false,
    };

    db.orders.unshift(order);
    saveDb();
    broadcastEvent('order_created', order);
    res.status(201).json(order);
  });

  app.post('/api/orders/:id/print', (req: Request, res: Response) => {
    sweepExpiredOrders();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const now = Date.now();
    order.status = 'printed';
    order.printedAt = now;

    if (req.body?.shredImmediately) {
      safeUnlink(order.storedFileName);
      order.storedFileName = null;
      order.fileDeleted = true;
      order.deletedAt = now;
    }

    saveDb();
    broadcastEvent('order_updated', order);
    res.json(order);
  });

  app.delete('/api/orders/:id', (req: Request, res: Response) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const now = Date.now();
    safeUnlink(order.storedFileName);
    order.storedFileName = null;
    order.fileDeleted = true;
    order.deletedAt = now;
    if (order.status !== 'printed') {
      order.status = 'deleted';
    }

    saveDb();
    broadcastEvent('order_updated', order);
    res.json(order);
  });

  app.get('/api/orders/:id/file', (req: Request, res: Response) => {
    sweepExpiredOrders();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    if (order.fileDeleted || !order.storedFileName) {
      res.status(410).json({
        error: 'Document auto-deleted',
        message: 'This file has been permanently shredded per the customer privacy timer.',
      });
      return;
    }

    const filePath = path.join(UPLOADS_DIR, path.basename(order.storedFileName));
    if (!fs.existsSync(filePath)) {
      res.status(410).json({ error: 'Document no longer available on disk' });
      return;
    }

    res.setHeader('Content-Type', order.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(order.fileName)}"`);
    fs.createReadStream(filePath).pipe(res);
  });

  if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.use((req: Request, res: Response, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3001);
  app.listen(port, '0.0.0.0', () => {
    console.log(`ScanPrint API listening on http://localhost:${port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start ScanPrint server:', err);
  process.exit(1);
});
