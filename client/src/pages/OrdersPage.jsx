import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, CheckCircle2, Truck, AlertCircle, ShoppingBag, FileText, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrency } from '../utils/currency';
import OrderInvoice from '../components/OrderInvoice';

export default function OrdersPage() {
  const { token } = useAuth();
  const { t, lang } = useLanguage();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrderForMemo, setSelectedOrderForMemo] = useState(null);
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(d => { if (d.success) setSettings(d.settings); })
      .catch(() => {});

    if (!token) {
      setLoading(false);
      return;
    }
    fetch('/api/orders/my-orders', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setOrders(data.orders || []);
        }
      })
      .catch(err => console.error('Fetch my orders error:', err))
      .finally(() => setLoading(false));
  }, [token]);

  if (!token) {
    return (
      <div className="container" style={{ padding: '5rem 1.5rem', textAlign: 'center' }}>
        <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', padding: '3.5rem 2rem', maxWidth: '580px', margin: '0 auto', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
          <h2 style={{ color: 'var(--text-heading)', marginBottom: '0.75rem', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{t('myOrders')}</h2>
          <p style={{ color: 'var(--text-secondary)', margin: '1rem 0 2rem 0', fontSize: '0.92rem' }}>
            Please sign in to view your order history and official invoices.
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
            <Link to="/login?redirect=orders" className="btn btn-primary">{t('login')}</Link>
            <Link to="/products" className="btn btn-secondary">{t('shop')}</Link>
          </div>
        </div>
      </div>
    );
  }

  const getStatusBadge = (status) => {
    const statusKey = status ? status.toLowerCase() : '';
    const label = t(statusKey) !== statusKey ? t(statusKey) : status;

    switch (status) {
      case 'Pending':
        return <span className="badge badge-low-stock"><Clock size={12} /> {label}</span>;
      case 'Confirmed':
      case 'Processing':
        return <span className="badge badge-in-stock" style={{ background: 'var(--primary-soft)', color: 'var(--primary)', borderColor: 'var(--primary)' }}><Clock size={12} /> {label}</span>;
      case 'Shipped':
        return <span className="badge badge-in-stock" style={{ background: 'var(--primary-soft)', color: 'var(--primary)', borderColor: 'var(--primary)' }}><Truck size={12} /> {label}</span>;
      case 'Delivered':
        return <span className="badge badge-in-stock"><CheckCircle2 size={12} /> {label}</span>;
      case 'Cancelled':
        return <span className="badge badge-out-of-stock"><AlertCircle size={12} /> {label}</span>;
      default:
        return <span className="badge">{label}</span>;
    }
  };

  return (
    <div className="container" style={{ padding: '2.5rem 1.5rem', minHeight: '80vh' }}>
      <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-heading)', marginBottom: '0.35rem', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        {t('myOrders')}
      </h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', fontSize: '0.88rem' }}>
        Track status and review details for your recent tech orders.
      </p>

      {/* Modal for Invoice Memo */}
      {selectedOrderForMemo && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', maxWidth: '880px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '1.5rem', border: '1px solid var(--border-color)', position: 'relative', boxShadow: 'var(--shadow-lg)' }}>
            <button
              onClick={() => setSelectedOrderForMemo(null)}
              style={{ position: 'absolute', top: '15px', right: '15px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-main)', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              aria-label="Close memo modal"
            >
              <X size={16} />
            </button>
            <OrderInvoice order={selectedOrderForMemo} settings={settings} defaultLang={lang} />
          </div>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-secondary)' }}>
          <p>Loading your orders...</p>
        </div>
      ) : orders.length === 0 ? (
        <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', padding: '4rem 2rem', border: '1px solid var(--border-color)', textAlign: 'center', maxWidth: '580px', margin: '0 auto', boxShadow: 'var(--shadow-sm)' }}>
          <ShoppingBag size={48} color="var(--primary)" style={{ marginBottom: '1rem' }} />
          <h2 style={{ fontSize: '1.4rem', color: 'var(--text-heading)', marginBottom: '0.35rem' }}>{t('noOrdersFound')}</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.88rem' }}>{t('noOrdersSub')}</p>
          <Link to="/products" className="btn btn-primary">{t('continueShopping')}</Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {orders.map((order) => (
            <div key={order._id} style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border-color)', padding: '1.5rem', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '1rem' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700 }}>{t('orderId')}</span>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary)' }}>#{order.orderId || order._id}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{t('memoSerial')}: {order.memoSerial}</div>
                </div>

                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700 }}>{t('orderDate')}</span>
                  <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-heading)' }}>
                    {new Date(order.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700 }}>{t('total')}</span>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-heading)' }}>{formatCurrency(order.total)}</div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, display: 'block', marginBottom: '0.2rem' }}>{t('status')}</span>
                    {getStatusBadge(order.status)}
                  </div>

                  <button
                    onClick={() => setSelectedOrderForMemo(order)}
                    className="btn btn-secondary"
                    style={{ padding: '0.4rem 0.8rem', fontSize: '0.82rem' }}
                  >
                    <FileText size={14} /> {lang === 'bn' ? 'মেমো দেখুন' : 'View Memo'}
                  </button>
                </div>
              </div>

              {/* Order Items */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0.75rem' }}>
                {order.items.map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', background: 'var(--bg-secondary)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                    <img src={item.image || '/logo.png'} alt="" style={{ width: '42px', height: '42px', objectFit: 'contain', background: 'var(--bg-card)', borderRadius: '4px', border: '1px solid var(--border-color)', padding: '2px' }} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-heading)' }}>
                        {lang === 'bn' && item.nameBn ? item.nameBn : item.name}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        {t('quantity')}: {item.quantity} × {formatCurrency(item.price)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
