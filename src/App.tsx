import React, { useCallback, useEffect, useState } from 'react';
import { Monitor, Smartphone, Store } from 'lucide-react';
import type { PrintOrder, SampleDocument, Shop } from './types';
import { playOrderChime } from './utils/format';
import { NijiLogo } from './components/NijiLogo';
import { MarketOverview } from './components/MarketOverview';
import { CustomerFlow } from './components/CustomerFlow';
import { ShopDashboard } from './components/ShopDashboard';

type AppView = 'overview' | 'customer' | 'shop';

function parseRoute(): { view: AppView; shopId: string | null } {
  const path = window.location.pathname;
  if (path.startsWith('/scan/')) {
    return { view: 'customer', shopId: path.replace('/scan/', '').split('/')[0] || null };
  }
  if (path.startsWith('/shop/')) {
    return { view: 'shop', shopId: path.replace('/shop/', '').split('/')[0] || null };
  }
  return { view: 'overview', shopId: null };
}

export function App() {
  const initialRoute = parseRoute();
  const [view, setView] = useState<AppView>(initialRoute.view);
  const [selectedShopId, setSelectedShopId] = useState<string>(initialRoute.shopId || 'shop-1');
  const [shops, setShops] = useState<Shop[]>([]);
  const [samples, setSamples] = useState<SampleDocument[]>([]);
  const [orders, setOrders] = useState<PrintOrder[]>([]);
  const [lanBaseUrl, setLanBaseUrl] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);

  const navigateTo = useCallback((nextView: AppView, shopId?: string) => {
    const targetShop = shopId || selectedShopId || 'shop-1';
    setSelectedShopId(targetShop);
    setView(nextView);
    const nextPath =
      nextView === 'customer'
        ? `/scan/${targetShop}`
        : nextView === 'shop'
          ? `/shop/${targetShop}`
          : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [selectedShopId]);

  useEffect(() => {
    const onPop = () => {
      const r = parseRoute();
      setView(r.view);
      if (r.shopId) setSelectedShopId(r.shopId);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/shops').then((r) => r.json()),
      fetch('/api/samples').then((r) => r.json()),
      fetch('/api/orders').then((r) => r.json()),
      fetch('/api/network-info').then((r) => r.json()).catch(() => ({ lanUrls: [] })),
    ])
      .then(([shopsData, samplesData, ordersData, netData]) => {
        if (!active) return;
        setShops(shopsData);
        setSamples(samplesData);
        setOrders(ordersData);
        if (Array.isArray(netData?.lanUrls) && netData.lanUrls.length > 0) {
          setLanBaseUrl(netData.lanUrls[0]);
        }
        if (initialRoute.shopId && shopsData.some((s: Shop) => s.id === initialRoute.shopId)) {
          setSelectedShopId(initialRoute.shopId);
        } else if (shopsData.length > 0 && !shopsData.some((s: Shop) => s.id === selectedShopId)) {
          setSelectedShopId(shopsData[0].id);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const es = new EventSource('/api/events');
    es.addEventListener('connected', () => setSseConnected(true));
    es.onerror = () => setSseConnected(false);

    es.addEventListener('order_created', (ev) => {
      const incoming = JSON.parse(ev.data) as PrintOrder;
      setOrders((prev) => {
        if (prev.some((o) => o.id === incoming.id)) return prev;
        return [incoming, ...prev];
      });
      if (soundEnabled) {
        playOrderChime();
      }
    });

    es.addEventListener('order_updated', (ev) => {
      const updated = JSON.parse(ev.data) as PrintOrder;
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    });

    es.addEventListener('shop_created', (ev) => {
      const created = JSON.parse(ev.data) as Shop;
      setShops((prev) => (prev.some((s) => s.id === created.id) ? prev : [...prev, created]));
    });

    es.addEventListener('shop_updated', (ev) => {
      const updated = JSON.parse(ev.data) as Shop;
      setShops((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    });

    return () => {
      es.close();
    };
  }, [soundEnabled]);

  const handleOrderCreated = useCallback((order: PrintOrder) => {
    setOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
  }, []);

  const handleOrderUpdated = useCallback((updated: PrintOrder) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
  }, []);

  const handleShopCreated = useCallback((shop: Shop) => {
    setShops((prev) => (prev.some((s) => s.id === shop.id) ? prev : [...prev, shop]));
    setSelectedShopId(shop.id);
  }, []);

  const handleShopUpdated = useCallback((updated: Shop) => {
    setShops((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  }, []);

  return (
    <div className="app-root">
      <header className="global-navbar">
        <button
          type="button"
          className="brand-home-btn"
          onClick={() => navigateTo('overview')}
          aria-label="ScanPrint Home"
        >
          <NijiLogo size={36} compact={false} />
        </button>

        <nav className="mode-switcher" aria-label="Workspace mode">
          <button
            type="button"
            className={`mode-tab ${view === 'overview' ? 'active' : ''}`}
            onClick={() => navigateTo('overview')}
          >
            <Store size={15} />
            <span>6 Market Shops</span>
          </button>
          <button
            type="button"
            className={`mode-tab ${view === 'customer' ? 'active' : ''}`}
            onClick={() => navigateTo('customer')}
          >
            <Smartphone size={15} />
            <span>Customer QR</span>
          </button>
          <button
            type="button"
            className={`mode-tab ${view === 'shop' ? 'active' : ''}`}
            onClick={() => navigateTo('shop')}
          >
            <Monitor size={15} />
            <span>Shop Dashboard</span>
          </button>
        </nav>
      </header>

      <main className="app-main-stage">
        {loading ? (
          <div className="app-loading">
            <NijiLogo size={48} />
            <p>Connecting to ScanPrint market counters…</p>
          </div>
        ) : view === 'overview' ? (
          <MarketOverview
            shops={shops}
            orders={orders}
            selectedShopId={selectedShopId}
            onSelectShop={setSelectedShopId}
            onOpenCustomer={(id) => navigateTo('customer', id)}
            onOpenDashboard={(id) => navigateTo('shop', id)}
            onShopCreated={handleShopCreated}
          />
        ) : view === 'customer' ? (
          <CustomerFlow
            shops={shops}
            selectedShopId={selectedShopId}
            onSelectShop={(id) => navigateTo('customer', id)}
            samples={samples}
            orders={orders}
            nowMs={nowMs}
            onOrderCreated={handleOrderCreated}
            onOrderUpdated={handleOrderUpdated}
            onOpenShopDashboard={() => navigateTo('shop', selectedShopId)}
          />
        ) : (
          <ShopDashboard
            shops={shops}
            selectedShopId={selectedShopId}
            onSelectShop={(id) => navigateTo('shop', id)}
            orders={orders}
            nowMs={nowMs}
            sseConnected={sseConnected}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((s) => !s)}
            lanBaseUrl={lanBaseUrl}
            onShopUpdated={handleShopUpdated}
            onOrderUpdated={handleOrderUpdated}
            onOpenCustomerScan={() => navigateTo('customer', selectedShopId)}
          />
        )}
      </main>
    </div>
  );
}

export default App;
