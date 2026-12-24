import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, Lock, Mail, ShieldAlert, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function LoginPage() {
  const { login } = useAuth();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const data = await login(email, password);
      if (data.user.role === 'admin') {
        navigate('/admin');
      } else if (redirectPath) {
        navigate(`/${redirectPath}`);
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.message || (lang === 'bn' ? 'লগইন ব্যর্থ হয়েছে। অনুগ্রহ করে তথ্য যাচাই করুন।' : 'Login failed. Please check credentials.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ padding: '4rem 1.5rem', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 'calc(100vh - 200px)' }}>
      <div style={{
        background: 'var(--bg-card, #111827)',
        borderRadius: '16px',
        border: '1px solid var(--border-color, #1f293d)',
        padding: '2.5rem 2rem',
        width: '100%',
        maxWidth: '440px',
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
            {t('signInTitle') || (lang === 'bn' ? 'সাইন ইন' : 'Sign In')}
          </h1>
          <p style={{ color: 'var(--text-muted, #94a3b8)', fontSize: '0.88rem' }}>
            {t('welcomeBackMsg') || (lang === 'bn' ? 'স্বাগতম! আপনার অ্যাকাউন্টে সাইন ইন করুন।' : 'Welcome back! Please enter your details.')}
          </p>
        </div>

        {error && (
          <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem', marginBottom: '1.5rem', padding: '0.75rem 1rem', borderRadius: '8px' }}>
            <ShieldAlert size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group" style={{ marginBottom: '1.25rem' }}>
            <label className="form-label" style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.88rem', fontWeight: 600 }}>
              {lang === 'bn' ? 'ইমেইল ঠিকানা' : 'Email Address'}
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="email"
                className="form-input"
                style={{ paddingLeft: '2.6rem', height: '44px', width: '100%', boxSizing: 'border-box' }}
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
              <Mail size={17} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '1.5rem' }}>
            <label className="form-label" style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.88rem', fontWeight: 600 }}>
              {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                style={{ paddingLeft: '2.6rem', paddingRight: '2.6rem', height: '44px', width: '100%', boxSizing: 'border-box' }}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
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
            <LogIn size={18} />
            {loading
              ? (t('authenticating') || (lang === 'bn' ? 'সাইন ইন হচ্ছে...' : 'Signing In...'))
              : (t('signIn') || (lang === 'bn' ? 'সাইন ইন' : 'Sign In'))}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '2rem', fontSize: '0.92rem', color: 'var(--text-muted, #94a3b8)' }}>
          {t('dontHaveAccount') || (lang === 'bn' ? 'কোনো অ্যাকাউন্ট নেই?' : "Don't have an account?")}{' '}
          <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}>
            {t('registerNow') || (lang === 'bn' ? 'নিবন্ধন করুন' : 'Register Now')}
          </Link>
        </p>
      </div>
    </div>
  );
}
