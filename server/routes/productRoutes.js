import express from 'express';
import { ProductRepo } from '../repositories/supabaseRepo.js';

const router = express.Router();

// GET /api/products - Search, Filter, Sort Products from Supabase
router.get('/', async (req, res) => {
  try {
    const {
      search,
      category,
      brand,
      stock,
      sort,
      featured,
      minPrice,
      maxPrice,
      page = 1,
      limit = 20
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));

    const { products, total } = await ProductRepo.list({
      search,
      category,
      brand,
      stock,
      sort,
      featured,
      activeOnly: true,
      minPrice,
      maxPrice,
      page: pageNum,
      limit: limitNum
    });

    res.json({
      success: true,
      count: products.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum) || 1,
      products
    });
  } catch (error) {
    console.error('Fetch products error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode === 503 ? error.message : 'Failed to fetch products.'
    });
  }
});

// GET /api/products/featured
router.get('/featured', async (req, res) => {
  try {
    let { products } = await ProductRepo.list({
      activeOnly: true,
      featured: true,
      sort: 'newest',
      limit: 8
    });

    if (!products || products.length === 0) {
      ({ products } = await ProductRepo.list({
        activeOnly: true,
        sort: 'newest',
        limit: 8
      }));
    }

    res.json({ success: true, products });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to fetch featured products.' });
  }
});

// GET /api/products/best-sellers
router.get('/best-sellers', async (req, res) => {
  try {
    const { products } = await ProductRepo.list({
      activeOnly: true,
      sort: 'best_sellers',
      limit: 8
    });
    res.json({ success: true, products });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to fetch best seller products.' });
  }
});

// GET /api/products/new-arrivals
router.get('/new-arrivals', async (req, res) => {
  try {
    const { products } = await ProductRepo.list({
      activeOnly: true,
      sort: 'newest',
      limit: 8
    });
    res.json({ success: true, products });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to fetch new arrivals.' });
  }
});

// GET /api/products/categories - Category summary
router.get('/categories', async (req, res) => {
  try {
    const categories = await ProductRepo.distinctCategories();
    res.json({ success: true, categories });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: 'Failed to fetch categories.' });
  }
});

// GET /api/products/:id
router.get('/:id', async (req, res) => {
  try {
    const product = await ProductRepo.findById(req.params.id);
    if (!product || !product.active) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    res.json({ success: true, product });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode === 503 ? error.message : 'Product not found or invalid ID.'
    });
  }
});

export default router;
