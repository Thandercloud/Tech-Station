import express from 'express';
import Product from '../models/Product.js';

const router = express.Router();

// GET /api/products - Search, Filter, Sort Products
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

    const query = { active: true };

    // Search filter
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { nameBn: searchRegex },
        { brand: searchRegex },
        { category: searchRegex },
        { sku: searchRegex },
        { description: searchRegex },
        { descriptionBn: searchRegex }
      ];
    }

    // Category filter
    if (category && category !== 'All' && category !== 'all') {
      query.category = category;
    }

    // Brand filter
    if (brand && brand !== 'All' && brand !== 'all') {
      query.brand = brand;
    }

    // Stock availability filter
    if (stock === 'in_stock') {
      query.stock = { $gt: 0 };
    } else if (stock === 'out_of_stock') {
      query.stock = 0;
    }

    // Featured filter
    if (featured === 'true') {
      query.featured = true;
    }

    // Price range filter
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice && !isNaN(Number(minPrice))) {
        query.price.$gte = Number(minPrice);
      }
      if (maxPrice && !isNaN(Number(maxPrice))) {
        query.price.$lte = Number(maxPrice);
      }
    }

    // Sorting
    let sortOptions = { createdAt: -1 };
    if (sort === 'price_asc') {
      sortOptions = { price: 1 };
    } else if (sort === 'price_desc') {
      sortOptions = { price: -1 };
    } else if (sort === 'name_asc') {
      sortOptions = { name: 1 };
    } else if (sort === 'newest') {
      sortOptions = { createdAt: -1 };
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const totalProducts = await Product.countDocuments(query);
    const products = await Product.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNum);

    res.json({
      success: true,
      count: products.length,
      total: totalProducts,
      page: pageNum,
      pages: Math.ceil(totalProducts / limitNum) || 1,
      products
    });
  } catch (error) {
    console.error('Fetch products error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch products.' });
  }
});

// GET /api/products/featured
router.get('/featured', async (req, res) => {
  try {
    let products = await Product.find({ active: true, featured: true })
      .limit(8)
      .sort({ createdAt: -1 });

    // Fallback if not enough featured products
    if (!products || products.length === 0) {
      products = await Product.find({ active: true })
        .limit(8)
        .sort({ createdAt: -1 });
    }

    res.json({ success: true, products });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch featured products.' });
  }
});

// GET /api/products/best-sellers
router.get('/best-sellers', async (req, res) => {
  try {
    // Return top products by stock or rating/featured, limit 8
    const products = await Product.find({ active: true })
      .sort({ stock: -1, price: -1 })
      .limit(8);

    res.json({ success: true, products });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch best seller products.' });
  }
});

// GET /api/products/new-arrivals
router.get('/new-arrivals', async (req, res) => {
  try {
    const products = await Product.find({ active: true })
      .sort({ createdAt: -1 })
      .limit(8);

    res.json({ success: true, products });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch new arrivals.' });
  }
});

// GET /api/products/categories - Category summary
router.get('/categories', async (req, res) => {
  try {
    const categories = await Product.distinct('category', { active: true });
    res.json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch categories.' });
  }
});

// GET /api/products/:id
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product || !product.active) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    res.json({ success: true, product });
  } catch (error) {
    res.status(404).json({ success: false, message: 'Product not found or invalid ID.' });
  }
});

export default router;
