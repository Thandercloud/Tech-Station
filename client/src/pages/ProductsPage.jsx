import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, PackageX, SlidersHorizontal } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import { useLanguage } from '../context/LanguageContext';

export default function ProductsPage() {
  const { lang, t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || 'All';
  const featured = searchParams.get('featured') || '';
  const stock = searchParams.get('stock') || 'all';
  const sort = searchParams.get('sort') || 'newest';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';

  const [dbCategories, setDbCategories] = useState([]);
  const [localMin, setLocalMin] = useState(minPrice);
  const [localMax, setLocalMax] = useState(maxPrice);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    fetch('/api/categories')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setDbCategories(data.categories || []);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const query = new URLSearchParams();
    if (search) query.set('search', search);
    if (category && category !== 'All') query.set('category', category);
    if (featured === 'true') query.set('featured', 'true');
    if (stock && stock !== 'all') query.set('stock', stock);
    if (sort) query.set('sort', sort);
    if (minPrice) query.set('minPrice', minPrice);
    if (maxPrice) query.set('maxPrice', maxPrice);

    fetch(`/api/products?${query.toString()}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setProducts(data.products || []);
          setTotal(data.total || 0);
        } else {
          setProducts([]);
          setTotal(0);
        }
      })
      .catch(() => {
        setProducts([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, [search, category, featured, stock, sort, minPrice, maxPrice]);

  const updateFilter = (key, value) => {
    const newParams = new URLSearchParams(searchParams);
    if (value && value !== 'All' && value !== 'all') {
      newParams.set(key, value);
    } else {
      newParams.delete(key);
    }
    setSearchParams(newParams);
  };

  const handlePriceApply = (e) => {
    e.preventDefault();
    const newParams = new URLSearchParams(searchParams);
    if (localMin) newParams.set('minPrice', localMin);
    else newParams.delete('minPrice');

    if (localMax) newParams.set('maxPrice', localMax);
    else newParams.delete('maxPrice');

    setSearchParams(newParams);
  };

  const clearAllFilters = () => {
    setLocalMin('');
    setLocalMax('');
    setSearchParams({});
  };

  const getCategoryTitle = () => {
    if (category === 'All') return t('allCategories');
    if (lang === 'bn') {
      const match = dbCategories.find(c => c.name.toLowerCase() === category.toLowerCase());
      if (match && match.nameBn) return match.nameBn;
    }
    return category;
  };

  const hasActiveFilters = Boolean(search || category !== 'All' || featured === 'true' || stock !== 'all' || minPrice || maxPrice);

  return (
    <div className="container" style={{ padding: '2.5rem 1.5rem', minHeight: '80vh' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-heading)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            {getCategoryTitle()}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            {total} {t('products')} {search ? `matching "${search}"` : ''}
          </p>
        </div>

        {/* Quick Sorting & Availability Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{t('stock')}:</span>
            <select
              className="form-select"
              style={{ width: 'auto', padding: '0.4rem 0.65rem', fontSize: '0.84rem' }}
              value={stock}
              onChange={(e) => updateFilter('stock', e.target.value)}
            >
              <option value="all">{t('allAvailability')}</option>
              <option value="in_stock">{t('inStockOnly')}</option>
              <option value="out_of_stock">{t('outOfStock')}</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <select
              className="form-select"
              style={{ width: 'auto', padding: '0.4rem 0.65rem', fontSize: '0.84rem' }}
              value={sort}
              onChange={(e) => updateFilter('sort', e.target.value)}
            >
              <option value="newest">{t('newestFirst')}</option>
              <option value="price_asc">{t('priceLowHigh')}</option>
              <option value="price_desc">{t('priceHighLow')}</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button
              onClick={clearAllFilters}
              className="btn btn-secondary"
              style={{ padding: '0.4rem 0.75rem', fontSize: '0.82rem' }}
            >
              <RotateCcw size={13} />
              <span>{t('resetFilters')}</span>
            </button>
          )}

          {/* Mobile Filter Toggle Button */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
            className="btn btn-secondary mobile-filter-bar"
            style={{ padding: '0.4rem 0.75rem', fontSize: '0.82rem', alignItems: 'center', gap: '0.35rem' }}
          >
            <SlidersHorizontal size={14} color="var(--primary)" />
            <span>{mobileFiltersOpen ? (lang === 'bn' ? 'ফিল্টার লুকান' : 'Hide Filters') : (lang === 'bn' ? 'ফিল্টার' : 'Filters')}</span>
          </button>
        </div>
      </div>

      {/* Main Layout: Filters Sidebar + Products Grid */}
      <div className="products-layout">
        {/* Responsive Sidebar */}
        <aside className={`products-sidebar ${mobileFiltersOpen ? 'open' : ''}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-color)' }}>
            <SlidersHorizontal size={16} color="var(--primary)" />
            <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-heading)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Filters
            </span>
          </div>

          {/* Categories Filter */}
          <div style={{ marginBottom: '1.5rem' }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-heading)', marginBottom: '0.5rem', textTransform: 'uppercase' }}>
              {t('categories')}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <button
                onClick={() => updateFilter('category', 'All')}
                style={{
                  textAlign: 'left',
                  padding: '0.45rem 0.65rem',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  backgroundColor: category === 'All' ? 'var(--primary-soft)' : 'transparent',
                  color: category === 'All' ? 'var(--primary)' : 'var(--text-main)',
                  fontWeight: category === 'All' ? 700 : 500,
                  cursor: 'pointer',
                  fontSize: '0.85rem'
                }}
              >
                {lang === 'bn' ? 'সব বিভাগ' : 'All Categories'}
              </button>

              {dbCategories.map((c) => {
                const catName = typeof c === 'string' ? c : c.name;
                const catDisplayName = (lang === 'bn' && c.nameBn) ? c.nameBn : catName;
                const isSelected = category.toLowerCase() === catName.toLowerCase();
                return (
                  <button
                    key={c._id || catName}
                    onClick={() => updateFilter('category', catName)}
                    style={{
                      textAlign: 'left',
                      padding: '0.45rem 0.65rem',
                      borderRadius: 'var(--radius-sm)',
                      border: 'none',
                      backgroundColor: isSelected ? 'var(--primary-soft)' : 'transparent',
                      color: isSelected ? 'var(--primary)' : 'var(--text-main)',
                      fontWeight: isSelected ? 700 : 500,
                      cursor: 'pointer',
                      fontSize: '0.85rem'
                    }}
                  >
                    {catDisplayName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Price Range Filter */}
          <div style={{ marginBottom: '1.25rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.25rem' }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-heading)', marginBottom: '0.5rem', textTransform: 'uppercase' }}>
              Price Range (৳)
            </div>
            <form onSubmit={handlePriceApply} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="number"
                  placeholder="Min"
                  value={localMin}
                  onChange={(e) => setLocalMin(e.target.value)}
                  className="form-input"
                  style={{ padding: '0.35rem 0.5rem', fontSize: '0.82rem' }}
                />
                <span style={{ color: 'var(--text-secondary)' }}>-</span>
                <input
                  type="number"
                  placeholder="Max"
                  value={localMax}
                  onChange={(e) => setLocalMax(e.target.value)}
                  className="form-input"
                  style={{ padding: '0.35rem 0.5rem', fontSize: '0.82rem' }}
                />
              </div>
              <button
                type="submit"
                className="btn btn-secondary"
                style={{ padding: '0.4rem', fontSize: '0.82rem', width: '100%', justifyContent: 'center' }}
              >
                Apply Price
              </button>
            </form>
          </div>
        </aside>

        {/* Product Cards Grid */}
        <div>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '4rem 0', color: 'var(--text-secondary)' }}>
              <p>Loading products...</p>
            </div>
          ) : products.length === 0 ? (
            <div style={{ backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border-color)', padding: '3.5rem 2rem', textAlign: 'center', boxShadow: 'var(--shadow-sm)' }}>
              <PackageX size={48} color="var(--text-secondary)" style={{ marginBottom: '1rem' }} />
              <h2 style={{ fontSize: '1.3rem', color: 'var(--text-heading)', marginBottom: '0.35rem' }}>{t('noProductsFound')}</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '1.25rem' }}>{t('noProductsSub')}</p>
              <button onClick={clearAllFilters} className="btn btn-primary" style={{ padding: '0.5rem 1.25rem' }}>
                {t('resetFilters')}
              </button>
            </div>
          ) : (
            <div className="product-grid" style={{ margin: 0 }}>
              {products.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
