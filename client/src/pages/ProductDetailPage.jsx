import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, ArrowLeft, Check, AlertTriangle, XCircle, Zap } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrency } from '../utils/currency';
import ProductCard from '../components/ProductCard';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { t, lang } = useLanguage();
  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/products/${id}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.product) {
          setProduct(data.product);
          setQuantity(data.product.stock > 0 ? 1 : 0);

          // Fetch related products
          if (data.product.category) {
            fetch(`/api/products?category=${encodeURIComponent(data.product.category)}&limit=4`)
              .then(r => r.json())
              .then(rel => {
                if (rel.success) {
                  setRelatedProducts((rel.products || []).filter(p => p._id !== data.product._id));
                }
              })
              .catch(() => {});
          }
        }
      })
      .catch(err => console.error('Fetch product detail error:', err))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="container" style={{ padding: '5rem 0', textAlign: 'center', color: 'var(--text-muted)' }}>
        <p>Loading product details...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container" style={{ padding: '5rem 0', textAlign: 'center' }}>
        <h2 style={{ color: 'var(--text-heading)', marginBottom: '1rem' }}>{t('noProductsFound')}</h2>
        <Link to="/products" className="btn btn-primary">{t('exploreAll')}</Link>
      </div>
    );
  }

  const displayName = (lang === 'bn' && product.nameBn) ? product.nameBn : product.name;
  const displayDesc = (lang === 'bn' && product.descriptionBn) ? product.descriptionBn : product.description;

  const hasDiscount = product.discountPrice !== null && product.discountPrice !== undefined && product.discountPrice < product.price;
  const currentPrice = hasDiscount ? product.discountPrice : product.price;
  const lowStockThreshold = 5;

  let stockBadge = null;
  if (product.stock === 0) {
    stockBadge = (
      <span className="badge badge-out-of-stock" style={{ fontSize: '0.85rem', padding: '0.4rem 0.85rem' }}>
        <XCircle size={14} /> {t('outOfStock')}
      </span>
    );
  } else if (product.stock <= lowStockThreshold) {
    stockBadge = (
      <span className="badge badge-low-stock" style={{ fontSize: '0.85rem', padding: '0.4rem 0.85rem' }}>
        <AlertTriangle size={14} /> {product.stock} {t('onlyLeft')}
      </span>
    );
  } else {
    stockBadge = (
      <span className="badge badge-in-stock" style={{ fontSize: '0.85rem', padding: '0.4rem 0.85rem' }}>
        <Check size={14} /> {t('inStock')} ({product.stock})
      </span>
    );
  }

  const images = product.images && product.images.length > 0
    ? product.images
    : ['https://images.unsplash.com/photo-1526738549149-8e07eca6c147?auto=format&fit=crop&w=800&q=80'];

  const handleAddToCart = () => {
    addToCart(product, quantity);
  };

  const handleBuyNow = () => {
    const success = addToCart(product, quantity);
    if (success) {
      navigate('/checkout');
    }
  };

  return (
    <div className="container" style={{ padding: 'clamp(1.5rem, 3vw, 2.5rem) clamp(0.75rem, 2vw, 1.5rem)' }}>
      <Link to="/products" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '2rem' }}>
        <ArrowLeft size={16} /> {t('exploreAll')}
      </Link>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
        gap: 'clamp(1.5rem, 3vw, 3rem)',
        background: 'var(--bg-card)',
        padding: 'clamp(1.25rem, 3vw, 2.5rem)',
        borderRadius: '16px',
        border: '1px solid var(--border-color)',
        marginBottom: '4rem',
        boxShadow: 'var(--card-shadow)'
      }}>
        {/* Product Image Gallery */}
        <div>
          <div style={{
            width: '100%',
            height: 'clamp(240px, 40vw, 380px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-secondary)',
            borderRadius: '12px',
            padding: '1.5rem',
            border: '1px solid var(--border-color)',
            marginBottom: '1rem'
          }}>
            <img src={images[selectedImage]} alt={displayName} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
          </div>

          {images.length > 1 && (
            <div style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto' }}>
              {images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedImage(idx)}
                  style={{
                    width: '70px',
                    height: '70px',
                    borderRadius: '8px',
                    border: selectedImage === idx ? '2px solid var(--primary)' : '1px solid var(--border-color)',
                    padding: '4px',
                    background: 'var(--bg-secondary)',
                    cursor: 'pointer'
                  }}
                >
                  <img src={img} alt="thumbnail" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details & Purchase Actions */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--secondary)', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
            {product.brand} • {product.category}
          </div>

          <h1 style={{ fontSize: '2rem', color: 'var(--text-heading)', lineHeight: 1.25, marginBottom: '0.75rem' }}>
            {displayName}
          </h1>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            {stockBadge}
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {t('sku')}: <strong style={{ color: 'var(--text-heading)' }}>{product.sku}</strong>
            </span>
          </div>

          {/* Pricing */}
          <div style={{
            background: 'var(--bg-secondary)',
            padding: '1.25rem 1.5rem',
            borderRadius: '12px',
            border: '1px solid var(--border-color)',
            marginBottom: '1.75rem',
            display: 'flex',
            alignItems: 'baseline',
            gap: '1rem'
          }}>
            <div style={{ fontSize: '2.2rem', fontWeight: 900, color: 'var(--primary)', fontFamily: "'Outfit', sans-serif" }}>
              {formatCurrency(currentPrice)}
            </div>
            {hasDiscount && (
              <>
                <div style={{ fontSize: '1.1rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                  {formatCurrency(product.price)}
                </div>
                <div style={{ background: 'var(--primary)', color: '#ffffff', fontWeight: 800, fontSize: '0.8rem', padding: '0.2rem 0.6rem', borderRadius: '4px' }}>
                  {t('save')} {formatCurrency(product.price - product.discountPrice)}
                </div>
              </>
            )}
          </div>

          {/* Quantity Selector & Cart / Buy Now Buttons */}
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden' }}>
              <button
                type="button"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                style={{ padding: '0.65rem 1rem', background: 'transparent', border: 'none', color: 'var(--text-main)', cursor: 'pointer', fontWeight: 800 }}
                disabled={product.stock === 0}
              >
                -
              </button>
              <span style={{ padding: '0.65rem 1rem', fontWeight: 700, color: 'var(--text-heading)', minWidth: '40px', textAlign: 'center' }}>
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
                style={{ padding: '0.65rem 1rem', background: 'transparent', border: 'none', color: 'var(--text-main)', cursor: 'pointer', fontWeight: 800 }}
                disabled={product.stock === 0 || quantity >= product.stock}
              >
                +
              </button>
            </div>

            <button
              onClick={handleAddToCart}
              className="btn btn-secondary"
              style={{ flex: 1, padding: '0.85rem 1.25rem', fontSize: '1rem' }}
              disabled={product.stock === 0}
            >
              <ShoppingCart size={18} /> {t('addToCart')}
            </button>

            <button
              onClick={handleBuyNow}
              className="btn btn-primary"
              style={{ flex: 1, padding: '0.85rem 1.25rem', fontSize: '1rem', fontWeight: 800 }}
              disabled={product.stock === 0}
            >
              <Zap size={18} /> {t('buyNow')}
            </button>
          </div>

          {/* Description */}
          <div style={{ marginBottom: '2rem' }}>
            <h3 style={{ fontSize: '1.1rem', color: 'var(--text-heading)', marginBottom: '0.5rem' }}>{t('description')}</h3>
            <p style={{ color: 'var(--text-main)', lineHeight: 1.7, fontSize: '0.95rem' }}>
              {displayDesc || 'Official brand authentic device with warranty.'}
            </p>
          </div>

          {/* Specifications */}
          {product.specifications && product.specifications.length > 0 && (
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', color: 'var(--text-heading)', marginBottom: '0.85rem' }}>{t('specifications')}</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
                {product.specifications.map((spec, i) => (
                  <div key={i} style={{ background: 'var(--bg-secondary)', padding: '0.6rem 0.85rem', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 700 }}>{spec.key}</span>
                    <strong style={{ color: 'var(--text-heading)' }}>{spec.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Related Products Section */}
      {relatedProducts.length > 0 && (
        <div>
          <h2 style={{ fontSize: '1.8rem', color: 'var(--text-heading)', marginBottom: '1.5rem' }}>
            {t('relatedProducts')}
          </h2>
          <div className="product-grid">
            {relatedProducts.map(p => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
