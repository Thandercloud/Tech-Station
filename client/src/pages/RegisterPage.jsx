import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, ShieldAlert, User, Mail, Lock, Phone, MapPin, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    address: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await register(
        formData.name,
        formData.email,
        formData.password,
        formData.phone,
        formData.address
      );
      navigate('/');
    } catch (err) {
      setError(err.message || (lang === 'bn' ? 'নিবন্ধন ব্যর্থ হয়েছে।' : 'Registration failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 'calc(100vh - 200px)' }}>
      <div style={{
        background: 'var(--bg-card, #111827)',
        borderRadius: '16px',
        border: '1px solid var(--border-color, #1f293d)',
        padding: '2.5rem 2rem',
        width: '100%',
        maxWidth: '480px',
        boxShadow: '0 12px 32px rgba(0,0,0,0.4)'
      }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <img
            src="/logo.png"
            alt="Tech Station"
            style={{
              height: '76px',
              width: '76px',
              borderRadius: '50%',
              marginBottom: '1.25rem',
              objectFit: 'cover',
              border: '2px solid #2563eb',
              boxShadow: '0 4px 14px rgba(37, 99, 235, 0.35)'
            }}
          />
          <h1 style={{
            fontSize: '1.85rem',
            fontWeight: 800,
            color: 'var(--text-main, #ffffff)',
            marginBottom: '0.35rem',
            letterSpacing: '-0.02em'
          }}>
            {t('registerTitle') || (lang === 'bn' ? 'নতুন অ্যাকাউন্ট তৈরি করুন' : 'Create an Account')}
          </h1>
          <p style={{ color: 'var(--text-muted, #94a3b8)', fontSize: '0.88rem' }}>
            {lang === 'bn' ? 'অর্ডার ট্র্যাকিং ও দ্রুত ডেলিভারির জন্য অ্যাকাউন্ট তৈরি করুন' : 'Create an account for saved addresses and fast order tracking'}
          </p>
        </div>

        {error && (
          <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem', marginBottom: '1.5rem', padding: '0.75rem 1rem', borderRadius: '8px' }}>
            <ShieldAlert size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group" style={{ marginBottom: '1.2rem' }}>
            <label className="form-label" style={{ display: 'block', marginBottom: '0.45rem', fontSize: '0.88rem', fontWeight: 600 }}>
              {t('fullName') || 'Full Name'} *
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                name="name"
                className="form-input"
                style={{ paddingLeft: '2.6rem', height: '44px', width: '100%', boxSizing: 'border-box' }}
                placeholder="Tanvir Hossain"
                value={formData.name}
                onChange={handleChange}
                required
              />
              <User size={17} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '1.2rem' }}>
            <label className="form-label" style={{ display: 'block', marginBottom: '0.45rem', fontSize: '0.88rem', fontWeight: 600 }}>
              {lang === 'bn' ? 'ইমেইল ঠিকানা' : 'Email Address'} *
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="email"
                name="email"
                className="form-input"
                style={{ paddingLeft: '2.6rem', height: '44px', width: '100%', boxSizing: 'border-box' }}
                placeholder="user@example.com"
                value={formData.email}
                onChange={handleChange}
                autoComplete="email"
                required
              />
              <Mail size={17} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '1.2rem' }}>
            <label className="form-label" style={{ display: 'block', marginBottom: '0.45rem', fontSize: '0.88rem', fontWeight: 600 }}>
              {lang === 'bn' ? 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)' : 'Password (Min 6 characters)'} *
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                className="form-input"
                style={{ paddingLeft: '2.6rem', paddingRight: '2.6rem', height: '44px', width: '100%', boxSizing: 'border-box' }}
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                autoComplete="new-password"
                required
                minLength={6}
              />
              <Lock size={17} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '0.85rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#94a3b8',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '1.2rem' }}>
            <label className="form-label" style={{ display: 'block', marginBottom: '0.45rem', fontSize: '0.88rem', fontWeight: 600 }}>
              {t('phoneNumber') || 'Mobile Number (11-digit)'}
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="tel"
                name="phone"
                className="form-input"
                style={{ paddingLeft: '2.6rem', height: '44px', width: '100%', boxSizing: 'border-box' }}
                placeholder="01700123456"
                value={formData.phone}
                onChange={handleChange}
              />
              <Phone size={17} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '1.5rem' }}>
            <label className="form-label" style={{ display: 'block', marginBottom: '0.45rem', fontSize: '0.88rem', fontWeight: 600 }}>
              {t('shippingAddress') || 'Delivery Address'}
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                name="address"
                className="form-input"
                style={{ paddingLeft: '2.6rem', height: '44px', width: '100%', boxSizing: 'border-box' }}
                placeholder="House, Road, Area, District"
                value={formData.address}
                onChange={handleChange}
              />
              <MapPin size={17} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{
              width: '100%',
              height: '46px',
              fontWeight: 700,
              fontSize: '0.98rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              borderRadius: '8px'
            }}
            disabled={loading}
          >
            <UserPlus size={18} />
            {loading
              ? (t('creatingAccount') || (lang === 'bn' ? 'অ্যাকাউন্ট তৈরি হচ্ছে...' : 'Creating Account...'))
              : (t('registerNow') || (lang === 'bn' ? 'রেজিস্টার করুন' : 'Register Now'))}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '2rem', fontSize: '0.92rem', color: 'var(--text-muted, #94a3b8)' }}>
          {t('alreadyHaveAccount') || (lang === 'bn' ? 'ইতিমধ্যে অ্যাকাউন্ট আছে?' : 'Already have an account?')}{' '}
          <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}>
            {t('login') || (lang === 'bn' ? 'সাইন ইন' : 'Sign In')}
          </Link>
        </p>
      </div>
    </div>
  );
}
