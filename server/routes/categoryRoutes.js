import express from 'express';
import Category from '../models/Category.js';

const router = express.Router();

// GET /api/categories - Public active categories
router.get('/', async (req, res) => {
  try {
    const categories = await Category.find({ active: true })
      .sort({ displayOrder: 1, name: 1 });

    res.json({
      success: true,
      count: categories.length,
      categories
    });
  } catch (error) {
    console.error('Fetch active categories error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch categories.' });
  }
});

export default router;
