import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  FileText,
  Image as ImageIcon,
  Layers,
  Minus,
  Monitor,
  Palette,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type {
  PaperSize,
  PrintColorMode,
  PrintOrder,
  PrintSides,
  SampleDocument,
  Shop,
} from '../types';
import { computeOrderPrice, formatBytes, formatCountdown } from '../utils/format';
import { NijiLogo } from './NijiLogo';

interface CustomerFlowProps {
  shops: Shop[];
  selectedShopId: string;
  onSelectShop: (shopId: string) => void;
  samples: SampleDocument[];
  orders: PrintOrder[];
  nowMs: number;
  onOrderCreated: (order: PrintOrder) => void;
  onOrderUpdated: (order: PrintOrder) => void;
  onOpenShopDashboard: () => void;
}

type Step = 1 | 2 | 3 | 4;

interface SelectedDoc {
  kind: 'sample' | 'upload';
  sampleId?: string;
  file?: File;
  fileName: string;
  fileSizeBytes: number;
  pageCount: number;
  badge: 'PDF' | 'JPG' | 'DOC';
  metaText: string;
}

const ACCESS_OPTIONS = [
  { label: '15 sec (Demo)', seconds: 15, hint: 'Watch auto-delete live' },
  { label: '10 min', seconds: 600, hint: 'Quick counter print' },
  { label: '30 min', seconds: 1800, hint: 'Standard pickup window' },
  { label: '1 hour', seconds: 3600, hint: 'Busy queue buffer' },
];

