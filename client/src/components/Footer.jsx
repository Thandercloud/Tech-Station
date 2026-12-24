import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Truck, RotateCcw, Headset, Phone, Mail, MapPin } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="site-footer" style={{
      backgroundColor: 'var(--bg-secondary)',
      borderTop: '1px solid var(--border-color)',
      color: 'var(--text-secondary)',
      marginTop: '4rem',
      transition: 'background-color 0.2s ease, border-color 0.2s ease'
    }}>
      {/* 4 Clean Value Propositions */}
      <div style={{ borderBottom: '1px solid var(--border-color)', padding: '2rem 0' }}>
        <div className="container" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{ background: 'var(--primary-soft)', color: 'var(--primary)', padding: '0.65rem', borderRadius: 'var(--radius-sm)' }}>
              <Truck size={22} />
            </div>
            <div>
              <h4 style={{ color: 'var(--text-heading)', fontSize: '0.9rem', marginBottom: '0.15rem' }}>{t('fastDelivery')}</h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{t('fastDeliverySub')}</p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{ background: 'var(--primary-soft)', color: 'var(--primary)', padding: '0.65rem', borderRadius: 'var(--radius-sm)' }}>
              <ShieldCheck size={22} />
            </div>
            <div>
              <h4 style={{ color: 'var(--text-heading)', fontSize: '0.9rem', marginBottom: '0.15rem' }}>{t('genuineWarranty')}</h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{t('genuineWarrantySub')}</p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{ background: 'var(--primary-soft)', color: 'var(--primary)', padding: '0.65rem', borderRadius: 'var(--radius-sm)' }}>
              <RotateCcw size={22} />
            </div>
            <div>
              <h4 style={{ color: 'var(--text-heading)', fontSize: '0.9rem', marginBottom: '0.15rem' }}>7 Days Return</h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Hassle-free replacement policy</p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{ background: 'var(--primary-soft)', color: 'var(--primary)', padding: '0.65rem', borderRadius: 'var(--radius-sm)' }}>
              <Headset size={22} />
            </div>
            <div>
              <h4 style={{ color: 'var(--text-heading)', fontSize: '0.9rem', marginBottom: '0.15rem' }}>{t('support247')}</h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{t('support247Sub')}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Content */}
      <div className="container" style={{ padding: '3rem 1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '2.5rem' }}>
        {/* Brand & About */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.85rem' }}>
            <img
              src="/logo.png"
              alt="Tech Station Official"
              style={{ height: '36px', width: '36px', borderRadius: '50%', objectFit: 'cover', border: '1.5px solid var(--primary)' }}
            />
            <span style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-heading)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Tech <span style={{ color: 'var(--primary)' }}>Station</span>
            </span>
          </div>
          <p style={{ fontSize: '0.85rem', lineHeight: '1.6', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            Tech Station is Bangladesh's authentic electronics and technology store. We simplify online shopping with nationwide Cash on Delivery and instant official WhatsApp PDF memos.
          </p>
          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--primary)' }}>
            Powering Your Digital World.
          </div>
        </div>

        {/* Quick Links */}
        <div>
          <h4 style={{ color: 'var(--text-heading)', fontSize: '0.9rem', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700 }}>
            Quick Links
          </h4>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.88rem' }}>
            <li><Link to="/products" style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>{t('shop')}</Link></li>
            <li><Link to="/cart" style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>{t('cart')}</Link></li>
            <li><Link to="/checkout" style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>{t('checkout')}</Link></li>
            <li><Link to="/tracking" style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>{t('orderTracking')}</Link></li>
            <li><Link to="/login" style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>{t('login')}</Link></li>
          </ul>
        </div>

        {/* Customer Support & Policies */}
        <div>
          <h4 style={{ color: 'var(--text-heading)', fontSize: '0.9rem', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700 }}>
            Customer Support
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.85rem' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
              <MapPin size={15} color="var(--primary)" style={{ marginTop: '3px', flexShrink: 0 }} />
              <span>House 14, Road 11, Banani, Dhaka-1213</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Phone size={15} color="var(--primary)" />
              <span>+880 1700-123456</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Mail size={15} color="var(--primary)" />
              <span>support@techstation.com</span>
            </div>
            <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Open: Sat – Thu (9:00 AM – 10:00 PM)
            </div>
          </div>
        </div>

        {/* Payment Methods & Security */}
        <div>
          <h4 style={{ color: 'var(--text-heading)', fontSize: '0.9rem', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700 }}>
            Payment Methods
          </h4>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.8rem' }}>
            Pay securely with Cash on Delivery across 64 districts or mobile payments:
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ padding: '0.3rem 0.6rem', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.78rem', fontWeight: 600 }}>Cash on Delivery</span>
            <span style={{ padding: '0.3rem 0.6rem', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.78rem', fontWeight: 600 }}>bKash</span>
            <span style={{ padding: '0.3rem 0.6rem', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.78rem', fontWeight: 600 }}>Nagad</span>
            <span style={{ padding: '0.3rem 0.6rem', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.78rem', fontWeight: 600 }}>Visa / Master</span>
          </div>
        </div>
      </div>

      {/* Copyright Notice */}
      <div style={{ borderTop: '1px solid var(--border-color)', padding: '1.25rem 0', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
        <p>&copy; {new Date().getFullYear()} Tech Station. Powering Your Digital World. All rights reserved.</p>
      </div>
    </footer>
  );
}
