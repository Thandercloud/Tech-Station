import React, { useEffect, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  ShoppingBag,
  Home,
  ShieldCheck,
  Copy,
  Check,
  Download,
  Edit3,
  X,
  Phone,
  MessageCircle,
  AlertCircle
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrency } from '../utils/currency';
import { isValidBDPhone, isValidImoPhone, normalizeBDPhone } from '../utils/phoneValidator';

export default function OrderSuccessPage() {
  const { orderId } = useParams();
  const location = useLocation();
  const { t, lang } = useLanguage();

  const [order, setOrder] = useState(location.state?.order || null);
  const [loading, setLoading] = useState(!location.state?.order);
  const [copiedId, setCopiedId] = useState(false);

  // Contact Edit Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editPrimary, setEditPrimary] = useState('');
  const [editWhatsapp, setEditWhatsapp] = useState('');
  const [editImo, setEditImo] = useState('');
  const [editSameAsPrimary, setEditSameAsPrimary] = useState(true);
  const [editSaving, setEditSaving] = useState(false);
  const [editMsg, setEditMsg] = useState(null);
  const [editErr, setEditErr] = useState(null);

  useEffect(() => {
    // If order wasn't passed via location state, fetch confirmation summary from backend
    if (!order && orderId) {
      setLoading(true);
      fetch(`/api/orders/${encodeURIComponent(orderId)}/confirmation`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.order) {
            setOrder(data.order);
            setEditPrimary(data.order.customerPhone || '');
            setEditWhatsapp(data.order.whatsappPhone || data.order.customerPhone || '');
          }
        })
        .catch(err => console.error('Failed to load order confirmation:', err))
        .finally(() => setLoading(false));
    } else if (order) {
      setEditPrimary(order.customerPhone || '');
      setEditWhatsapp(order.whatsappPhone || order.customerPhone || '');
    }
  }, [orderId, order]);

  const handleCopyOrderId = () => {
    if (!order) return;
    navigator.clipboard.writeText(order.orderId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2500);
  };

  const handleSaveContact = async (e) => {
    e.preventDefault();
    setEditErr(null);
    setEditMsg(null);

    const normPrimary = normalizeBDPhone(editPrimary);
    if (!normPrimary || !isValidBDPhone(normPrimary)) {
      setEditErr(lang === 'bn' ? 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।' : 'Please enter a valid 11-digit mobile number.');
      return;
    }

    let normWa = normPrimary;
    if (!editSameAsPrimary) {
      normWa = normalizeBDPhone(editWhatsapp);
      if (!normWa || !isValidBDPhone(normWa)) {
        setEditErr(lang === 'bn' ? 'সঠিক ১১ ডিজিটের হোয়াটসঅ্যাপ নম্বর দিন।' : 'Please enter a valid 11-digit WhatsApp number.');
        return;
      }
    }

    if (editImo.trim() && !isValidImoPhone(editImo)) {
      setEditErr(lang === 'bn' ? 'আইএমও নম্বর সঠিক নয়।' : 'Invalid IMO number format.');
      return;
    }

    setEditSaving(true);
    try {
      const res = await fetch('/api/orders/customer-contact', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderIdentifier: order.orderId,
          token: order.memoAccessToken,
          currentPhone: order.customerPhone,
          primaryPhone: normPrimary,
          whatsappPhone: normWa,
          imoPhone: editImo.trim(),
          isPrimarySameAsWhatsapp: editSameAsPrimary
        })
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Failed to update contact info');

      setOrder(prev => ({
        ...prev,
        customerPhone: normPrimary,
        whatsappPhone: normWa
      }));
      setEditMsg(lang === 'bn' ? 'যোগাযোগের তথ্য সফলভাবে আপডেট হয়েছে!' : 'Contact information updated successfully!');
      setTimeout(() => setShowEditModal(false), 1500);
    } catch (err) {
      setEditErr(err.message);
    } finally {
      setEditSaving(false);
    }
  };

  const currentOrderId = order?.orderId || orderId || '';
  const memoUrl = order
    ? `/memo/${encodeURIComponent(order.orderId)}${order.memoAccessToken ? `?token=${order.memoAccessToken}` : ''}${order.customerPhone ? `&phone=${encodeURIComponent(order.customerPhone)}` : ''}`
    : `/memo/${encodeURIComponent(orderId || '')}`;

  const pdfDownloadUrl = order
    ? `/api/orders/${encodeURIComponent(order.orderId)}/pdf${order.memoAccessToken ? `?token=${order.memoAccessToken}` : ''}${order.customerPhone ? `&phone=${encodeURIComponent(order.customerPhone)}` : ''}`
    : `/api/orders/${encodeURIComponent(currentOrderId)}/pdf`;

  return (
    <div className="container" style={{
      minHeight: 'calc(100vh - 180px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2.5rem 1rem'
    }}>
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '20px',
        padding: '3rem 2.25rem',
        maxWidth: '680px',
        width: '100%',
        textAlign: 'center',
        boxShadow: 'var(--card-shadow-hover)',
        position: 'relative'
      }}>
        {/* Brand Header Icon */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.65rem', marginBottom: '1.5rem' }}>
          <img
            src="/logo.png"
            alt="Tech Station"
            style={{ width: '48px', height: '48px', borderRadius: '50%', border: '2px solid var(--primary)', objectFit: 'cover' }}
          />
          <span style={{ fontSize: '1.45rem', fontWeight: 900, fontFamily: "'Outfit', sans-serif", color: 'var(--text-heading)' }}>
            Tech <span style={{ color: 'var(--primary)' }}>Station</span>
          </span>
        </div>

        {/* Green Animated Success Checkmark */}
        <div style={{
          width: '76px',
          height: '76px',
          borderRadius: '50%',
          background: 'var(--success-bg)',
          color: 'var(--success)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 1.25rem auto',
          boxShadow: '0 0 24px rgba(22, 163, 74, 0.25)'
        }}>
          <CheckCircle2 size={46} strokeWidth={2.5} />
        </div>

        {/* Badge & Heading */}
        <div style={{ marginBottom: '0.5rem' }}>
          <span className="badge badge-in-stock" style={{ fontSize: '0.8rem', padding: '0.35rem 0.85rem', letterSpacing: '0.75px' }}>
            {t('orderConfirmed')}
          </span>
        </div>

        <h1 style={{
          fontSize: 'clamp(1.75rem, 4vw, 2.3rem)',
          color: 'var(--text-heading)',
          fontWeight: 800,
          marginBottom: '0.6rem',
          lineHeight: 1.2
        }}>
          {t('thankYouOrder')}
        </h1>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.98rem', maxWidth: '520px', margin: '0 auto 1.75rem auto', lineHeight: 1.6 }}>
          {lang === 'bn'
            ? 'আপনার অর্ডারটি সফলভাবে গৃহীত হয়েছে! অফিশিয়াল মেমো এবং ইনভয়েস প্রস্তুত করা হয়েছে।'
            : 'Your order has been placed successfully! The official invoice memo has been generated.'}
        </p>

        {/* Order Identifier Summary Pill Box */}
        <div style={{
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: '14px',
          padding: '1.25rem 1.5rem',
          marginBottom: '1.5rem',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: '1rem',
          textAlign: 'left'
        }}>
          <div>
            <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.5px' }}>
              {t('orderId')}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '2px' }}>
              <span style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary)', fontFamily: 'monospace' }}>
                #{order ? order.orderId : (orderId || '...')}
              </span>
              <button
                type="button"
                onClick={handleCopyOrderId}
                title="Copy Order ID"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px' }}
              >
                {copiedId ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
              </button>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.5px' }}>
              {t('memoSerial')}
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--secondary)', fontFamily: 'monospace', marginTop: '2px' }}>
              {order ? order.memoSerial : (orderId ? `TS-${new Date().getFullYear()}-...` : '...')}
            </div>
          </div>

          {order?.total !== undefined && (
            <div>
              <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.5px' }}>
                {t('grandTotal')}
              </div>
              <div style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--text-heading)', marginTop: '2px' }}>
                {formatCurrency(order.total)}
              </div>
            </div>
          )}
        </div>

        {/* Micro Cash on Delivery Assurance */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.5rem',
          background: 'var(--primary-light)',
          color: 'var(--primary)',
          padding: '0.65rem 1rem',
          borderRadius: '10px',
          fontSize: '0.86rem',
          fontWeight: 600,
          marginBottom: '1.5rem'
        }}>
          <ShieldCheck size={18} style={{ flexShrink: 0 }} />
          <span>{t('codNoticeShort')}</span>
        </div>

        {/* Contact info snippet + Edit contact action */}
        {order?.customerPhone && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            padding: '0.75rem 1rem',
            marginBottom: '1.75rem',
            fontSize: '0.86rem',
            color: 'var(--text-heading)',
            flexWrap: 'wrap',
            gap: '0.5rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Phone size={16} color="var(--primary)" />
              <span>Contact: <strong>{order.customerPhone}</strong></span>
              {order.whatsappPhone && <span style={{ color: 'var(--text-muted)' }}>• WA: {order.whatsappPhone}</span>}
            </div>
            <button
              type="button"
              onClick={() => setShowEditModal(true)}
              style={{
                background: 'none',
                border: '1px solid var(--border-color)',
                borderRadius: '6px',
                padding: '0.3rem 0.65rem',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: 'var(--text-heading)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
            >
              <Edit3 size={13} /> {lang === 'bn' ? 'নম্বর পরিবর্তন' : 'Edit Contact'}
            </button>
          </div>
        )}

        {/* Primary Action Buttons */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem', marginBottom: '1.25rem' }}>
          <Link
            to={memoUrl}
            className="btn btn-primary"
            style={{ padding: '0.85rem 1.25rem', fontSize: '0.98rem', fontWeight: 800 }}
          >
            <FileText size={18} /> {t('viewMemo')}
          </Link>

          <a
            href={pdfDownloadUrl}
            download
            className="btn btn-secondary"
            style={{ padding: '0.85rem 1.25rem', fontSize: '0.95rem', fontWeight: 700 }}
          >
            <Download size={17} /> {lang === 'bn' ? 'পিডিএফ ডাউনলোড' : 'Download PDF Memo'}
          </a>
        </div>

        {/* Secondary Navigation */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <Link
            to="/products"
            className="btn btn-outline"
            style={{ padding: '0.65rem 1.25rem', fontSize: '0.9rem' }}
          >
            <ShoppingBag size={15} /> {t('continueShopping')}
          </Link>

          <Link
            to="/"
            className="btn btn-outline"
            style={{ padding: '0.65rem 1.25rem', fontSize: '0.9rem' }}
          >
            <Home size={15} /> {t('returnToHome')}
          </Link>
        </div>
      </div>

      {/* Customer Contact Edit Modal */}
      {showEditModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1rem'
        }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '16px',
            padding: '2rem',
            maxWidth: '460px',
            width: '100%',
            boxShadow: 'var(--card-shadow-hover)',
            position: 'relative'
          }}>
            <button
              onClick={() => setShowEditModal(false)}
              style={{ position: 'absolute', top: '1.25rem', right: '1.25rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
            >
              <X size={20} />
            </button>

            <h3 style={{ fontSize: '1.2rem', color: 'var(--text-heading)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Edit3 size={18} color="var(--primary)" /> {lang === 'bn' ? 'যোগাযোগের নম্বর পরিবর্তন' : 'Update Contact Details'}
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
              {lang === 'bn'
                ? 'ডেলিভারি বা হোয়াটসঅ্যাপ মেমোর জন্য সঠিক নম্বর দিন।'
                : 'Update your phone, WhatsApp, or IMO for delivery and PDF memo dispatch.'}
            </p>

            {editErr && (
              <div className="alert alert-danger" style={{ fontSize: '0.82rem', padding: '0.5rem 0.75rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <AlertCircle size={15} /> {editErr}
              </div>
            )}

            {editMsg && (
              <div className="alert alert-success" style={{ fontSize: '0.82rem', padding: '0.5rem 0.75rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Check size={15} /> {editMsg}
              </div>
            )}

            <form onSubmit={handleSaveContact} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                  {lang === 'bn' ? 'নতুন প্রধান মোবাইল নম্বর' : 'New Primary Mobile'} *
                </label>
                <input
                  type="tel"
                  className="form-input"
                  value={editPrimary}
                  onChange={(e) => setEditPrimary(e.target.value)}
                  placeholder="01712345678"
                  required
                />
              </div>

              <div>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={editSameAsPrimary}
                    onChange={(e) => setEditSameAsPrimary(e.target.checked)}
                  />
                  {lang === 'bn' ? 'প্রধান নম্বরটিই হোয়াটসঅ্যাপ নম্বর' : 'Primary number is also WhatsApp'}
                </label>

                {!editSameAsPrimary && (
                  <input
                    type="tel"
                    className="form-input"
                    value={editWhatsapp}
                    onChange={(e) => setEditWhatsapp(e.target.value)}
                    placeholder="WhatsApp Number (01812345678)"
                    required={!editSameAsPrimary}
                  />
                )}
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                  IMO Number (Optional)
                </label>
                <input
                  type="tel"
                  className="form-input"
                  value={editImo}
                  onChange={(e) => setEditImo(e.target.value)}
                  placeholder="01712345678"
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="btn btn-outline"
                  style={{ flex: 1, padding: '0.65rem' }}
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="btn btn-primary"
                  style={{ flex: 1, padding: '0.65rem', fontWeight: 700 }}
                >
                  {editSaving ? 'Saving...' : (lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Details')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
