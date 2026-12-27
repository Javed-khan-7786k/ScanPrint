import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Monitor,
  Plus,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import type { PrintOrder, Shop } from '../types';
import { QrStandee } from './QrStandee';

interface MarketOverviewProps {
  shops: Shop[];
  orders: PrintOrder[];
  selectedShopId: string;
  onSelectShop: (shopId: string) => void;
  onOpenCustomer: (shopId: string) => void;
  onOpenDashboard: (shopId: string) => void;
  onShopCreated: (shop: Shop) => void;
}

export const MarketOverview: React.FC<MarketOverviewProps> = ({
  shops,
  orders,
  selectedShopId,
  onSelectShop,
  onOpenCustomer,
  onOpenDashboard,
  onShopCreated,
}) => {
  const featuredShop = shops.find((s) => s.id === selectedShopId) ?? shops[0];
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [address, setAddress] = useState('');
  const [tagline, setTagline] = useState('COLOR • B/W • SCAN • LAMINATION');
  const [bw, setBw] = useState('2');
  const [color, setColor] = useState('10');
  const [creating, setCreating] = useState(false);

  const activeOrderCount = orders.filter((o) => !o.fileDeleted && o.status === 'queued').length;
  const shreddedCount = orders.filter((o) => o.fileDeleted).length;

  const handleCreateShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || creating) return;
    setCreating(true);
    try {
      const res = await fetch('/api/shops', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          ownerName,
          address,
          tagline,
          rates: {
            bwPerPage: Number(bw) || 2,
            colorPerPage: Number(color) || 10,
            scanPerPage: 5,
            laminationPerDoc: 20,
          },
        }),
      });
      if (res.ok) {
        const created = (await res.json()) as Shop;
        onShopCreated(created);
        setShowAddModal(false);
        setName('');
        setOwnerName('');
        setAddress('');
        onOpenDashboard(created.id);
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="overview-container">
      {/* Editorial Asymmetric Hero */}
      <section className="hero-band">
        <div className="hero-sunburst" aria-hidden="true" />

        <div className="hero-copy">
          <div className="hero-eyebrow-pill">
            <Sparkles size={14} /> Free Print QR · Auto-Delete Privacy Engine
          </div>

          <h1 className="hero-headline">
            Scan QR.
            <br />
            Set print details.
            <br />
            <span className="hero-accent-underline">File auto-deletes.</span>
          </h1>

          <p className="hero-lead">
            No more digging through WhatsApp chats or shouting &ldquo;2 copies, Color, A4&rdquo; across the counter.
            Customers pick their document, copies, sides, and a self-destruct timer right from their phone — and everything lands on the shopkeeper&apos;s dashboard in real time.
          </p>

          <div className="hero-cta-row">
            <button
              type="button"
              className="btn-primary-lg"
              onClick={() => featuredShop && onOpenCustomer(featuredShop.id)}
            >
              <Smartphone size={18} /> Try Customer QR Flow <ArrowRight size={17} />
            </button>
            <button
              type="button"
              className="btn-secondary-lg"
              onClick={() => featuredShop && onOpenDashboard(featuredShop.id)}
            >
              <Monitor size={18} /> Open Shop Dashboard
            </button>
          </div>

          <div className="hero-metrics-strip">
            <div className="metric-box">
              <strong>{shops.length}</strong>
              <span>Market Shops Live</span>
            </div>
            <div className="metric-box">
              <strong>{activeOrderCount}</strong>
              <span>Active Print Jobs</span>
            </div>
            <div className="metric-box">
              <strong>{shreddedCount}</strong>
              <span>Files Auto-Shredded</span>
            </div>
          </div>
        </div>

        <div className="hero-visual">
          {featuredShop && (
            <QrStandee
              shop={featuredShop}
              scanUrl={`${window.location.origin}/scan/${featuredShop.id}`}
              interactiveTilt
              onScanClick={() => onOpenCustomer(featuredShop.id)}
            />
          )}
        </div>
      </section>

      {/* 3-Step Workflow Strip */}
      <section className="workflow-strip" aria-label="How ScanPrint works">
        <article className="workflow-step-card">
          <div className="wf-num">01</div>
          <div className="wf-icon">
            <QrCode size={22} />
          </div>
          <h3>Customer Scans Shop QR</h3>
          <p>
            Selects PDF or image, chooses copies, B&amp;W or Color, A4/A3/Legal, Single or Double side — zero WhatsApp required.
          </p>
        </article>

        <article className="workflow-step-card">
          <div className="wf-num">02</div>
          <div className="wf-icon">
            <Clock size={22} />
          </div>
          <h3>Sets Auto-Delete Timer</h3>
          <p>
            Picks 10 min, 30 min, or 1 hour (or 15s live demo). Once time expires, the file is permanently unlinked from disk.
          </p>
        </article>

        <article className="workflow-step-card">
          <div className="wf-num">03</div>
          <div className="wf-icon">
            <ShieldCheck size={22} />
          </div>
          <h3>Shopkeeper Prints in 1 Click</h3>
          <p>
            File + all print specs + live countdown appear together on ScanPrint Shop Dashboard. Preview, Print, and Shred.
          </p>
        </article>
      </section>

      {/* 6 Market Shops Live Directory */}
      <section className="shops-section">
        <div className="shops-section-head">
          <div>
            <span className="section-kicker">Today&apos;s Market Rollout</span>
            <h2>{shops.length} Smart Xerox &amp; Print Shops</h2>
          </div>

          <button type="button" className="btn-primary" onClick={() => setShowAddModal(true)}>
            <Plus size={17} /> Get Free QR for Your Shop
          </button>
        </div>

        <div className="shops-grid">
          {shops.map((shop) => {
            const shopActive = orders.filter(
              (o) => o.shopId === shop.id && !o.fileDeleted && o.status === 'queued'
            ).length;
            const isSelected = shop.id === featuredShop?.id;
            return (
              <article
                key={shop.id}
                className={`shop-storefront-card ${isSelected ? 'highlighted' : ''}`}
                onClick={() => onSelectShop(shop.id)}
              >
                {/* Awning header echoing the market storefront illustration */}
                <div className="shop-awning">
                  <div className="shop-awning-top">
                    <span className="shop-slot-pill">
                      <Store size={13} /> {shop.slotLabel}
                    </span>
                    {shopActive > 0 ? (
                      <span className="shop-live-pill">{shopActive} active</span>
                    ) : (
                      <span className="shop-ready-pill">QR Ready</span>
                    )}
                  </div>
                  <h3>{shop.name}</h3>
                  <p>{shop.tagline}</p>
                </div>

                <div className="shop-card-body">
                  <div className="shop-rate-card">
                    <span className="rate-card-header">RATE LIST</span>
                    <div className="rate-card-items">
                      <span>B/W ₹{shop.rates.bwPerPage}</span>
                      <span>Color ₹{shop.rates.colorPerPage}</span>
                      <span>Scan ₹{shop.rates.scanPerPage}</span>
                      <span>Lamin. ₹{shop.rates.laminationPerDoc}</span>
                    </div>
                  </div>

                  <p className="shop-address-line">{shop.address}</p>

                  <div className="shop-card-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="btn-outline-sm"
                      onClick={() => onOpenCustomer(shop.id)}
                    >
                      <Smartphone size={14} /> Customer Scan
                    </button>
                    <button
                      type="button"
                      className="btn-primary-sm"
                      onClick={() => onOpenDashboard(shop.id)}
                    >
                      <Monitor size={14} /> Dashboard
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {showAddModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Register your shop">
          <div className="add-shop-modal">
            <header className="preview-modal-head">
              <div>
                <strong>Create Free Print QR</strong>
                <span>Add your shop &amp; get a printable counter standee</span>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </header>

            <form className="add-shop-form" onSubmit={handleCreateShop}>
              <label className="form-field">
                <span>Shop Name *</span>
                <input
                  required
                  placeholder="e.g. Laxmi Xerox & Print"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>

              <div className="rates-form-grid">
                <label className="form-field">
                  <span>Owner Name</span>
                  <input
                    placeholder="e.g. Suresh"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                  />
                </label>
                <label className="form-field">
                  <span>Market Address</span>
                  <input
                    placeholder="e.g. Main Road, Shop 8"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </label>
              </div>

              <label className="form-field">
                <span>Services Banner</span>
                <input value={tagline} onChange={(e) => setTagline(e.target.value)} />
              </label>

              <div className="rates-form-grid">
                <label className="form-field">
                  <span>B&amp;W Rate (₹/page)</span>
                  <input type="number" step="0.5" value={bw} onChange={(e) => setBw(e.target.value)} />
                </label>
                <label className="form-field">
                  <span>Color Rate (₹/page)</span>
                  <input type="number" step="0.5" value={color} onChange={(e) => setColor(e.target.value)} />
                </label>
              </div>

              <button type="submit" className="btn-primary full-width" disabled={creating}>
                <QrCode size={16} /> {creating ? 'Creating QR…' : 'Generate Free Print QR'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
