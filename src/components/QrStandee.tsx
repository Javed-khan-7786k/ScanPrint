import React, { useEffect, useRef, useState } from 'react';
import { Printer, ShieldCheck, Sparkles } from 'lucide-react';
import type { Shop } from '../types';

interface QrStandeeProps {
  shop: Shop;
  scanUrl: string;
  interactiveTilt?: boolean;
  showRates?: boolean;
  onScanClick?: () => void;
}

export const QrStandee: React.FC<QrStandeeProps> = ({
  shop,
  scanUrl,
  interactiveTilt = false,
  showRates = true,
  onScanClick,
}) => {
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ url: scanUrl });
    fetch(`/api/shops/${shop.id}/qr?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.svg) setSvgMarkup(data.svg);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [shop.id, scanUrl]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactiveTilt || !cardRef.current) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 10,
      ry: (px - 0.5) * 12,
      gx: px * 100,
      gy: py * 100,
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
      className="qr-standee-wrap"
      style={{
        transform: interactiveTilt
          ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
          : undefined,
      }}
    >
      <div className="qr-standee-card">
        {interactiveTilt && (
          <div
            className="qr-standee-sheen"
            style={{
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(20, 184, 133, 0.16), transparent 60%)`,
            }}
          />
        )}

        <div className="qr-standee-top">
          <span className="qr-standee-pill">
            <Printer size={14} /> PRINT QR
          </span>
          <span className="qr-standee-slot">{shop.slotLabel}</span>
        </div>

        <div className="qr-standee-shop-name">{shop.name}</div>
        <div className="qr-standee-shop-tag">{shop.tagline}</div>

        <div className="qr-code-frame" onClick={onScanClick} role={onScanClick ? 'button' : undefined} tabIndex={onScanClick ? 0 : undefined}>
          {svgMarkup ? (
            <div className="qr-svg-host" dangerouslySetInnerHTML={{ __html: svgMarkup }} />
          ) : (
            <div className="qr-skeleton">Generating QR…</div>
          )}
          <div className="qr-center-badge" aria-hidden="true">
            <Printer size={18} color="#FFFFFF" />
          </div>
          <div className="qr-scan-beam" aria-hidden="true" />
        </div>

        <div className="qr-standee-cta-hint">
          <ShieldCheck size={15} />
          <span>Scan → Set Details → Auto-Deletes</span>
        </div>

        {showRates && (
          <div className="qr-standee-rates">
            <span>B/W ₹{shop.rates.bwPerPage}</span>
            <span>Color ₹{shop.rates.colorPerPage}</span>
            <span>Scan ₹{shop.rates.scanPerPage}</span>
            <span>Lamin. ₹{shop.rates.laminationPerDoc}</span>
          </div>
        )}

        {onScanClick && (
          <button type="button" className="qr-standee-try-btn" onClick={onScanClick}>
            <Sparkles size={15} /> Simulate Customer Scan
          </button>
        )}
      </div>
      <div className="qr-standee-pedestal" aria-hidden="true" />
    </div>
  );
};
