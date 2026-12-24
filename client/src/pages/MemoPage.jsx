import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  Printer,
  Download,
  MessageCircle,
  Share2,
  Copy,
  Check,
  Globe,
  ArrowLeft,
  ShieldCheck,
  Lock,
  AlertCircle
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrency } from '../utils/currency';

export default function MemoPage() {
  const { orderId } = useParams();
  const [searchParams] = useSearchParams();
  const { lang, setLang, t } = useLanguage();

  const tokenParam = searchParams.get('token') || '';
  const phoneParam = searchParams.get('phone') || '';

  const [order, setOrder] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedImo, setCopiedImo] = useState(false);

  // Security Verification state if accessed by third-party / unknown guest
  const [requiresVerification, setRequiresVerification] = useState(false);
  const [verifyPhoneInput, setVerifyPhoneInput] = useState(phoneParam);
  const [verifyError, setVerifyError] = useState(null);

  const fetchMemo = (phoneToVerify = phoneParam) => {
    setLoading(true);
    setError(null);
    setVerifyError(null);

    const query = new URLSearchParams();
    if (tokenParam) query.set('token', tokenParam);
    if (phoneToVerify) query.set('phone', phoneToVerify);

    fetch(`/api/orders/${encodeURIComponent(orderId)}/memo?${query.toString()}`)
      .then(res => res.json())
      .then(data => {
        if (!data.success) {
          throw new Error(data.message || 'Order memo not found.');
        }

        if (data.requiresVerification) {
          setRequiresVerification(true);
        } else {
          setRequiresVerification(false);
          setOrder(data.order);
          setSettings(data.settings);
        }
      })
      .catch(err => {
        setError(err.message);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (orderId) {
      fetchMemo();
    }
  }, [orderId, tokenParam]);

  const handleVerifySubmit = (e) => {
    e.preventDefault();
    if (!verifyPhoneInput.trim()) {
      setVerifyError(lang === 'bn' ? 'দয়া করে আপনার মোবাইল নম্বরটি লিখুন।' : 'Please enter your mobile number.');
      return;
    }
    fetchMemo(verifyPhoneInput.trim());
  };

  const handlePrint = () => {
    window.print();
  };

  const generateWaShareText = () => {
    if (!order) return '';
    const storeName = settings?.storeName || 'Tech Station';
    const memoUrl = `${window.location.origin}/memo/${order.orderId}${order.memoAccessToken ? `?token=${order.memoAccessToken}` : ''}`;

    const itemsSummary = order.items
      .map((item, idx) => `  ${idx + 1}. ${lang === 'bn' && item.nameBn ? item.nameBn : item.name} (x${item.quantity}) - ${formatCurrency(item.price * item.quantity)}`)
      .join('\n');

    return `🛍️ *${storeName} – Official Order Memo*\n_Powering Your Digital World._\n\n📋 *Memo Serial:* ${order.memoSerial}\n🆔 *Order ID:* #${order.orderId}\n👤 *Customer:* ${order.customerName}\n📱 *Phone:* ${order.customerPhone}\n📍 *Delivery:* ${order.shippingAddress}, ${order.area}, ${order.district}\n\n📦 *Items:*\n${itemsSummary}\n\n💰 *Total Payable:* ${formatCurrency(order.total)} (Cash on Delivery)\n⚡ *Order Status:* ${order.status}\n\n🔗 *View Official Memo Online:*\n${memoUrl}\n\n📞 *Support Helpline:* ${settings?.supportPhone || '+880 1700-123456'}`;
  };

  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(generateWaShareText());
    let cleanPhone = (order.whatsappPhone || order.customerPhone || '').replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('01')) cleanPhone = '88' + cleanPhone;
    window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank');
  };

  const handleImoShare = () => {
    const shareText = generateWaShareText();
    if (navigator.share) {
      navigator.share({
        title: `Tech Station Memo - ${order.memoSerial}`,
        text: shareText
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(shareText);
      setCopiedImo(true);
      setTimeout(() => setCopiedImo(false), 3000);
      alert(lang === 'bn'
        ? 'অফিসিয়াল মেমোর পূর্ণ বিবরণ কপি করা হয়েছে! আপনি এটি যেকোনো ইমো চ্যাটে পেস্ট করে পাঠাতে পারেন।'
        : 'Official memo details copied to clipboard! You can paste and send directly into any IMO chat.');
    }
  };

  const handleCopyMemoLink = () => {
    const link = `${window.location.origin}/memo/${order.orderId}${order.memoAccessToken ? `?token=${order.memoAccessToken}` : ''}`;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: '6rem 1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
        <p style={{ fontSize: '1.1rem' }}>Loading official order memo...</p>
      </div>
    );
  }

  // Security verification gate for guest orders without token/phone
  if (requiresVerification) {
    return (
      <div className="container" style={{ padding: '5rem 1.5rem', minHeight: '75vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{
          background: 'var(--bg-card)',
          borderRadius: '16px',
          padding: '3rem 2rem',
          maxWidth: '520px',
          width: '100%',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--card-shadow-hover)',
          textAlign: 'center'
        }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            background: 'var(--primary-light)',
            color: 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.25rem auto'
          }}>
            <Lock size={32} />
          </div>

          <h2 style={{ fontSize: '1.6rem', color: 'var(--text-heading)', marginBottom: '0.5rem' }}>
            {t('securityVerification')}
          </h2>

          <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginBottom: '1.75rem' }}>
            {t('securityVerificationDesc')}
          </p>

          {verifyError && (
            <div className="alert alert-danger" style={{ marginBottom: '1.25rem', textAlign: 'left', fontSize: '0.85rem' }}>
              {verifyError}
            </div>
          )}

          <form onSubmit={handleVerifySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <input
              type="tel"
              className="form-input"
              placeholder="01700123456"
              value={verifyPhoneInput}
              onChange={(e) => setVerifyPhoneInput(e.target.value)}
              required
            />
            <button type="submit" className="btn btn-primary" style={{ padding: '0.8rem', fontWeight: 700 }}>
              {t('verifyAndUnlock')}
            </button>
          </form>

          <div style={{ marginTop: '1.5rem' }}>
            <Link to="/" style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              ← {t('returnToHome')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container" style={{ padding: '5rem 1.5rem', textAlign: 'center' }}>
        <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '3rem 2rem', maxWidth: '520px', margin: '0 auto', border: '1px solid var(--border-color)' }}>
          <AlertCircle size={48} color="var(--danger)" style={{ marginBottom: '1rem' }} />
          <h2 style={{ color: 'var(--text-heading)', marginBottom: '0.5rem' }}>Order Memo Not Found</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>{error || 'Unable to load invoice memo.'}</p>
          <Link to="/" className="btn btn-primary">{t('returnToHome')}</Link>
        </div>
      </div>
    );
  }

  const storeName = settings?.storeName || 'Tech Station';
  const tagline = settings?.tagline || 'Powering Your Digital World.';
  const supportPhone = settings?.supportPhone || '+880 1700-123456';
  const supportEmail = settings?.supportEmail || 'support@techstation.com';
  const storeAddress = settings?.storeAddress || 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh';

  const formattedDate = new Date(order.createdAt).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  return (
    <div className="container" style={{ padding: '2.5rem 1rem 4rem 1rem' }}>
      {/* 
        MEMO ACTION TOOLBAR (Strictly hidden during printing)
      */}
      <div className="no-print" style={{
        maxWidth: '840px',
        margin: '0 auto 1.5rem auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.85rem',
        background: 'var(--bg-card)',
        padding: '0.9rem 1.25rem',
        borderRadius: '14px',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--card-shadow)'
      }}>
        {/* Navigation & Language Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <Link
            to={`/order-success/${order.orderId}`}
            className="btn btn-outline"
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.85rem' }}
          >
            <ArrowLeft size={15} /> {lang === 'bn' ? 'অর্ডার পৃষ্ঠা' : 'Order Status'}
          </Link>

          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
            className="btn btn-secondary"
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.85rem' }}
          >
            <Globe size={15} color="var(--primary)" />
            <span>{lang === 'en' ? 'বাংলা' : 'English'}</span>
          </button>
        </div>

        {/* Print, PDF, WhatsApp, IMO & Copy Buttons */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            onClick={handlePrint}
            className="btn btn-primary"
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem', fontWeight: 700 }}
            title={t('printInvoice')}
          >
            <Printer size={16} /> {t('printInvoice')}
          </button>

          <button
            onClick={handlePrint}
            className="btn btn-secondary"
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
            title={t('downloadPdf')}
          >
            <Download size={16} /> PDF
          </button>

          <button
            onClick={handleWhatsAppShare}
            className="btn btn-accent"
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
            title={t('sendWhatsApp')}
          >
            <MessageCircle size={16} /> WhatsApp
          </button>

          <button
            onClick={handleImoShare}
            className="btn btn-outline"
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.85rem' }}
            title={t('shareImo')}
          >
            <Share2 size={16} /> {copiedImo ? <Check size={14} color="var(--success)" /> : 'IMO'}
          </button>

          <button
            onClick={handleCopyMemoLink}
            className="btn btn-outline"
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.85rem' }}
            title={t('copyInvoiceLink')}
          >
            {copiedLink ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
            <span>{copiedLink ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'লিংক' : 'Link')}</span>
          </button>
        </div>
      </div>

      {/* 
        ========================================================================
        OFFICIAL PRINTABLE ORDER MEMO CONTAINER (.memo-container & .memo-paper)
        Strictly the ONLY element rendered on the printed page
        ========================================================================
      */}
      <div className="memo-container">
        <div className="memo-paper">
          {/* 1. Header: Logo, Company Name, Tagline & Official Serial */}
          <div className="memo-header" style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            borderBottom: '2px solid #2563EB',
            paddingBottom: '1.25rem',
            marginBottom: '1.25rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <img
                src="/logo.png"
                alt="Tech Station Official"
                style={{
                  height: '56px',
                  width: '56px',
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '2px solid #2563EB',
                  boxShadow: '0 0 10px rgba(37,99,235,0.25)'
                }}
              />
              <div>
                <div style={{ fontSize: '1.75rem', fontWeight: 900, color: '#0F172A', lineHeight: 1.1, fontFamily: "'Outfit', sans-serif" }}>
                  Tech <span style={{ color: '#2563EB' }}>Station</span>
                </div>
                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#2563EB', letterSpacing: '0.75px', textTransform: 'uppercase', marginTop: '2px' }}>
                  {tagline}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '3px' }}>
                  {storeAddress}
                </div>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{
                display: 'inline-block',
                background: '#0F172A',
                color: '#FFFFFF',
                padding: '0.35rem 0.75rem',
                borderRadius: '6px',
                fontWeight: 800,
                fontSize: '0.82rem',
                letterSpacing: '0.5px',
                marginBottom: '0.35rem'
              }}>
                {t('invoiceMemo')}
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#2563EB' }}>
                {t('memoSerial')}: {order.memoSerial}
              </div>
              <div style={{ fontSize: '0.85rem', color: '#334155', fontWeight: 700 }}>
                {t('orderId')}: #{order.orderId}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>
                {t('orderDate')}: {formattedDate}
              </div>
            </div>
          </div>

          {/* 2. Customer & Delivery Information Grid */}
          <div className="memo-info-box" style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '1.25rem',
            background: '#F8FAFC',
            padding: '1rem 1.25rem',
            borderRadius: '8px',
            border: '1px solid #E2E8F0',
            marginBottom: '1.25rem',
            fontSize: '0.86rem'
          }}>
            {/* Customer Contact */}
            <div>
              <div style={{ fontWeight: 800, textTransform: 'uppercase', color: '#64748B', fontSize: '0.72rem', letterSpacing: '0.5px', marginBottom: '0.35rem' }}>
                {t('customerInfo')}
              </div>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A', marginBottom: '0.2rem' }}>
                {order.customerName}
              </div>
              <div style={{ color: '#334155' }}>
                📞 {lang === 'bn' ? 'মোবাইল' : 'Phone'}: <strong>{order.customerPhone}</strong>
              </div>
              <div style={{ color: '#334155' }}>
                💬 {lang === 'bn' ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}: <strong>{order.whatsappPhone || order.customerPhone}</strong>
              </div>
              {order.imoPhone && (
                <div style={{ color: '#334155' }}>
                  📱 {lang === 'bn' ? 'ইমো' : 'IMO'}: <strong>{order.imoPhone}</strong>
                </div>
              )}
            </div>

            {/* Delivery Address */}
            <div>
              <div style={{ fontWeight: 800, textTransform: 'uppercase', color: '#64748B', fontSize: '0.72rem', letterSpacing: '0.5px', marginBottom: '0.35rem' }}>
                {t('deliveryDetails')}
              </div>
              <div style={{ color: '#0F172A', fontWeight: 600, marginBottom: '0.2rem' }}>
                {order.shippingAddress}
              </div>
              <div style={{ color: '#334155' }}>
                {order.area}, {order.district}
              </div>
              {order.deliveryInstructions && (
                <div style={{ color: '#64748B', fontSize: '0.78rem', marginTop: '4px', fontStyle: 'italic', background: '#FFFFFF', padding: '3px 6px', borderRadius: '4px', border: '1px solid #E2E8F0' }}>
                  Note: "{order.deliveryInstructions}"
                </div>
              )}
              <div style={{ marginTop: '6px' }}>
                <span style={{ display: 'inline-block', padding: '0.15rem 0.5rem', borderRadius: '4px', background: '#E0F2FE', color: '#0369A1', fontWeight: 700, fontSize: '0.75rem' }}>
                  {t('paymentMethod')}: {order.paymentMethod}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Ordered Products Table */}
          <div style={{ overflowX: 'auto', marginBottom: '1.25rem' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
              <thead>
                <tr style={{ background: '#0F172A', color: '#FFFFFF' }}>
                  <th style={{ padding: '0.65rem 0.85rem', borderTopLeftRadius: '6px' }}>#</th>
                  <th style={{ padding: '0.65rem 0.85rem' }}>{t('sku')}</th>
                  <th style={{ padding: '0.65rem 0.85rem' }}>{t('products')}</th>
                  <th style={{ padding: '0.65rem 0.85rem', textAlign: 'center' }}>{t('quantity')}</th>
                  <th style={{ padding: '0.65rem 0.85rem', textAlign: 'right' }}>{t('unitPrice')}</th>
                  <th style={{ padding: '0.65rem 0.85rem', textAlign: 'right', borderTopRightRadius: '6px' }}>{t('total')}</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item, idx) => {
                  const displayName = (lang === 'bn' && item.nameBn) ? item.nameBn : item.name;
                  const itemTotal = item.price * item.quantity;
                  return (
                    <tr key={idx} style={{ borderBottom: '1px solid #E2E8F0', background: idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC' }}>
                      <td style={{ padding: '0.6rem 0.85rem', color: '#64748B' }}>{idx + 1}</td>
                      <td style={{ padding: '0.6rem 0.85rem', fontFamily: 'monospace', fontWeight: 600, color: '#475569' }}>
                        {item.sku || 'BGC-TECH'}
                      </td>
                      <td style={{ padding: '0.6rem 0.85rem', fontWeight: 600, color: '#0F172A' }}>
                        {displayName}
                      </td>
                      <td style={{ padding: '0.6rem 0.85rem', textAlign: 'center', fontWeight: 700 }}>
                        {item.quantity}
                      </td>
                      <td style={{ padding: '0.6rem 0.85rem', textAlign: 'right', color: '#334155' }}>
                        {formatCurrency(item.price)}
                      </td>
                      <td style={{ padding: '0.6rem 0.85rem', textAlign: 'right', fontWeight: 700, color: '#0F172A' }}>
                        {formatCurrency(itemTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 4. Financial Calculation Summary Breakdown */}
          <div className="memo-summary-box" style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1.5rem' }}>
            <div style={{ width: '100%', maxWidth: '320px', background: '#F8FAFC', padding: '1rem 1.15rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', marginBottom: '0.35rem', fontSize: '0.88rem' }}>
                <span>{t('subtotal')}:</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', marginBottom: '0.35rem', fontSize: '0.88rem' }}>
                <span>{t('shippingFee')}:</span>
                <span>{order.shippingFee === 0 ? t('freeShipping') : formatCurrency(order.shippingFee)}</span>
              </div>
              {order.discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16A34A', marginBottom: '0.35rem', fontSize: '0.88rem' }}>
                  <span>{t('discount')}:</span>
                  <span>-{formatCurrency(order.discount)}</span>
                </div>
              )}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                borderTop: '2px dashed #CBD5E1',
                paddingTop: '0.5rem',
                marginTop: '0.35rem',
                fontSize: '1.15rem',
                fontWeight: 900,
                color: '#0F172A'
              }}>
                <span>{t('grandTotal')}:</span>
                <span style={{ color: '#2563EB' }}>{formatCurrency(order.total)}</span>
              </div>
              <div style={{ marginTop: '0.4rem', textAlign: 'right', fontSize: '0.76rem', color: '#64748B' }}>
                {t('paymentStatus')}: <strong>{order.paymentStatus || 'Unpaid (COD)'}</strong> | {t('orderStatus')}: <strong>{order.status}</strong>
              </div>
            </div>
          </div>

          {/* 5. Footer: Support Contact & Official Stamp */}
          <div className="memo-footer-box" style={{
            borderTop: '1px solid #E2E8F0',
            paddingTop: '1rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            fontSize: '0.78rem',
            color: '#64748B'
          }}>
            <div>
              <div style={{ fontWeight: 700, color: '#0F172A', marginBottom: '2px' }}>
                {storeName} {t('supportContact')}:
              </div>
              <div>📞 Helpline: {supportPhone} | ✉️ {supportEmail}</div>
              <div>🌐 https://tech-station-gdk9xsp12-bongo-card1.vercel.app | Official Warranty Included</div>
            </div>

            <div style={{ textAlign: 'center', borderTop: '1px solid #94A3B8', width: '160px', paddingTop: '4px' }}>
              <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.72rem' }}>
                {t('authorizedSignature')}
              </div>
              <div style={{ fontSize: '0.68rem', color: '#94A3B8' }}>
                Tech Station Systems Verified
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

