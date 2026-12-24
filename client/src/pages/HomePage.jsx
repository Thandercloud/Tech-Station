import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Star,
  Check,
  Cpu,
  Smartphone,
  Laptop,
  Headphones,
  Monitor,
  Watch,
  FolderTree
} from 'lucide-react';
import ProductCard from '../components/ProductCard';
import { useLanguage } from '../context/LanguageContext';

export default function HomePage() {
  const { lang, t } = useLanguage();
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Featured Products
    const fetchFeatured = fetch('/api/products/featured')
      .then(res => res.json())
      .then(data => {
        if (data.success) setFeaturedProducts(data.products || []);
      })
      .catch(() => {});

    // 2. New Arrivals
    const fetchNewArrivals = fetch('/api/products/new-arrivals')
      .then(res => res.json())
      .then(data => {
        if (data.success) setNewArrivals(data.products || []);
      })
      .catch(() => {});

    // 3. Best Sellers
    const fetchBestSellers = fetch('/api/products/best-sellers')
      .then(res => res.json())
      .then(data => {
        if (data.success) setBestSellers(data.products || []);
      })
      .catch(() => {});

    // 4. Categories
    const fetchCategories = fetch('/api/categories')
      .then(res => res.json())
      .then(data => {
        if (data.success) setCategories(data.categories || []);
      })
      .catch(() => {});

    Promise.all([fetchFeatured, fetchNewArrivals, fetchBestSellers, fetchCategories])
      .finally(() => setLoading(false));
  }, []);

  const getCategoryIcon = (categoryName) => {
    const lower = (categoryName || '').toLowerCase();
    if (lower.includes('phone') || lower.includes('mobile')) return <Smartphone size={22} />;
    if (lower.includes('laptop') || lower.includes('computer')) return <Laptop size={22} />;
    if (lower.includes('audio') || lower.includes('headphone') || lower.includes('sound')) return <Headphones size={22} />;
    if (lower.includes('monitor') || lower.includes('display')) return <Monitor size={22} />;
    if (lower.includes('watch') || lower.includes('wearable')) return <Watch size={22} />;
    if (lower.includes('component') || lower.includes('chip') || lower.includes('processor')) return <Cpu size={22} />;
    return <FolderTree size={22} />;
  };

  const customerReviewsList = [
    {
      name: 'Tanvir Ahmed',
      location: 'Dhanmondi, Dhaka',
      rating: 5,
      comment: lang === 'bn'
        ? 'অর্ডার করার পরের দিনই ধানমন্ডিতে হোম ডেলিভারি পেয়েছি। আসল ইনভয়েস সহ প্যাকেট পেয়ে মন ভরে গেছে।'
        : 'Ordered MacBook Pro and received it in Dhaka the very next day. Authentic sealed box with official memo. Best COD tech experience!'
    },
    {
      name: 'Farhana Yasmin',
      location: 'GEC Circle, Chattogram',
      rating: 5,
      comment: lang === 'bn'
        ? 'চট্টগ্রামে মাত্র ৪৮ ঘণ্টায় ডেলিভারি পেয়েছি। সাউন্ড কোয়ালিটি ১০০% জেনুইন। ওয়েবসাইটে অর্ডার ট্র্যাকিং ফিচারটা খুব সহজ।'
        : 'Delivered to Chattogram within 48 hours. Genuine noise cancellation headphones. The live tracking & WhatsApp memo are super convenient.'
    },
    {
      name: 'Saimon Chowdhury',
      location: 'Zindabazar, Sylhet',
      rating: 5,
      comment: lang === 'bn'
        ? 'সিলেটে কোনো প্রি-পেমেন্ট বা জোরপূর্বক রেজিস্ট্রেশন ছাড়াই অর্ডার করেছি। ডেলিভারি বয় প্যাকেজ চেক করতে দিয়েছে।'
        : 'Guest checkout with zero hassle! No mandatory account or card needed. Received original phone with valid warranty. Highly recommended.'
    }
  ];

  return (
    <div>
      {/* 2. SIMPLE HERO SECTION */}
      <section
        style={{
          backgroundColor: 'var(--bg-secondary)',
          borderBottom: '1px solid var(--border-color)',
          padding: 'clamp(2rem, 5vw, 3.5rem) 0'
        }}
      >
        <div
          className="container"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
            gap: 'clamp(1.5rem, 4vw, 3rem)',
            alignItems: 'center'
          }}
        >
          {/* Left Text */}
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.8rem',
                fontWeight: 700,
                color: 'var(--primary)',
                backgroundColor: 'var(--primary-soft)',
                padding: '0.3rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                marginBottom: '1rem',
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}
            >
              Tech Station Official
            </div>

            <h1
              style={{
                fontSize: 'clamp(2.1rem, 4vw, 3.2rem)',
                fontWeight: 800,
                color: 'var(--text-heading)',
                lineHeight: 1.18,
                marginBottom: '1rem',
                fontFamily: "'Plus Jakarta Sans', sans-serif"
              }}
            >
              {lang === 'bn'
                ? 'আপনার ডিজিটাল বিশ্বের শক্তি।'
                : 'Powering Your Digital World.'}
            </h1>

            <p
              style={{
                fontSize: '1.02rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.6,
                marginBottom: '1.8rem',
                maxWidth: '500px'
              }}
            >
              {lang === 'bn'
                ? 'বাংলাদেশের নির্ভরযোগ্য গ্যাজেট ও ইলেকট্রনিক্স শপ। ঝামেলাহীন ক্যাশ অন ডেলিভারি এবং দ্রুততম হোম ডেলিভারি।'
                : 'Explore authentic electronics, gadgets, and computing essentials with nationwide Cash on Delivery and verified digital memos.'}
            </p>

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <Link
                to="/products"
                className="btn btn-primary"
                style={{ padding: '0.75rem 1.6rem', fontSize: '0.95rem' }}
              >
                <span>{t('shopAllProducts')}</span>
                <ArrowRight size={16} />
              </Link>
              <a
                href="#categories-section"
                className="btn btn-secondary"
                style={{ padding: '0.75rem 1.4rem', fontSize: '0.95rem' }}
              >
                {t('viewCategories')}
              </a>
            </div>
          </div>

          {/* Right Single Promotional Image */}
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius)',
                padding: '1.75rem',
                maxWidth: '380px',
                width: '100%',
                textAlign: 'center',
                boxShadow: 'var(--shadow-sm)'
              }}
            >
              <img
                src="/logo.png"
                alt="Tech Station Official"
                style={{
                  width: '130px',
                  height: '130px',
                  borderRadius: '50%',
                  objectFit: 'cover',
                  margin: '0 auto 1.25rem auto',
                  border: '2px solid var(--primary)'
                }}
              />
              <div
                style={{
                  fontSize: '1.4rem',
                  fontWeight: 800,
                  color: 'var(--text-heading)',
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                  marginBottom: '0.35rem'
                }}
              >
                Tech <span style={{ color: 'var(--primary)' }}>Station</span>
              </div>
              <div
                style={{
                  fontSize: '0.82rem',
                  color: 'var(--primary)',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.8px',
                  marginBottom: '0.75rem'
                }}
              >
                {t('tagline')}
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {lang === 'bn'
                  ? 'কোন প্রি-পেমেন্ট ছাড়া ১০০% অরিজিনাল টেক পণ্য অর্ডার করুন।'
                  : 'Fast guest checkout with zero forced registrations or card requirements.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. POPULAR CATEGORIES */}
      <section id="categories-section" className="container" style={{ margin: 'clamp(2rem, 4vw, 3.5rem) auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-heading)' }}>
              {t('categories')}
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              {lang === 'bn' ? 'জনপ্রিয় ক্যাটাগরি থেকে সহজে বেছে নিন' : 'Browse popular departments'}
            </p>
          </div>
          <Link to="/products" className="btn btn-secondary" style={{ fontSize: '0.84rem', padding: '0.45rem 0.9rem' }}>
            <span>{t('exploreAll')}</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '0.85rem' }}>
          {categories.map((catObj) => {
            const catName = typeof catObj === 'string' ? catObj : catObj.name;
            const catDisplayName = (lang === 'bn' && catObj.nameBn) ? catObj.nameBn : catName;
            return (
              <Link
                key={catObj._id || catName}
                to={`/products?category=${encodeURIComponent(catName)}`}
                className="category-tile"
              >
                <div
                  style={{
                    backgroundColor: 'var(--primary-soft)',
                    color: 'var(--primary)',
                    width: '46px',
                    height: '46px',
                    borderRadius: 'var(--radius-sm)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '0.5rem'
                  }}
                >
                  {getCategoryIcon(catName)}
                </div>
                <span style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-heading)' }}>
                  {catDisplayName}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. FEATURED PRODUCTS */}
      <section className="container" style={{ margin: 'clamp(2rem, 4vw, 3.5rem) auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-heading)' }}>
              {t('featuredTitle')}
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              {t('featuredSub')}
            </p>
          </div>
          <Link to="/products?featured=true" className="btn btn-secondary" style={{ fontSize: '0.84rem', padding: '0.45rem 0.9rem' }}>
            <span>{t('viewAll')}</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)' }}>
            Loading products...
          </div>
        ) : featuredProducts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius)' }}>
            {lang === 'bn' ? 'এই মুহূর্তে কোনো পণ্য প্রদর্শনের জন্য নেই।' : 'Products are temporarily unavailable. Please check back shortly.'}
          </div>
        ) : (
          <div className="product-grid">
            {featuredProducts.slice(0, 8).map(p => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* 5. NEW ARRIVALS */}
      {newArrivals.length > 0 && (
        <section className="container" style={{ margin: 'clamp(2rem, 4vw, 3.5rem) auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-heading)' }}>
                {t('newArrivals')}
              </h2>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                {t('newArrivalsSub')}
              </p>
            </div>
            <Link to="/products?sort=newest" className="btn btn-secondary" style={{ fontSize: '0.84rem', padding: '0.45rem 0.9rem' }}>
              <span>{t('viewAll')}</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="product-grid">
            {newArrivals.slice(0, 4).map(p => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 6. BEST SELLERS */}
      {bestSellers.length > 0 && (
        <section className="container" style={{ margin: 'clamp(2rem, 4vw, 3.5rem) auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-heading)' }}>
                {lang === 'bn' ? 'সেরা বিক্রীত পণ্য' : 'Best Sellers'}
              </h2>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                {lang === 'bn' ? 'গ্রাহকদের পছন্দের শীর্ষে থাকা গ্যাজেটসমূহ' : 'Our highest customer-rated and top-ordered items'}
              </p>
            </div>
            <Link to="/products" className="btn btn-secondary" style={{ fontSize: '0.84rem', padding: '0.45rem 0.9rem' }}>
              <span>{t('viewAll')}</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="product-grid">
            {bestSellers.slice(0, 4).map(p => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 7. SMALL PROMOTIONAL SECTION */}
      <section className="container" style={{ margin: 'clamp(2rem, 4vw, 3.5rem) auto' }}>
        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius)',
            padding: 'clamp(1.5rem, 3vw, 2.5rem) clamp(1.25rem, 2.5vw, 2rem)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1.5rem',
            flexWrap: 'wrap',
            boxShadow: 'var(--shadow-sm)'
          }}
        >
          <div style={{ maxWidth: '520px' }}>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                color: 'var(--primary)',
                textTransform: 'uppercase',
                letterSpacing: '1px',
                display: 'inline-block',
                marginBottom: '0.5rem'
              }}
            >
              Special Offer
            </span>
            <h3
              style={{
                fontSize: '1.5rem',
                fontWeight: 800,
                color: 'var(--text-heading)',
                marginBottom: '0.6rem',
                fontFamily: "'Plus Jakarta Sans', sans-serif"
              }}
            >
              {lang === 'bn'
                ? 'বিশেষ প্রযুক্তি অফার এবং নিশ্চিত ওয়ারেন্টি'
                : 'Premium Tech Essentials with Verified Warranty'}
            </h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
              {lang === 'bn'
                ? 'প্রতিটি অর্ডারে পাচ্ছেন ১০০% আসল ব্র্যান্ডের নিশ্চয়তা এবং দ্রুত ডেলিভারি।'
                : 'Experience nationwide fast delivery with transparent pricing and real-time memo generation.'}
            </p>
          </div>

          <div>
            <Link
              to="/products"
              className="btn btn-primary"
              style={{ padding: '0.75rem 1.6rem', fontSize: '0.92rem' }}
            >
              <span>{t('shopAllProducts')}</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* 8. CUSTOMER REVIEWS */}
      <section className="container" style={{ margin: 'clamp(2rem, 4vw, 3.5rem) auto clamp(2.5rem, 5vw, 4.5rem) auto' }}>
        <div style={{ textAlign: 'center', maxWidth: '580px', margin: '0 auto 2rem auto' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-heading)', marginBottom: '0.35rem' }}>
            {t('customerReviews')}
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {t('customerReviewsSub')}
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '1.25rem' }}>
          {customerReviewsList.map((rev, idx) => (
            <div
              key={idx}
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius)',
                padding: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxShadow: 'var(--shadow-sm)'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '2px', marginBottom: '0.85rem' }}>
                  {[...Array(rev.rating)].map((_, i) => (
                    <Star key={i} size={15} fill="var(--primary)" color="var(--primary)" />
                  ))}
                </div>
                <p
                  style={{
                    color: 'var(--text-main)',
                    fontSize: '0.88rem',
                    lineHeight: 1.6,
                    fontStyle: 'italic',
                    marginBottom: '1.25rem'
                  }}
                >
                  "{rev.comment}"
                </p>
              </div>

              <div
                style={{
                  borderTop: '1px solid var(--border-color)',
                  paddingTop: '0.85rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-heading)' }}>
                    {rev.name}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    {rev.location}
                  </div>
                </div>
                <span className="badge badge-in-stock" style={{ fontSize: '0.72rem' }}>
                  <Check size={11} /> Verified
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
