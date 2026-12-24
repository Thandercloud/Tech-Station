import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Trash2, ArrowRight, ArrowLeft, ShieldCheck } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrency } from '../utils/currency';

export default function CartPage() {
  const { cartItems, updateQuantity, removeFromCart, subtotal, totalItems } = useCart();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();

  const [settings, setSettings] = useState(null);

  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.settings) setSettings(data.settings);
      })
      .catch(() => {});
  }, []);

  const standardShipping = settings?.insideDhakaShippingFee ?? 60;
  const freeThreshold = settings?.freeShippingThreshold ?? 5000;
  const shippingFee = subtotal >= freeThreshold || totalItems === 0 ? 0 : standardShipping;
  const grandTotal = subtotal + shippingFee;

  if (cartItems.length === 0) {
    return (
      <div className="container" style={{ padding: '5rem 1.5rem', textAlign: 'center' }}>
        <div style={{
          background: 'var(--bg-card)',
          borderRadius: '16px',
          padding: '4rem 2rem',
          border: '1px solid var(--border-color)',
          maxWidth: '580px',
          margin: '0 auto',
          boxShadow: 'var(--card-shadow)'
        }}>
          <ShoppingBag size={56} color="var(--primary)" style={{ marginBottom: '1.25rem' }} />
          <h2 style={{ fontSize: '1.8rem', color: 'var(--text-heading)', marginBottom: '0.75rem' }}>{t('cartEmpty')}</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>
            {t('cartEmptySub')}
          </p>
          <Link to="/products" className="btn btn-primary" style={{ padding: '0.85rem 1.75rem', fontWeight: 700 }}>
            {t('continueShopping')} <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: '2.5rem 1.5rem', minHeight: '80vh' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '2.2rem', color: 'var(--text-heading)' }}>{t('cart')} ({totalItems})</h1>
        <Link to="/products" style={{ color: 'var(--primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <ArrowLeft size={16} /> {t('continueShopping')}
        </Link>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '2rem' }}>
        {/* Cart Items List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {cartItems.map((item) => {
            const displayName = (lang === 'bn' && item.nameBn) ? item.nameBn : item.name;
            return (
              <div
                key={item.product}
                className="cart-item-row"
                style={{
                  background: 'var(--bg-card)',
                  borderRadius: '12px',
                  border: '1px solid var(--border-color)',
                  padding: '1.25rem',
                  display: 'grid',
                  gridTemplateColumns: '90px 1fr auto',
                  gap: '1.25rem',
                  alignItems: 'center',
                  boxShadow: 'var(--card-shadow)'
                }}
              >
                {/* Product Image */}
                <div style={{ width: '90px', height: '90px', background: 'var(--bg-secondary)', borderRadius: '8px', padding: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border-color)' }}>
                  <img src={item.image || '/logo.png'} alt={displayName} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                </div>

                {/* Product Info */}
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--secondary)', textTransform: 'uppercase' }}>{item.brand}</div>
                  <Link to={`/products/${item.product}`} style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-heading)', display: 'block', marginBottom: '0.3rem' }}>
                    {displayName}
                  </Link>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    {t('unitPrice')}: <strong style={{ color: 'var(--primary)' }}>{formatCurrency(item.price)}</strong>
                    {item.quantity >= item.stock && (
                      <span style={{ color: 'var(--danger)', marginLeft: '0.75rem', fontWeight: 600, fontSize: '0.75rem' }}>
                        (Max stock {item.stock})
                      </span>
                    )}
                  </div>
                </div>

                {/* Controls & Total */}
                <div className="cart-item-actions" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.75rem' }}>
                  <span style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-heading)' }}>
                    {formatCurrency(item.price * item.quantity)}
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: '6px', background: 'var(--bg-secondary)' }}>
                      <button
                        onClick={() => updateQuantity(item.product, item.quantity - 1)}
                        style={{ padding: '0.35rem 0.75rem', background: 'transparent', border: 'none', color: 'var(--text-main)', cursor: 'pointer', fontWeight: 700 }}
                      >
                        -
                      </button>
                      <span style={{ padding: '0.35rem 0.75rem', fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-heading)' }}>{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.product, item.quantity + 1)}
                        style={{ padding: '0.35rem 0.75rem', background: 'transparent', border: 'none', color: 'var(--text-main)', cursor: 'pointer', fontWeight: 700 }}
                        disabled={item.quantity >= item.stock}
                      >
                        +
                      </button>
                    </div>

                    <button
                      onClick={() => removeFromCart(item.product)}
                      style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '0.35rem' }}
                      title="Remove Item"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Cart Total Summary */}
        <div>
          <div style={{
            background: 'var(--bg-card)',
            borderRadius: '16px',
            border: '1px solid var(--border-color)',
            padding: '1.75rem',
            position: 'sticky',
            top: '100px',
            boxShadow: 'var(--card-shadow)'
          }}>
            <h3 style={{ fontSize: '1.25rem', color: 'var(--text-heading)', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-color)' }}>
              {t('orderSummary')}
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.95rem', marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
                <span>{t('subtotal')}</span>
                <span style={{ color: 'var(--text-heading)', fontWeight: 600 }}>{formatCurrency(subtotal)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
                <span>{t('shippingFee')}</span>
                <span>{shippingFee === 0 ? <strong style={{ color: 'var(--success)' }}>{t('freeShipping')}</strong> : formatCurrency(shippingFee)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.35rem', fontWeight: 900, color: 'var(--text-heading)', paddingTop: '0.75rem', borderTop: '1px dashed var(--border-color)' }}>
                <span>{t('total')}</span>
                <span style={{ color: 'var(--primary)' }}>{formatCurrency(grandTotal)}</span>
              </div>
            </div>

            <button
              onClick={() => navigate('/checkout')}
              className="btn btn-primary"
              style={{ width: '100%', padding: '0.85rem 1rem', fontSize: '1.05rem', fontWeight: 800, marginBottom: '1rem' }}
            >
              {t('checkout')} <ArrowRight size={18} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              <ShieldCheck size={16} color="var(--primary)" />
              Cash on Delivery (COD) available
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
