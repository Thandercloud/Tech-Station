import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Check, AlertTriangle, XCircle } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrency } from '../utils/currency';

export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const { t, lang } = useLanguage();
  const lowStockThreshold = 5;

  if (!product) return null;

  const displayName = (lang === 'bn' && product.nameBn) ? product.nameBn : product.name;
  const hasDiscount = product.discountPrice !== null && product.discountPrice !== undefined && product.discountPrice < product.price;
  const currentPrice = hasDiscount ? product.discountPrice : product.price;

  let stockBadge = null;
  if (product.stock === 0) {
    stockBadge = (
      <span className="badge badge-out-of-stock">
        <XCircle size={11} /> {t('outOfStock')}
      </span>
    );
  } else if (product.stock <= lowStockThreshold) {
    stockBadge = (
      <span className="badge badge-low-stock">
        <AlertTriangle size={11} /> {product.stock} {t('onlyLeft')}
      </span>
    );
  } else {
    stockBadge = (
      <span className="badge badge-in-stock">
        <Check size={11} /> {t('inStock')}
      </span>
    );
  }

  const defaultImage = 'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?auto=format&fit=crop&w=600&q=80';
  const imageUrl = product.images && product.images.length > 0 ? product.images[0] : defaultImage;

  return (
    <div className="product-card">
      <div className="product-card-img-wrap">
        <Link to={`/products/${product._id}`} style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <img src={imageUrl} alt={displayName} className="product-card-img" loading="lazy" />
        </Link>
        <div style={{ position: 'absolute', top: '8px', right: '8px' }}>
          {stockBadge}
        </div>
      </div>

      <div className="product-card-body">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.2rem' }}>
          <span className="product-brand">{product.brand}</span>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{product.category}</span>
        </div>

        <Link to={`/products/${product._id}`} style={{ textDecoration: 'none' }}>
          <h3 className="product-title" title={displayName}>{displayName}</h3>
        </Link>

        <div className="product-price-row">
          <span className="price-current">{formatCurrency(currentPrice)}</span>
          {hasDiscount && <span className="price-original">{formatCurrency(product.price)}</span>}
        </div>

        <div style={{ marginTop: 'auto', paddingTop: '0.6rem' }}>
          <button
            className={`btn ${product.stock === 0 ? 'btn-outline' : 'btn-primary'}`}
            style={{ width: '100%', padding: '0.55rem 0.75rem', fontSize: '0.86rem', borderRadius: 'var(--radius-sm)' }}
            disabled={product.stock === 0}
            onClick={() => addToCart(product, 1)}
          >
            <ShoppingCart size={15} />
            <span>{product.stock === 0 ? t('outOfStock') : t('addToCart')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
