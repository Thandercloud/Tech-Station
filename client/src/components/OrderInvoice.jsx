import React, { useState } from 'react';
import { Printer, Download, MessageCircle, Share2, Copy, Check, Globe } from 'lucide-react';
import { formatCurrency } from '../utils/currency';
import { translations } from '../utils/translations';

export default function OrderInvoice({ order, settings, defaultLang = 'en' }) {
  const [lang, setLang] = useState(defaultLang);
  const [copied, setCopied] = useState(false);
  const t = (key) => translations[lang][key] || key;

  if (!order) return null;

  const storeName = settings?.storeName || 'Tech Station';
  const tagline = settings?.tagline || 'Powering Your Digital World.';
  const supportPhone = settings?.supportPhone || '+880 1700-123456';
  const supportEmail = settings?.supportEmail || 'support@techstation.com';
  const storeAddress = settings?.storeAddress || 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh';

  const handlePrint = () => {
    window.print();
  };

  const generateWaText = () => {
    const itemsList = order.items.map((i, idx) => `${idx + 1}. ${i.name} (x${i.quantity}) - ${formatCurrency(i.price * i.quantity)}`).join('\n');
    return `🛍️ *${storeName} Official Order Memo*\n_${tagline}_\n\n📋 *Memo Serial:* ${order.memoSerial}\n🆔 *Order ID:* ${order.orderId}\n👤 *Customer:* ${order.customerName} (${order.customerPhone})\n📍 *Address:* ${order.shippingAddress}, ${order.area}, ${order.district}\n\n📦 *Items:*\n${itemsList}\n\n💰 *Total Payable:* ${formatCurrency(order.total)}\n💳 *Payment Method:* ${order.paymentMethod}\n⚡ *Status:* ${order.status}\n\n📞 Support: ${supportPhone}`;
  };

  const handleWhatsApp = () => {
    const text = encodeURIComponent(generateWaText());
    let cleanPhone = (order.whatsappPhone || order.customerPhone || '').replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('01')) cleanPhone = '88' + cleanPhone;
    window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank');
  };

  const handleCopyLink = () => {
    const memoUrl = `${window.location.origin}/memo/${encodeURIComponent(order.orderId)}${order.memoAccessToken ? `?token=${order.memoAccessToken}` : ''}`;
    navigator.clipboard.writeText(memoUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleImoShare = () => {
    // Copy memo text for IMO or open web share
    if (navigator.share) {
      navigator.share({
        title: `${storeName} Memo - ${order.memoSerial}`,
        text: generateWaText()
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(generateWaText());
      alert(lang === 'bn' ? 'অর্ডার মেমোর বিবরণ কপি করা হয়েছে। ইমোতে পেস্ট করুন।' : 'Memo details copied! You can paste it into IMO.');
    }
  };

  const formattedDate = new Date(order.createdAt).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  return (
    <div className="memo-container">
      {/* Action Toolbar (Hidden during print) */}
      <div className="no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem', background: '#111827', padding: '0.85rem 1.25rem', borderRadius: '12px', border: '1px solid #1f293d' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Globe size={18} color="#2563eb" />
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
            className="btn btn-outline"
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', color: '#ffffff' }}
          >
            {lang === 'en' ? 'বাংলা সংস্করণ দেখুন' : 'Switch to English'}
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button onClick={handlePrint} className="btn btn-secondary" style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}>
            <Printer size={16} /> {t('printInvoice')}
          </button>
          <button onClick={handlePrint} className="btn btn-primary" style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}>
            <Download size={16} /> {t('downloadPdf')}
          </button>
          <button onClick={handleWhatsApp} className="btn btn-accent" style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}>
            <MessageCircle size={16} /> {t('sendWhatsApp')}
          </button>
          <button onClick={handleImoShare} className="btn btn-outline" style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }} title={t('shareImo')}>
            <Share2 size={16} /> {t('shareImo')}
          </button>
          <button onClick={handleCopyLink} className="btn btn-outline" style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}>
            {copied ? <Check size={16} color="#10b981" /> : <Copy size={16} />}
            {copied ? t('copiedToClipboard') : t('copyInvoiceLink')}
          </button>
        </div>
      </div>

      {/* Official Invoice Sheet (Clean, High-Contrast, Printable A4 Document) */}
      <div
        className="invoice-paper memo-paper"
        style={{
          background: '#ffffff',
          color: '#0f172a',
          padding: '2.5rem',
          borderRadius: '12px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.15)',
          border: '1px solid #e2e8f0',
          position: 'relative'
        }}
      >
        {/* Header: Logo, Company Name, Tagline & Memo Serial */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #2563eb', paddingBottom: '1.5rem', marginBottom: '1.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <img
              src="/logo.png"
              alt="Tech Station Official Logo"
              style={{ height: '64px', width: '64px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #2563eb' }}
            />
            <div>
              <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#0f172a', lineHeight: 1.1, fontFamily: "'Outfit', sans-serif" }}>
                Tech <span style={{ color: '#2563eb' }}>Station</span>
              </div>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#2563eb', letterSpacing: '1px', textTransform: 'uppercase', marginTop: '2px' }}>
                {tagline}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '4px' }}>
                {storeAddress}
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ display: 'inline-block', background: '#0f172a', color: '#ffffff', padding: '0.4rem 0.85rem', borderRadius: '6px', fontWeight: 800, fontSize: '0.85rem', letterSpacing: '0.5px', marginBottom: '0.4rem' }}>
              {t('invoiceMemo')}
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#2563eb' }}>
              {t('memoSerial')}: {order.memoSerial}
            </div>
            <div style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 600 }}>
              {t('orderId')}: <strong>#{order.orderId}</strong>
            </div>
            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
              {t('orderDate')}: {formattedDate}
            </div>
          </div>
        </div>

        {/* Customer & Delivery Information Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', background: '#f8fafc', padding: '1.25rem', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '1.75rem', fontSize: '0.88rem' }}>
          <div>
            <div style={{ fontWeight: 800, textTransform: 'uppercase', color: '#64748b', fontSize: '0.75rem', letterSpacing: '0.5px', marginBottom: '0.4rem' }}>
              {t('customerInfo')}
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.2rem' }}>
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
            <div style={{ color: '#64748b', fontSize: '0.8rem', marginTop: '4px' }}>
              {t('preferredContactMethod')}: <strong>{order.preferredContactMethod || 'WhatsApp'}</strong>
            </div>
          </div>

          <div>
            <div style={{ fontWeight: 800, textTransform: 'uppercase', color: '#64748b', fontSize: '0.75rem', letterSpacing: '0.5px', marginBottom: '0.4rem' }}>
              {t('deliveryDetails')}
            </div>
            <div style={{ color: '#0f172a', fontWeight: 600, marginBottom: '0.25rem' }}>
              {order.shippingAddress}
            </div>
            <div style={{ color: '#334155' }}>
              {order.area}, {order.district}
            </div>
            {order.deliveryInstructions && (
              <div style={{ color: '#64748b', fontSize: '0.8rem', marginTop: '6px', fontStyle: 'italic', background: '#ffffff', padding: '4px 8px', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                Note: "{order.deliveryInstructions}"
              </div>
            )}
            <div style={{ marginTop: '6px' }}>
              <span style={{ display: 'inline-block', padding: '0.2rem 0.6rem', borderRadius: '4px', background: '#e0f2fe', color: '#0369a1', fontWeight: 700, fontSize: '0.78rem' }}>
                {t('paymentMethod')}: {order.paymentMethod}
              </span>
            </div>
          </div>
        </div>

        {/* Ordered Products Table */}
        <div style={{ overflowX: 'auto', marginBottom: '1.5rem' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ background: '#0f172a', color: '#ffffff' }}>
                <th style={{ padding: '0.75rem 1rem', borderTopLeftRadius: '6px' }}>#</th>
                <th style={{ padding: '0.75rem 1rem' }}>{t('sku')}</th>
                <th style={{ padding: '0.75rem 1rem' }}>{t('products')}</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>{t('quantity')}</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>{t('unitPrice')}</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right', borderTopRightRadius: '6px' }}>{t('total')}</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item, idx) => {
                const displayName = (lang === 'bn' && item.nameBn) ? item.nameBn : item.name;
                const itemTotal = item.price * item.quantity;
                return (
                  <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0', background: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                    <td style={{ padding: '0.75rem 1rem', color: '#64748b' }}>{idx + 1}</td>
                    <td style={{ padding: '0.75rem 1rem', fontFamily: 'monospace', fontWeight: 600, color: '#475569' }}>
                      {item.sku || 'BGC-GEN'}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', fontWeight: 600, color: '#0f172a' }}>
                      {displayName}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', textAlign: 'center', fontWeight: 700 }}>
                      {item.quantity}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', textAlign: 'right', color: '#334155' }}>
                      {formatCurrency(item.price)}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>
                      {formatCurrency(itemTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Financial Calculation Breakdown */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '2rem' }}>
          <div style={{ width: '100%', maxWidth: '340px', background: '#f8fafc', padding: '1.25rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
              <span>{t('subtotal')}:</span>
              <span>{formatCurrency(order.subtotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
              <span>{t('shippingFee')}:</span>
              <span>{order.shippingFee === 0 ? t('freeShipping') : formatCurrency(order.shippingFee)}</span>
            </div>
            {order.discount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16a34a', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
                <span>{t('discount')}:</span>
                <span>-{formatCurrency(order.discount)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px dashed #cbd5e1', paddingTop: '0.6rem', marginTop: '0.4rem', fontSize: '1.2rem', fontWeight: 900, color: '#0f172a' }}>
              <span>{t('grandTotal')}:</span>
              <span style={{ color: '#2563eb' }}>{formatCurrency(order.total)}</span>
            </div>
            <div style={{ marginTop: '0.5rem', textAlign: 'right', fontSize: '0.78rem', color: '#64748b' }}>
              {t('paymentStatus')}: <strong>{order.paymentStatus || 'Unpaid (COD)'}</strong>
            </div>
          </div>
        </div>

        {/* Footer: Official Stamp & Customer Support Notice */}
        <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontSize: '0.8rem', color: '#64748b' }}>
          <div>
            <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '2px' }}>
              {storeName} {t('supportContact')}:
            </div>
            <div>📞 Helpline: {supportPhone} | ✉️ {supportEmail}</div>
            <div>🌐 https://tech-station-gdk9xsp12-bongo-card1.vercel.app | Official Warranty Included</div>
          </div>

          <div style={{ textAlign: 'center', borderTop: '1px solid #94a3b8', width: '180px', paddingTop: '4px' }}>
            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.75rem' }}>
              {t('authorizedSignature')}
            </div>
            <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
              Tech Station Systems Verified
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