export const CustomerFlow: React.FC<CustomerFlowProps> = ({
  shops,
  selectedShopId,
  onSelectShop,
  samples,
  orders,
  nowMs,
  onOrderCreated,
  onOrderUpdated,
  onOpenShopDashboard,
}) => {
  const shop = useMemo(
    () => shops.find((s) => s.id === selectedShopId) ?? shops[0],
    [shops, selectedShopId]
  );

  const [step, setStep] = useState<Step>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadedDocs, setUploadedDocs] = useState<SelectedDoc[]>([]);
  const [selectedDocKey, setSelectedDocKey] = useState<string>('sample-notes');
  const [dragActive, setDragActive] = useState(false);

  // Step 2: Print details
  const [copies, setCopies] = useState(2);
  const [printType, setPrintType] = useState<PrintColorMode>('color');
  const [paperSize, setPaperSize] = useState<PaperSize>('A4');
  const [sides, setSides] = useState<PrintSides>('single');
  const [pageRange, setPageRange] = useState('All');
  const [lamination, setLamination] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [note, setNote] = useState('');

  // Step 3: Access duration
  const [accessSeconds, setAccessSeconds] = useState(1800);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedOrderId, setSubmittedOrderId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const allDocs = useMemo(() => {
    const sampleDocs: Array<SelectedDoc & { key: string }> = samples.map((s) => ({
      key: s.id,
      kind: 'sample',
      sampleId: s.id,
      fileName: s.fileName,
      fileSizeBytes: s.fileSizeBytes,
      pageCount: s.pageCount,
      badge: s.badge,
      metaText: `${formatBytes(s.fileSizeBytes)} · ${s.pageCount} ${s.pageCount === 1 ? 'page' : 'pages'}`,
    }));

    const localDocs = uploadedDocs.map((d, idx) => ({
      ...d,
      key: `upload-${idx}-${d.fileName}`,
    }));

    return [...localDocs, ...sampleDocs];
  }, [samples, uploadedDocs]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allDocs;
    return allDocs.filter((d) => d.fileName.toLowerCase().includes(q));
  }, [allDocs, searchQuery]);

  const selectedDoc = useMemo(
    () => allDocs.find((d) => d.key === selectedDocKey) ?? allDocs[0] ?? null,
    [allDocs, selectedDocKey]
  );

  const submittedOrder = useMemo(
    () => orders.find((o) => o.id === submittedOrderId) ?? null,
    [orders, submittedOrderId]
  );

  useEffect(() => {
    if (!selectedDoc && allDocs.length > 0) {
      setSelectedDocKey(allDocs[0].key);
    }
  }, [allDocs, selectedDoc]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];
    let pages = 1;
    const lower = file.name.toLowerCase();
    let badge: 'PDF' | 'JPG' | 'DOC' = 'DOC';

    if (file.type === 'application/pdf' || lower.endsWith('.pdf')) {
      badge = 'PDF';
      try {
        const buffer = await file.arrayBuffer();
        const pdf = await PDFDocument.load(buffer, { ignoreEncryption: true });
        pages = Math.max(1, pdf.getPageCount());
      } catch {
        pages = 1;
      }
    } else if (file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|svg)$/.test(lower)) {
      badge = 'JPG';
    }

    const doc: SelectedDoc = {
      kind: 'upload',
      file,
      fileName: file.name,
      fileSizeBytes: file.size,
      pageCount: pages,
      badge,
      metaText: `${formatBytes(file.size)} · ${pages} ${pages === 1 ? 'page' : 'pages'}`,
    };

    const nextKey = `upload-0-${file.name}`;
    setUploadedDocs((prev) => [doc, ...prev.map((p) => p)]);
    setSelectedDocKey(nextKey);
    setErrorMsg(null);
  };

  const estimatedPrice = useMemo(() => {
    if (!shop || !selectedDoc) return 0;
    return computeOrderPrice(
      shop.rates,
      selectedDoc.pageCount,
      copies,
      printType,
      paperSize,
      sides,
      lamination
    );
  }, [shop, selectedDoc, copies, printType, paperSize, sides, lamination]);

  const handleSubmitOrder = async () => {
    if (!shop || !selectedDoc || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const form = new FormData();
      form.append('shopId', shop.id);
      if (selectedDoc.kind === 'upload' && selectedDoc.file) {
        form.append('file', selectedDoc.file);
      } else if (selectedDoc.sampleId) {
        form.append('sampleId', selectedDoc.sampleId);
      }
      form.append('pageCount', String(selectedDoc.pageCount));
      form.append('copies', String(copies));
      form.append('printType', printType);
      form.append('paperSize', paperSize);
      form.append('sides', sides);
      form.append('pageRange', pageRange || 'All');
      form.append('lamination', String(lamination));
      form.append('customerName', customerName);
      form.append('note', note);
      form.append('accessDurationSec', String(accessSeconds));

      const res = await fetch('/api/orders', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit print job');
      }

      onOrderCreated(data as PrintOrder);
      setSubmittedOrderId(data.id);
      setStep(4);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleShredNow = async () => {
    if (!submittedOrder) return;
    const res = await fetch(`/api/orders/${submittedOrder.id}`, { method: 'DELETE' });
    if (res.ok) {
      const updated = (await res.json()) as PrintOrder;
      onOrderUpdated(updated);
    }
  };

  const resetForNewOrder = () => {
    setSubmittedOrderId(null);
    setStep(1);
    setErrorMsg(null);
  };

  const stepSubtitle =
    step === 1
      ? 'Select document'
      : step === 2
        ? 'Printing details'
        : step === 3
          ? 'Document access time'
          : 'Live privacy ticket';

  const remainingMs = submittedOrder ? Math.max(0, submittedOrder.expiresAt - nowMs) : 0;
  const totalMs = submittedOrder ? Math.max(1000, submittedOrder.accessDurationSec * 1000) : 1000;
  const progressRatio = submittedOrder && !submittedOrder.fileDeleted ? Math.min(1, remainingMs / totalMs) : 0;
  const ringCircumference = 2 * Math.PI * 56;
  const ringDashOffset = ringCircumference * (1 - progressRatio);

  return (
    <div className="customer-workspace">
      <aside className="customer-context-panel">
        <div className="context-card">
          <div className="context-eyebrow">
            <Store size={14} /> Connected Shop QR
          </div>
          <label className="field-label" htmlFor="customer-shop-select">
            Select Market Shop
          </label>
          <select
            id="customer-shop-select"
            className="select-control"
            value={shop?.id || ''}
            onChange={(e) => onSelectShop(e.target.value)}
          >
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                [{s.slotLabel}] {s.name}
              </option>
            ))}
          </select>

          {shop && (
            <div className="shop-mini-rates">
              <div className="mini-rate-title">Live Counter Rate List</div>
              <div className="mini-rate-grid">
                <div>
                  <span>B&amp;W</span>
                  <strong>₹{shop.rates.bwPerPage}/pg</strong>
                </div>
                <div>
                  <span>Color</span>
                  <strong>₹{shop.rates.colorPerPage}/pg</strong>
                </div>
                <div>
                  <span>Scan</span>
                  <strong>₹{shop.rates.scanPerPage}/pg</strong>
                </div>
                <div>
                  <span>Lamin.</span>
                  <strong>₹{shop.rates.laminationPerDoc}</strong>
                </div>
              </div>
              <p className="mini-shop-address">{shop.address}</p>
            </div>
          )}

          <div className="context-divider" />

          <div className="context-privacy-note">
            <ShieldCheck size={18} color="var(--emerald-700)" />
            <div>
              <strong>Zero WhatsApp Clutter</strong>
              <p>
                Your file goes straight to the shopkeeper&apos;s counter dashboard with your exact settings and auto-deletes when the timer expires.
              </p>
            </div>
          </div>

          <button type="button" className="btn-secondary full-width" onClick={onOpenShopDashboard}>
            <Monitor size={16} /> Open {shop?.name.split(' ')[0]} Dashboard
          </button>
        </div>
      </aside>

      <section className="phone-stage" aria-label="Customer Mobile QR Experience">
        <div className="phone-chassis">
          <div className="phone-status-bar">
            <span>9:41</span>
            <span className="phone-dynamic-island" aria-hidden="true" />
            <span className="phone-signal">5G ●</span>
          </div>

          <header className="phone-app-header">
            <div className="phone-header-left">
              <div className="phone-logo-box">
                <NijiLogo size={26} withWordmark={false} />
              </div>
              <div>
                <h1 className="phone-title">Print</h1>
                <p className="phone-subtitle">{stepSubtitle}</p>
              </div>
            </div>

            {step <= 3 && (
              <div className="step-dots" aria-label={`Step ${step} of 3`}>
                {[1, 2, 3].map((idx) => (
                  <span key={idx} className={`step-dot ${step === idx ? 'active' : step > idx ? 'done' : ''}`} />
                ))}
              </div>
            )}
          </header>

          <div className="phone-body">
            {errorMsg && (
              <div className="inline-alert" role="alert">
                {errorMsg}
              </div>
            )}

            {step === 1 && (
              <div className="phone-step-content fade-slide-in">
                <div className="phone-search-box">
                  <Search size={16} color="var(--ink-muted)" />
                  <input
                    type="search"
                    placeholder="Search files"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Search files"
                  />
                </div>

                <div
                  className={`upload-dropzone ${dragActive ? 'dragging' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    void handleFilesSelected(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    hidden
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.svg,.txt,.doc,.docx"
                    onChange={(e) => void handleFilesSelected(e.target.files)}
                  />
                  <UploadCloud size={22} color="var(--emerald-700)" />
                  <div>
                    <strong>Upload from Phone / PC</strong>
                    <span>PDF, JPG, PNG, DOC up to 25 MB</span>
                  </div>
                </div>

                <div className="doc-list-label">Select a document or test sample</div>

                <div className="doc-list">
                  {filteredDocs.map((doc) => {
                    const isSelected = selectedDoc?.key === doc.key;
                    return (
                      <button
                        key={doc.key}
                        type="button"
                        className={`doc-row-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => setSelectedDocKey(doc.key)}
                      >
                        <div className={`doc-badge doc-badge-${doc.badge.toLowerCase()}`}>
                          {doc.badge === 'JPG' ? <ImageIcon size={15} /> : <FileText size={15} />}
                          <span>{doc.badge}</span>
                        </div>
                        <div className="doc-row-meta">
                          <strong>{doc.fileName}</strong>
                          <span>{doc.metaText}</span>
                        </div>
                        <span className={`doc-radio ${isSelected ? 'checked' : ''}`}>
                          {isSelected && <Check size={14} strokeWidth={3} />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  className="phone-primary-cta"
                  disabled={!selectedDoc}
                  onClick={() => setStep(2)}
                >
                  <ArrowRight size={18} /> Continue
                </button>
              </div>
            )}

            {step === 2 && selectedDoc && (
              <div className="phone-step-content fade-slide-in">
                <div className="selected-file-chip">
                  <button type="button" className="chip-back-btn" onClick={() => setStep(1)} aria-label="Back to select document">
                    <ArrowLeft size={16} />
                  </button>
                  <div className="chip-file-info">
                    <strong>{selectedDoc.fileName}</strong>
                    <span>{selectedDoc.metaText}</span>
                  </div>
                  <span className="chip-estimate">₹{estimatedPrice}</span>
                </div>

                <div className="spec-row-card">
                  <div className="spec-row-label">
                    <span className="spec-icon-wrap">
                      <Copy size={16} />
                    </span>
                    <span>Copies</span>
                  </div>
                  <div className="stepper-control">
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => setCopies((c) => Math.max(1, c - 1))}
                      aria-label="Decrease copies"
                    >
                      <Minus size={16} />
                    </button>
                    <span className="stepper-value">{copies}</span>
                    <button
                      type="button"
                      className="stepper-btn active"
                      onClick={() => setCopies((c) => Math.min(99, c + 1))}
                      aria-label="Increase copies"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </div>

                <div className="spec-row-card">
                  <div className="spec-row-label">
                    <span className="spec-icon-wrap">
                      <Palette size={16} />
                    </span>
                    <span>Print type</span>
                  </div>
                  <div className="segmented-pill">
                    <button
                      type="button"
                      className={printType === 'bw' ? 'active' : ''}
                      onClick={() => setPrintType('bw')}
                    >
                      B&amp;W
                    </button>
                    <button
                      type="button"
                      className={printType === 'color' ? 'active' : ''}
                      onClick={() => setPrintType('color')}
                    >
                      Color
                    </button>
                  </div>
                </div>

                <div className="spec-row-card">
                  <div className="spec-row-label">
                    <span className="spec-icon-wrap">
                      <FileText size={16} />
                    </span>
                    <span>Paper</span>
                  </div>
                  <div className="pill-options">
                    {(['A4', 'A3', 'Legal'] as PaperSize[]).map((size) => (
                      <button
                        key={size}
                        type="button"
                        className={`pill-opt ${paperSize === size ? 'active' : ''}`}
                        onClick={() => setPaperSize(size)}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="spec-row-card">
                  <div className="spec-row-label">
                    <span className="spec-icon-wrap">
                      <Layers size={16} />
                    </span>
                    <span>Sides</span>
                  </div>
                  <div className="segmented-pill">
                    <button
                      type="button"
                      className={sides === 'single' ? 'active' : ''}
                      onClick={() => setSides('single')}
                    >
                      Single
                    </button>
                    <button
                      type="button"
                      className={sides === 'double' ? 'active' : ''}
                      onClick={() => setSides('double')}
                    >
                      Double
                    </button>
                  </div>
                </div>

                <div className="spec-extra-grid">
                  <label className="extra-field">
                    <span>Your Name (Optional)</span>
                    <input
                      type="text"
                      placeholder="e.g. Aarav"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                    />
                  </label>
                  <label className="extra-field">
                    <span>Pages</span>
                    <input
                      type="text"
                      placeholder="All or 1-3"
                      value={pageRange}
                      onChange={(e) => setPageRange(e.target.value)}
                    />
                  </label>
                </div>

                <div className="spec-extra-grid">
                  <label className="extra-toggle-card">
                    <input
                      type="checkbox"
                      checked={lamination}
                      onChange={(e) => setLamination(e.target.checked)}
                    />
                    <span>Add Lamination (+₹{shop?.rates.laminationPerDoc ?? 20})</span>
                  </label>
                  <input
                    type="text"
                    className="note-input"
                    placeholder="Note for shop (e.g. staple)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>

                <button type="button" className="phone-primary-cta" onClick={() => setStep(3)}>
                  <Send size={17} /> Next: Set Auto-Delete Timer
                </button>
              </div>
            )}

            {step === 3 && (
              <div className="phone-step-content fade-slide-in">
                <div className="selected-file-chip">
                  <button type="button" className="chip-back-btn" onClick={() => setStep(2)} aria-label="Back to printing details">
                    <ArrowLeft size={16} />
                  </button>
                  <div className="chip-file-info">
                    <strong>Set File Self-Destruct Timer</strong>
                    <span>Auto-wipes from {shop?.name}</span>
                  </div>
                </div>

                <div className="stopwatch-hero">
                  <div className="stopwatch-circle">
                    <Clock size={34} color="var(--emerald-700)" />
                  </div>
                  <p>
                    After your chosen time, ScanPrint permanently deletes your document from the shop&apos;s server &amp; dashboard.
                  </p>
                </div>

                <div className="duration-stack">
                  {ACCESS_OPTIONS.map((opt) => {
                    const active = accessSeconds === opt.seconds;
                    return (
                      <button
                        key={opt.seconds}
                        type="button"
                        className={`duration-option ${active ? 'active' : ''}`}
                        onClick={() => setAccessSeconds(opt.seconds)}
                      >
                        <div className="duration-left">
                          <Clock size={18} />
                          <div>
                            <strong>{opt.label}</strong>
                            <span>{opt.hint}</span>
                          </div>
                        </div>
                        {active && <Check size={18} />}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  className="phone-primary-cta"
                  disabled={submitting}
                  onClick={() => void handleSubmitOrder()}
                >
                  <Clock size={18} /> {submitting ? 'Sending safely…' : `Set time & Send (₹${estimatedPrice})`}
                </button>
              </div>
            )}

            {step === 4 && submittedOrder && (
              <div className="phone-step-content fade-slide-in ticket-view">
                <div className="ticket-top-pill">
                  <span className="dot-live" />
                  {submittedOrder.fileDeleted ? 'Auto-Deleted & Shredded' : 'Auto delete armed'}
                </div>

                <div className="countdown-ring-box">
                  <svg width="144" height="144" viewBox="0 0 144 144">
                    <circle
                      cx="72"
                      cy="72"
                      r="56"
                      fill="none"
                      stroke="var(--surface-muted)"
                      strokeWidth="10"
                    />
                    <circle
                      cx="72"
                      cy="72"
                      r="56"
                      fill="none"
                      stroke={submittedOrder.fileDeleted ? 'var(--ink-muted)' : remainingMs < 60000 ? 'var(--danger)' : 'var(--emerald-600)'}
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringDashOffset}
                      transform="rotate(-90 72 72)"
                      style={{ transition: 'stroke-dashoffset 0.5s linear' }}
                    />
                  </svg>
                  <div className="countdown-center">
                    {submittedOrder.fileDeleted ? (
                      <Trash2 size={30} color="var(--emerald-700)" />
                    ) : (
                      <>
                        <Clock size={15} color="var(--emerald-700)" />
                        <span className="countdown-digits">{formatCountdown(remainingMs)}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="ticket-token-card">
                  <div className="ticket-token-row">
                    <span>Token</span>
                    <strong className="mono">{submittedOrder.tokenCode}</strong>
                  </div>
                  <div className="ticket-token-row">
                    <span>File</span>
                    <strong>{submittedOrder.fileName}</strong>
                  </div>
                  <div className="ticket-token-row">
                    <span>Specs</span>
                    <span>
                      {submittedOrder.copies}x · {submittedOrder.printType === 'color' ? 'Color' : 'B&W'} · {submittedOrder.paperSize} · {submittedOrder.sides}
                    </span>
                  </div>
                  <div className="ticket-token-row">
                    <span>Status</span>
                    <span className={`status-pill status-${submittedOrder.status}`}>
                      {submittedOrder.status === 'queued' && 'Sent to Shop Dashboard'}
                      {submittedOrder.status === 'printed' && 'Printed ✓'}
                      {submittedOrder.status === 'expired' && 'Expired & Auto-Deleted ✓'}
                      {submittedOrder.status === 'deleted' && 'Shredded by You ✓'}
                    </span>
                  </div>
                </div>

                <div className="ticket-actions">
                  {!submittedOrder.fileDeleted && (
                    <button type="button" className="btn-danger-outline" onClick={() => void handleShredNow()}>
                      <Trash2 size={16} /> Shred File Now
                    </button>
                  )}
                  <button type="button" className="phone-primary-cta" onClick={onOpenShopDashboard}>
                    <Sparkles size={16} /> View on Shop Dashboard
                  </button>
                  <button type="button" className="btn-ghost" onClick={resetForNewOrder}>
                    Send Another Document
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
