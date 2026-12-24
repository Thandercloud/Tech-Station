import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Search, Package, Clock, CheckCircle2, Truck, AlertCircle, FileText } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrency } from '../utils/currency';

export default function TrackingPage() {
  const { t, lang } = useLanguage();
  const location = useLocation();

  const [orderIdentifier, setOrderIdentifier] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [order, setOrder] = useState(null);
  const [settings, setSettings] = useState(null);

  // Check URL search params for auto-fill and auto-track
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const urlOrderId = params.get('orderId');
    const urlPhone = params.get('phone');

    if (urlOrderId) setOrderIdentifier(urlOrderId);
    if (urlPhone) setPhone(urlPhone);

    if (urlOrderId && urlPhone) {
      performTracking(urlOrderId, urlPhone);
    }
  }, [location.search]);

  const performTracking = async (idToTrack, phoneToTrack) => {
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderIdentifier: idToTrack,
          phone: phoneToTrack
        })
      });

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.message || 'No matching order found.');
      }

      setOrder(data.order);
      setSettings(data.settings);
    } catch (err) {
      setError(err.message);
      setOrder(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!orderIdentifier.trim() || !phone.trim()) {
      setError(lang === 'bn' ? 'অর্ডার আইডি এবং মোবাইল নম্বর দুটিই আবশ্যক।' : 'Both Order ID and Mobile Number are required.');
      return;
    }
    performTracking(orderIdentifier.trim(), phone.trim());
  };

  const getStatusBadge = (status) => {
    const statusKey = status ? status.toLowerCase() : '';
    const label = t(statusKey) !== statusKey ? t(statusKey) : status;

    switch (status) {
      case 'Pending':
        return <span className="badge badge-low-stock"><Clock size={12} /> {label}</span>;
      case 'Confirmed':
      case 'Processing':
        return <span className="badge badge-in-stock" style={{ background: 'rgba(2, 132, 199, 0.15)', color: '#0284c7', borderColor: 'rgba(2, 132, 199, 0.3)' }}><Clock size={12} /> {label}</span>;
      case 'Shipped':
        return <span className="badge badge-in-stock" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#0369a1', borderColor: 'rgba(56, 189, 248, 0.3)' }}><Truck size={12} /> {label}</span>;
      case 'Delivered':
        return <span className="badge badge-in-stock"><CheckCircle2 size={12} /> {label}</span>;
      case 'Cancelled':
        return <span className="badge badge-out-of-stock"><AlertCircle size={12} /> {label}</span>;
      default:
        return <span className="badge">{label}</span>;
    }
  };

  const steps = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];
  const currentStepIndex = order ? steps.indexOf(order.status) : -1;

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem', minHeight: '75vh' }}>
      {/* Header */}
      <div style={{ textAlign: 'center', maxWidth: '650px', margin: '0 auto 2.5rem auto' }}>
        <h1 style={{ fontSize: '2.4rem', color: 'var(--text-heading)', marginBottom: '0.75rem' }}>
          {t('trackYourOrder')}
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.05rem' }}>
          {t('trackSub')}
        </p>
      </div>

      {/* Tracking Search Card */}
      <div style={{ maxWidth: '680px', margin: '0 auto 3rem auto', background: 'var(--bg-card)', padding: '2rem', borderRadius: '16px', border: '1px solid var(--border-color)', boxShadow: 'var(--card-shadow)' }}>
        <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">{t('orderId')} / {t('memoSerial')}</label>
            <input
              type="text"
              className="form-input"
              placeholder={t('enterOrderId')}
              value={orderIdentifier}
              onChange={(e) => setOrderIdentifier(e.target.value)}
              required
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">{t('phoneNumber')}</label>
            <input
              type="tel"
              className="form-input"
              placeholder={t('enterPhone')}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ height: '44px', width: '100%' }}
            disabled={loading}
          >
            <Search size={18} /> {loading ? 'Checking...' : t('trackNow')}
          </button>
        </form>

        {error && (
          <div className="alert alert-danger" style={{ marginTop: '1.25rem', marginBottom: 0, display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <AlertCircle size={20} />
            <div>{error}</div>
          </div>
        )}
      </div>

      {/* Order Tracking Result */}
      {order && (
        <div style={{ maxWidth: '820px', margin: '0 auto' }}>
          {/* Progress Stepper Banner */}
          <div style={{ background: 'var(--bg-card)', borderRadius: '16px', border: '1px solid var(--border-color)', padding: '2rem', marginBottom: '2rem', boxShadow: 'var(--card-shadow)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1.25rem', marginBottom: '2rem' }}>
              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                  {t('orderId')}: <strong style={{ color: 'var(--primary)' }}>#{order.orderId}</strong>
                </span>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-heading)', marginTop: '2px' }}>
                  {t('memoSerial')}: {order.memoSerial}
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div style={{ marginBottom: '0.25rem' }}>{getStatusBadge(order.status)}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {new Date(order.createdAt).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US')}
                </div>
              </div>
            </div>

            {/* Stepper Timeline (if not cancelled) */}
            {order.status !== 'Cancelled' ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative', margin: '2rem 0' }}>
                {steps.map((step, idx) => {
                  const isCompleted = idx <= currentStepIndex;
                  const isCurrent = idx === currentStepIndex;
                  return (
                    <div key={step} style={{ textAlign: 'center', zIndex: 2, flex: 1 }}>
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          margin: '0 auto 0.5rem auto',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                          fontSize: '0.9rem',
                          background: isCompleted ? 'var(--primary)' : 'var(--bg-secondary)',
                          color: isCompleted ? '#ffffff' : 'var(--text-muted)',
                          border: isCurrent ? '3px solid var(--secondary)' : '1px solid var(--border-color)',
                          boxShadow: isCurrent ? '0 0 14px var(--primary-glow)' : 'none'
                        }}
                      >
                        {isCompleted ? <CheckCircle2 size={18} /> : idx + 1}
                      </div>
                      <div style={{ fontSize: '0.8rem', fontWeight: isCurrent ? 800 : 500, color: isCompleted ? 'var(--text-heading)' : 'var(--text-muted)' }}>
                        {t(step.toLowerCase())}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="alert alert-danger" style={{ textAlign: 'center', margin: '1rem 0' }}>
                <strong>{t('cancelled')}:</strong> This order was cancelled.
              </div>
            )}

            {/* Action buttons */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginTop: '2rem' }}>
              <Link
                to={`/memo/${encodeURIComponent(order.orderId)}?phone=${encodeURIComponent(order.customerPhone)}`}
                className="btn btn-primary"
                style={{ padding: '0.75rem 1.5rem', fontWeight: 700 }}
              >
                <FileText size={18} /> {lang === 'bn' ? 'অফিসিয়াল মেমো দেখুন ও প্রিন্ট করুন' : 'View & Print Official Memo'}
              </Link>
            </div>
          </div>

          {/* Order Status History Timeline */}
          {order.statusHistory && order.statusHistory.length > 0 && (
            <div style={{ background: 'var(--bg-card)', borderRadius: '16px', border: '1px solid var(--border-color)', padding: '2rem', marginBottom: '2rem', boxShadow: 'var(--card-shadow)' }}>
              <h3 style={{ fontSize: '1.25rem', color: 'var(--text-heading)', marginBottom: '1.25rem' }}>
                {t('statusHistory')}
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {order.statusHistory.map((hist, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '1rem', paddingBottom: '1rem', borderBottom: idx < order.statusHistory.length - 1 ? '1px solid var(--border-color)' : 'none' }}>
                    <div style={{ marginTop: '3px' }}>{getStatusBadge(hist.status)}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-heading)', fontSize: '0.9rem' }}>{hist.note}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {new Date(hist.changedAt).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Items Summary */}
          <div style={{ background: 'var(--bg-card)', borderRadius: '16px', border: '1px solid var(--border-color)', padding: '2rem', boxShadow: 'var(--card-shadow)' }}>
            <h3 style={{ fontSize: '1.25rem', color: 'var(--text-heading)', marginBottom: '1.25rem' }}>
              {t('orderedItems')} ({order.items.length})
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {order.items.map((item, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-secondary)', padding: '0.85rem 1.25rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <img src={item.image || '/logo.png'} alt="" style={{ width: '48px', height: '48px', objectFit: 'contain', background: 'var(--bg-primary)', borderRadius: '6px', border: '1px solid var(--border-color)' }} />
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{lang === 'bn' && item.nameBn ? item.nameBn : item.name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {t('quantity')}: {item.quantity} × {formatCurrency(item.price)}
                      </div>
                    </div>
                  </div>
                  <div style={{ fontWeight: 800, color: 'var(--primary)' }}>
                    {formatCurrency(item.quantity * item.price)}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted)' }}>{t('total')}:</span>
              <span style={{ fontSize: '1.4rem', fontWeight: 900, color: 'var(--primary)' }}>{formatCurrency(order.total)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
