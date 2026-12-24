import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Search, ShoppingBag, User, Shield, LogOut, Globe, Menu, X, ChevronDown, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';

export default function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const { totalItems } = useCart();
  const { lang, setLang, t } = useLanguage();
  const { toggleTheme, isDark } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const catDropdownRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/products');
    }
    setMobileMenuOpen(false);
  };

  useEffect(() => {
    fetch('/api/categories')
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.categories)) {
          setCategories(data.categories);
        }
      })
      .catch(() => {});
  }, []);

  // Close menus on route change or outside click
  useEffect(() => {
    setMobileMenuOpen(false);
    setCatDropdownOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (catDropdownRef.current && !catDropdownRef.current.contains(event.target)) {
        setCatDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="site-header">
      <div className="container nav-container">
        {/* Mobile Hamburger Button */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="no-print mobile-menu-toggle"
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>

        {/* 1. Tech Station Official Logo */}
        <Link to="/" className="nav-logo">
          <img src="/logo.png" alt="Tech Station Logo" className="nav-logo-img" />
          <div className="nav-brand-title">
            Tech <span>Station</span>
          </div>
        </Link>

        {/* 2, 3, 4. Desktop Navigation: Home, Shop, Categories */}
        <nav className="nav-links-menu hide-mobile">
          <Link
            to="/"
            className={`nav-menu-link ${location.pathname === '/' ? 'active' : ''}`}
          >
            {t('home')}
          </Link>

          <Link
            to="/products"
            className={`nav-menu-link ${location.pathname === '/products' && !location.search.includes('category') ? 'active' : ''}`}
          >
            {t('shop')}
          </Link>

          {/* Categories Dropdown */}
          <div className="nav-cat-dropdown" ref={catDropdownRef} style={{ position: 'relative' }}>
            <button
              onClick={() => setCatDropdownOpen(!catDropdownOpen)}
              className={`nav-menu-link ${location.search.includes('category') ? 'active' : ''}`}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontFamily: 'inherit'
              }}
            >
              <span>{t('categories')}</span>
              <ChevronDown size={14} style={{ transform: catDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }} />
            </button>

            {catDropdownOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 12px)',
                  left: 0,
                  minWidth: '220px',
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-sm)',
                  boxShadow: 'var(--shadow-md)',
                  padding: '0.5rem',
                  zIndex: 200,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.2rem'
                }}
              >
                <Link
                  to="/products"
                  className="nav-menu-link"
                  style={{ padding: '0.45rem 0.75rem', borderRadius: '4px', fontSize: '0.88rem' }}
                  onClick={() => setCatDropdownOpen(false)}
                >
                  {lang === 'bn' ? 'সব বিভাগ' : 'All Categories'}
                </Link>
                {categories.map((cat) => {
                  const catName = typeof cat === 'string' ? cat : cat.name;
                  const catDisplayName = (lang === 'bn' && cat.nameBn) ? cat.nameBn : catName;
                  return (
                    <Link
                      key={cat._id || catName}
                      to={`/products?category=${encodeURIComponent(catName)}`}
                      className="nav-menu-link"
                      style={{ padding: '0.45rem 0.75rem', borderRadius: '4px', fontSize: '0.88rem' }}
                      onClick={() => setCatDropdownOpen(false)}
                    >
                      {catDisplayName}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* 5. Minimal Search Bar */}
        <form className="search-bar" onSubmit={handleSearchSubmit}>
          <Search className="search-icon" size={17} />
          <input
            type="text"
            className="search-input"
            placeholder={t('search')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </form>

        {/* Right Actions: 6. Language, 7. Theme, 8. Cart, User */}
        <div className="nav-actions">
          {/* 6. Language Selector */}
          <div className="lang-selector-box" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
            <Globe size={15} color="var(--text-secondary)" />
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              aria-label="Language selector"
              style={{
                border: 'none',
                background: 'transparent',
                fontWeight: 600,
                cursor: 'pointer',
                outline: 'none',
                fontSize: '0.82rem',
                color: 'var(--text-main)',
                padding: '0.2rem 0'
              }}
            >
              <option value="en" style={{ background: 'var(--bg-secondary)', color: 'var(--text-main)' }}>EN</option>
              <option value="bn" style={{ background: 'var(--bg-secondary)', color: 'var(--text-main)' }}>বাং</option>
            </select>
          </div>

          {/* 7. Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="theme-toggle-btn no-print"
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle theme"
          >
            {isDark ? <Sun size={17} color="var(--primary)" /> : <Moon size={17} color="var(--text-secondary)" />}
          </button>

          {/* Auth State (User / Admin / Login) */}
          {user ? (
            <div className="hide-mobile" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="btn btn-secondary"
                  style={{ padding: '0.35rem 0.7rem', fontSize: '0.82rem', borderRadius: 'var(--radius-sm)' }}
                >
                  <Shield size={14} color="var(--primary)" />
                  <span>{t('adminPanel')}</span>
                </Link>
              )}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.3rem 0.6rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-secondary)',
                  fontSize: '0.82rem'
                }}
              >
                <User size={14} color="var(--primary)" />
                <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                  {user.name.split(' ')[0]}
                </span>
                <button
                  onClick={logout}
                  title={t('logout')}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-secondary)',
                    padding: 0,
                    marginLeft: '2px',
                    display: 'inline-flex'
                  }}
                >
                  <LogOut size={13} />
                </button>
              </div>
            </div>
          ) : (
            <Link
              to="/login"
              className="btn btn-outline hide-mobile"
              style={{ padding: '0.4rem 0.85rem', fontSize: '0.85rem' }}
            >
              <User size={15} />
              <span>{t('login')}</span>
            </Link>
          )}

          {/* 8. Cart Button with Item Count Badge */}
          <Link
            to="/cart"
            className="btn btn-primary"
            style={{
              padding: '0.45rem 0.95rem',
              borderRadius: 'var(--radius-sm)',
              position: 'relative',
              gap: '0.45rem'
            }}
          >
            <ShoppingBag size={17} />
            <span className="hide-mobile">{t('cart')}</span>
            {totalItems > 0 && (
              <span className="cart-badge-count">{totalItems}</span>
            )}
          </Link>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            zIndex: 999
          }}
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            style={{
              width: '82%',
              maxWidth: '320px',
              height: '100%',
              backgroundColor: 'var(--bg-secondary)',
              borderRight: '1px solid var(--border-color)',
              padding: '1.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
              overflowY: 'auto'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <img src="/logo.png" alt="Tech Station" style={{ width: '32px', height: '32px', borderRadius: '50%' }} />
                <span style={{ fontWeight: 800, color: 'var(--text-heading)', fontSize: '1.15rem' }}>Tech Station</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-main)', cursor: 'pointer', padding: '0.25rem' }}
              >
                <X size={22} />
              </button>
            </div>

            {/* Mobile Drawer Search Form */}
            <form onSubmit={handleSearchSubmit} style={{ position: 'relative', width: '100%' }}>
              <Search className="search-icon" size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                className="search-input"
                style={{ width: '100%', padding: '0.55rem 0.75rem 0.55rem 2.2rem', fontSize: '0.86rem', boxSizing: 'border-box' }}
                placeholder={t('search')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </form>

            <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <Link to="/" className="nav-menu-link" style={{ fontSize: '0.98rem', padding: '0.4rem 0' }}>
                {t('home')}
              </Link>
              <Link to="/products" className="nav-menu-link" style={{ fontSize: '0.98rem', padding: '0.4rem 0' }}>
                {t('shop')}
              </Link>
              <Link to="/cart" className="nav-menu-link" style={{ fontSize: '0.98rem', padding: '0.4rem 0' }}>
                {t('cart')} ({totalItems})
              </Link>

              {isAdmin && (
                <Link to="/admin" className="nav-menu-link" style={{ fontSize: '0.98rem', padding: '0.4rem 0', color: 'var(--primary)', fontWeight: 600 }}>
                  <Shield size={16} style={{ display: 'inline', marginRight: '6px' }} />
                  {t('adminPanel')}
                </Link>
              )}

              {user ? (
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                    {user.name} ({user.phone || user.email})
                  </div>
                  <button
                    onClick={logout}
                    className="btn btn-secondary"
                    style={{ width: '100%', justifyContent: 'center', padding: '0.5rem' }}
                  >
                    <LogOut size={15} />
                    <span>{t('logout')}</span>
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem' }}
                >
                  <User size={16} />
                  <span>{t('login')}</span>
                </Link>
              )}
            </nav>

            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', marginTop: 'auto' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.5rem', fontWeight: 600 }}>
                {t('categories')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {categories.map((c) => {
                  const catName = typeof c === 'string' ? c : c.name;
                  const catDisplayName = (lang === 'bn' && c.nameBn) ? c.nameBn : catName;
                  return (
                    <Link
                      key={c._id || catName}
                      to={`/products?category=${encodeURIComponent(catName)}`}
                      style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', padding: '0.2rem 0' }}
                    >
                      {catDisplayName}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
