import express from 'express';
import { CategoryRepo } from '../repositories/supabaseRepo.js';

const router = express.Router();

// GET /api/categories - Public active categories from Supabase
router.get('/', async (req, res) => {
  try {
    const categories = await CategoryRepo.list({ activeOnly: true });
    res.json({
      success: true,
      count: categories.length,
      categories
    });
  } catch (error) {
    console.error('Fetch active categories error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode === 503 ? error.message : 'Failed to fetch categories.'
    });
  }
});

export default router;
