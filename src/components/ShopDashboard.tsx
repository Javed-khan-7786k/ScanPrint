import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Image as ImageIcon,
  Inbox,
  Layers,
  Palette,
  Printer,
  QrCode,
  Settings,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { PrintOrder, Shop } from '../types';
import { formatBytes, formatCountdown, formatRelativeTime } from '../utils/format';
import { NijiLogo } from './NijiLogo';
import { QrStandee } from './QrStandee';

interface ShopDashboardProps {
  shops: Shop[];
  selectedShopId: string;
  onSelectShop: (shopId: string) => void;
  orders: PrintOrder[];
  nowMs: number;
  sseConnected: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  lanBaseUrl: string | null;
  onShopUpdated: (shop: Shop) => void;
  onOrderUpdated: (order: PrintOrder) => void;
  onOpenCustomerScan: () => void;
}

type RailTab = 'inbox' | 'printed' | 'privacy' | 'qr';

export const ShopDashboard: React.FC<ShopDashboardProps> = ({
  shops,
  selectedShopId,
  onSelectShop,
  orders,
  nowMs,
  sseConnected,
  soundEnabled,
  onToggleSound,
  lanBaseUrl,
  onShopUpdated,
  onOrderUpdated,
  onOpenCustomerScan,
}) => {
  const shop = useMemo(
    () => shops.find((s) => s.id === selectedShopId) ?? shops[0],
    [shops, selectedShopId]
  );

  const [activeTab, setActiveTab] = useState<RailTab>('inbox');
  const [previewOrder, setPreviewOrder] = useState<PrintOrder | null>(null);
  const [shredOnPrint, setShredOnPrint] = useState(true);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [useLanUrl, setUseLanUrl] = useState(false);
  const [savingShop, setSavingShop] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Editable shop state
  const [editName, setEditName] = useState(shop?.name ?? '');
  const [editTagline, setEditTagline] = useState(shop?.tagline ?? '');
  const [editAddress, setEditAddress] = useState(shop?.address ?? '');
  const [editBw, setEditBw] = useState(String(shop?.rates.bwPerPage ?? 2));
  const [editColor, setEditColor] = useState(String(shop?.rates.colorPerPage ?? 10));
  const [editScan, setEditScan] = useState(String(shop?.rates.scanPerPage ?? 5));
  const [editLamin, setEditLamin] = useState(String(shop?.rates.laminationPerDoc ?? 20));

  React.useEffect(() => {
    if (!shop) return;
    setEditName(shop.name);
    setEditTagline(shop.tagline);
    setEditAddress(shop.address);
    setEditBw(String(shop.rates.bwPerPage));
    setEditColor(String(shop.rates.colorPerPage));
    setEditScan(String(shop.rates.scanPerPage));
    setEditLamin(String(shop.rates.laminationPerDoc));
  }, [shop]);

  const shopOrders = useMemo(
    () => orders.filter((o) => o.shopId === shop?.id),
    [orders, shop?.id]
  );

  const newOrders = useMemo(
    () => shopOrders.filter((o) => o.status === 'queued' && !o.fileDeleted),
    [shopOrders]
  );

  const recentArchive = useMemo(
    () => shopOrders.filter((o) => o.status !== 'queued' || o.fileDeleted),
    [shopOrders]
  );

  const scanOrigin = useLanUrl && lanBaseUrl ? lanBaseUrl : window.location.origin;
  const scanUrl = shop ? `${scanOrigin}/scan/${shop.id}` : window.location.origin;

  const handlePrintOrder = async (order: PrintOrder) => {
    if (!order.fileDeleted) {
      const fileUrl = `/api/orders/${order.id}/file`;
      const win = window.open(fileUrl, '_blank', 'noopener,noreferrer');
      if (win) {
        setTimeout(() => {
          try {
            win.print();
          } catch {
            // browser may restrict cross-type print; user can print directly from opened tab
          }
        }, 450);
      }
    }

    const res = await fetch(`/api/orders/${order.id}/print`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shredImmediately: shredOnPrint }),
    });
    if (res.ok) {
      const updated = (await res.json()) as PrintOrder;
      onOrderUpdated(updated);
      if (previewOrder?.id === order.id) setPreviewOrder(null);
    }
  };

  const handleDeleteOrder = async (order: PrintOrder) => {
    const res = await fetch(`/api/orders/${order.id}`, { method: 'DELETE' });
    if (res.ok) {
      const updated = (await res.json()) as PrintOrder;
      onOrderUpdated(updated);
      if (previewOrder?.id === order.id) setPreviewOrder(null);
    }
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop) return;
    setSavingShop(true);
    setSaveMessage(null);
    try {
      const res = await fetch(`/api/shops/${shop.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName,
          tagline: editTagline,
          address: editAddress,
          rates: {
            bwPerPage: Number(editBw),
            colorPerPage: Number(editColor),
            scanPerPage: Number(editScan),
            laminationPerDoc: Number(editLamin),
          },
        }),
      });
      if (res.ok) {
        const updated = (await res.json()) as Shop;
        onShopUpdated(updated);
        setSaveMessage('Shop details & rate list saved!');
      }
    } finally {
      setSavingShop(false);
    }
  };

  const handleDownloadQr = async () => {
    if (!shop) return;
    const params = new URLSearchParams({ url: scanUrl });
    const res = await fetch(`/api/shops/${shop.id}/qr?${params.toString()}`);
    const data = await res.json();
    if (data?.pngDataUrl) {
      const link = document.createElement('a');
      link.href = data.pngDataUrl;
      link.download = `ScanPrint-${shop.name.replace(/\s+/g, '-')}-QR.png`;
      link.click();
    }
  };

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(scanUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  if (!shop) return null;

  return (
    <div className="dashboard-shell">
      {/* Top Bar matching ScanPrint · Shop Dashboard */}
      <header className="dash-topbar">
        <div className="dash-topbar-left">
          <NijiLogo size={32} withWordmark={false} />
          <div className="dash-title-group">
            <span className="dash-brand-title">ScanPrint · Shop Dashboard</span>
            <span className={`sse-pill ${sseConnected ? 'online' : ''}`}>
              <span className="dot-live" /> {sseConnected ? 'Live Sync' : 'Reconnecting'}
            </span>
          </div>
        </div>

        <div className="dash-topbar-right">
          <select
            className="dash-shop-select"
            value={shop.id}
            onChange={(e) => onSelectShop(e.target.value)}
            aria-label="Switch active shop"
          >
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                [{s.slotLabel}] {s.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="icon-pill-btn"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute new order bell' : 'Enable new order bell'}
            aria-label="Toggle notification sound"
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>

          <div className="bell-badge-wrap" title={`${newOrders.length} active orders`}>
            <Bell size={18} />
            {newOrders.length > 0 && <span className="bell-count">{newOrders.length}</span>}
          </div>

          <div className="owner-avatar" title={shop.ownerName}>
            {shop.ownerInitial}
          </div>
        </div>
      </header>

      <div className="dash-body">
        {/* Left Emerald Rail */}
        <nav className="dash-rail" aria-label="Dashboard sections">
          <button
            type="button"
            className={`rail-btn ${activeTab === 'inbox' ? 'active' : ''}`}
            onClick={() => setActiveTab('inbox')}
          >
            <Inbox size={20} />
            <span>Orders</span>
            {newOrders.length > 0 && <span className="rail-dot">{newOrders.length}</span>}
          </button>
          <button
            type="button"
            className={`rail-btn ${activeTab === 'printed' ? 'active' : ''}`}
            onClick={() => setActiveTab('printed')}
          >
            <Printer size={20} />
            <span>Printed</span>
          </button>
          <button
            type="button"
            className={`rail-btn ${activeTab === 'privacy' ? 'active' : ''}`}
            onClick={() => setActiveTab('privacy')}
          >
            <History size={20} />
            <span>Privacy Log</span>
          </button>
          <button
            type="button"
            className={`rail-btn ${activeTab === 'qr' ? 'active' : ''}`}
            onClick={() => setActiveTab('qr')}
          >
            <Settings size={20} />
            <span>QR &amp; Rates</span>
          </button>
        </nav>

        {/* Main Workspace */}
        <main className="dash-main">
          {activeTab === 'inbox' && (
            <div className="dash-panel fade-slide-in">
              <div className="dash-section-head">
                <div>
                  <h2>New orders</h2>
                  <p>
                    Customer print details &amp; files arrive together here — no WhatsApp search needed.
                  </p>
                </div>

                <div className="dash-head-actions">
                  <label className="shred-toggle">
                    <input
                      type="checkbox"
                      checked={shredOnPrint}
                      onChange={(e) => setShredOnPrint(e.target.checked)}
                    />
                    <span>Auto-shred after print</span>
                  </label>
                  {newOrders.length > 0 ? (
                    <span className="new-count-pill">{newOrders.length} new</span>
                  ) : (
                    <span className="clear-queue-pill">Queue clear</span>
                  )}
                </div>
              </div>

              {newOrders.length === 0 ? (
                <div className="empty-queue-box">
                  <QrCode size={36} color="var(--emerald-700)" />
                  <h3>Waiting for next customer QR scan…</h3>
                  <p>
                    When a customer scans {shop.name}&apos;s QR code and submits a file, it pops up here instantly with copies, color, paper size, and self-destruct timer.
                  </p>
                  <button type="button" className="btn-primary" onClick={onOpenCustomerScan}>
                    Simulate Customer Upload
                  </button>
                </div>
              ) : (
                <div className="order-cards-stack">
                  {newOrders.map((order) => {
                    const remaining = Math.max(0, order.expiresAt - nowMs);
                    const isUrgent = remaining < 60000;
                    const isImg = order.mimeType.startsWith('image/');
                    return (
                      <article key={order.id} className="order-card">
                        <div className="order-card-top">
                          <div className="order-file-head">
                            <div className={`doc-badge doc-badge-${isImg ? 'jpg' : 'pdf'}`}>
                              {isImg ? <ImageIcon size={16} /> : <FileText size={16} />}
                              <span>{isImg ? 'IMG' : 'PDF'}</span>
                            </div>
                            <div>
                              <div className="order-filename-row">
                                <h3>{order.fileName}</h3>
                                <span className="token-chip">{order.tokenCode}</span>
                              </div>
                              <p className="order-meta-line">
                                {order.pageCount} {order.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                                {formatBytes(order.fileSizeBytes)} ·{' '}
                                {formatRelativeTime(order.createdAt, nowMs)} ·{' '}
                                <strong>{order.customerName}</strong>
                              </p>
                            </div>
                          </div>

                          <div className="order-top-right">
                            <span className="price-chip">₹{order.estimatedPrice}</span>
                            <span className="badge-new">NEW</span>
                          </div>
                        </div>

                        <div className="order-specs-row">
                          <span className="spec-pill">
                            <Copy size={14} /> {order.copies} {order.copies === 1 ? 'copy' : 'copies'}
                          </span>
                          <span className="spec-pill">
                            <Palette size={14} /> {order.printType === 'color' ? 'Color' : 'B&W'}
                          </span>
                          <span className="spec-pill">
                            <FileText size={14} /> {order.paperSize}
                          </span>
                          <span className="spec-pill">
                            <Layers size={14} /> {order.sides === 'single' ? 'Single' : 'Double'}
                          </span>
                          {order.pageRange !== 'All' && (
                            <span className="spec-pill">Pages: {order.pageRange}</span>
                          )}
                          {order.lamination && <span className="spec-pill accent">+ Lamination</span>}
                        </div>

                        {order.note && (
                          <div className="order-note-strip">
                            <strong>Customer Note:</strong> {order.note}
                          </div>
                        )}

                        <div className="order-card-footer">
                          <div className={`auto-delete-timer ${isUrgent ? 'urgent' : ''}`}>
                            <Clock size={15} />
                            <span>
                              Auto delete in <strong className="mono">{formatCountdown(remaining)}</strong>
                            </span>
                          </div>

                          <div className="order-action-btns">
                            <button
                              type="button"
                              className="btn-outline-sm"
                              onClick={() => setPreviewOrder(order)}
                            >
                              <Eye size={15} /> Preview
                            </button>
                            <button
                              type="button"
                              className="btn-outline-danger-sm"
                              onClick={() => void handleDeleteOrder(order)}
                              title="Shred file immediately"
                            >
                              <Trash2 size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn-print-cta"
                              onClick={() => void handlePrintOrder(order)}
                            >
                              <Printer size={16} /> Print
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Compact recently printed/deleted list matching frame_01110.jpg */}
              {recentArchive.length > 0 && (
                <div className="compact-archive-box">
                  <div className="compact-archive-head">Recent Activity</div>
                  {recentArchive.slice(0, 5).map((item) => (
                    <div key={item.id} className="compact-archive-row">
                      <div className="compact-file-name">
                        <FileText size={14} color="var(--ink-muted)" />
                        <span>{item.fileName}</span>
                        <span className="compact-sub">
                          {item.copies}x {item.printType === 'color' ? 'Color' : 'B&W'} · ₹{item.estimatedPrice}
                        </span>
                      </div>
                      <span className={`compact-status ${item.status === 'printed' ? 'ok' : 'shred'}`}>
                        {item.status === 'printed' ? '✓ Printed' : '✓ Auto-Deleted'}
                        {item.fileDeleted ? ' · Shredded' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'printed' && (
            <div className="dash-panel fade-slide-in">
              <div className="dash-section-head">
                <div>
                  <h2>Printed Jobs</h2>
                  <p>Completed customer prints for {shop.name}</p>
                </div>
              </div>
              <div className="audit-list">
                {shopOrders.filter((o) => o.status === 'printed').length === 0 ? (
                  <p className="muted-empty">No printed jobs yet.</p>
                ) : (
                  shopOrders
                    .filter((o) => o.status === 'printed')
                    .map((item) => (
                      <div key={item.id} className="audit-row">
                        <div>
                          <strong>{item.fileName}</strong>{' '}
                          <span className="token-chip">{item.tokenCode}</span>
                          <div className="order-meta-line">
                            {item.customerName} · {item.copies}x {item.printType.toUpperCase()} {item.paperSize} · ₹{item.estimatedPrice}
                          </div>
                        </div>
                        <span className="compact-status ok">
                          ✓ Printed {item.fileDeleted ? '· File Shredded' : '· File Still Active'}
                        </span>
                      </div>
                    ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="dash-panel fade-slide-in">
              <div className="dash-section-head">
                <div>
                  <h2>Privacy &amp; Auto-Delete Audit Log</h2>
                  <p>
                    Proof that customer files are permanently unlinked from disk once the timer ends or printing finishes.
                  </p>
                </div>
                <span className="new-count-pill" style={{ background: 'var(--emerald-100)', color: 'var(--emerald-900)' }}>
                  <ShieldCheck size={14} /> Zero Retention
                </span>
              </div>

              <div className="audit-list">
                {shopOrders.map((item) => (
                  <div key={item.id} className="audit-row">
                    <div>
                      <strong>{item.fileName}</strong>{' '}
                      <span className="token-chip">{item.tokenCode}</span>
                      <div className="order-meta-line">
                        Timer: {Math.round(item.accessDurationSec / 60) || `${item.accessDurationSec}s`} · Uploaded{' '}
                        {formatRelativeTime(item.createdAt, nowMs)}
                      </div>
                    </div>
                    {item.fileDeleted ? (
                      <span className="shred-badge">
                        <ShieldCheck size={14} /> Permanently Shredded
                      </span>
                    ) : (
                      <span className="active-timer-badge mono">
                        Deletes in {formatCountdown(item.expiresAt - nowMs)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'qr' && (
            <div className="dash-panel fade-slide-in qr-studio-grid">
              <form className="shop-settings-form" onSubmit={handleSaveShop}>
                <h2>Shop Profile &amp; Rate List</h2>
                <p>Updates immediately on your printed QR standee &amp; customer checkout.</p>

                <label className="form-field">
                  <span>Shop Name</span>
                  <input value={editName} onChange={(e) => setEditName(e.target.value)} required />
                </label>

                <label className="form-field">
                  <span>Services Tagline</span>
                  <input value={editTagline} onChange={(e) => setEditTagline(e.target.value)} />
                </label>

                <label className="form-field">
                  <span>Market Address</span>
                  <input value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
                </label>

                <div className="rates-form-grid">
                  <label className="form-field">
                    <span>B&amp;W (₹/pg)</span>
                    <input type="number" step="0.5" min="0.5" value={editBw} onChange={(e) => setEditBw(e.target.value)} />
                  </label>
                  <label className="form-field">
                    <span>Color (₹/pg)</span>
                    <input type="number" step="0.5" min="1" value={editColor} onChange={(e) => setEditColor(e.target.value)} />
                  </label>
                  <label className="form-field">
                    <span>Scan (₹/pg)</span>
                    <input type="number" step="0.5" min="1" value={editScan} onChange={(e) => setEditScan(e.target.value)} />
                  </label>
                  <label className="form-field">
                    <span>Lamination (₹)</span>
                    <input type="number" step="1" min="0" value={editLamin} onChange={(e) => setEditLamin(e.target.value)} />
                  </label>
                </div>

                {saveMessage && (
                  <div className="save-toast">
                    <Check size={15} /> {saveMessage}
                  </div>
                )}

                <button type="submit" className="btn-primary" disabled={savingShop}>
                  {savingShop ? 'Saving…' : 'Save Rate Card'}
                </button>
              </form>

              <div className="qr-poster-studio">
                <div className="qr-poster-controls">
                  <h3>Free Counter Print QR</h3>
                  {lanBaseUrl && (
                    <label className="shred-toggle">
                      <input
                        type="checkbox"
                        checked={useLanUrl}
                        onChange={(e) => setUseLanUrl(e.target.checked)}
                      />
                      <span>Use LAN Wi-Fi IP ({lanBaseUrl}) for phone scanning</span>
                    </label>
                  )}
                  <div className="qr-url-bar">
                    <code className="mono">{scanUrl}</code>
                    <button type="button" className="btn-outline-sm" onClick={() => void handleCopyLink()}>
                      {copiedUrl ? <Check size={14} /> : <Copy size={14} />}
                      {copiedUrl ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div className="qr-export-actions">
                    <button type="button" className="btn-outline-sm" onClick={() => void handleDownloadQr()}>
                      <Download size={15} /> Download QR PNG
                    </button>
                    <button type="button" className="btn-primary" onClick={() => window.print()}>
                      <Printer size={15} /> Print Standee
                    </button>
                  </div>
                </div>

                <div className="printable-standee-area">
                  <QrStandee shop={shop} scanUrl={scanUrl} onScanClick={onOpenCustomerScan} />
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Document Preview Modal */}
      {previewOrder && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Document Preview">
          <div className="preview-modal">
            <header className="preview-modal-head">
              <div>
                <strong>{previewOrder.fileName}</strong>
                <span>
                  {previewOrder.copies} copies · {previewOrder.printType === 'color' ? 'Color' : 'B&W'} ·{' '}
                  {previewOrder.paperSize} · {previewOrder.sides}
                </span>
              </div>
              <div className="preview-head-actions">
                <a
                  href={`/api/orders/${previewOrder.id}/file`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-outline-sm"
                >
                  <ExternalLink size={14} /> Open Tab
                </a>
                <button
                  type="button"
                  className="btn-print-cta"
                  onClick={() => void handlePrintOrder(previewOrder)}
                >
                  <Printer size={15} /> Print Now
                </button>
                <button
                  type="button"
                  className="icon-close-btn"
                  onClick={() => setPreviewOrder(null)}
                  aria-label="Close preview"
                >
                  <X size={18} />
                </button>
              </div>
            </header>

            <div className="preview-modal-body">
              {previewOrder.fileDeleted ? (
                <div className="empty-queue-box">
                  <ShieldCheck size={36} color="var(--emerald-700)" />
                  <h3>Document Auto-Deleted</h3>
                  <p>The customer&apos;s access timer expired and the file was wiped.</p>
                </div>
              ) : previewOrder.mimeType.startsWith('image/') ? (
                <img
                  src={`/api/orders/${previewOrder.id}/file`}
                  alt={previewOrder.fileName}
                  className="preview-image"
                />
              ) : (
                <iframe
                  src={`/api/orders/${previewOrder.id}/file`}
                  title={previewOrder.fileName}
                  className="preview-iframe"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
