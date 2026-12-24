import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { isSupabaseConfigured } from './config/supabase.js';
import {
  SettingsRepo,
  UserRepo,
  CategoryRepo,
  ProductRepo
} from './repositories/supabaseRepo.js';

dotenv.config();

export const seedDatabase = async (exitOnComplete = true) => {
  try {
    if (!isSupabaseConfigured()) {
      throw new Error(
        'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment before running seed.'
      );
    }

    console.log('Seeding Tech Station Supabase database...');

    // 1. Ensure default store settings exist
    await SettingsRepo.upsert({
      storeName: 'Tech Station',
      tagline: 'Powering Your Digital World.',
      adminWhatsapp: '+8801700123456',
      supportPhone: '+880 1700-123456',
      supportEmail: 'support@techstation.com',
      storeAddress: 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh',
      googleSheetSyncEnabled: true,
      insideDhakaShippingFee: 60,
      outsideDhakaShippingFee: 120,
      freeShippingThreshold: 5000
    });

    // 2. Seed Users (idempotent; only creates if email does not exist)
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'admin123';
    const customerPassword = process.env.SEED_CUSTOMER_PASSWORD || 'customer123';
    const salt = await bcrypt.genSalt(10);

    const seedUsers = [
      {
        name: 'Tech Station Admin',
        email: process.env.ADMIN_EMAIL || 'admin@techstation.com',
        passwordHash: await bcrypt.hash(adminPassword, salt),
        role: 'admin',
        phone: '+880-1700-123456',
        address: 'Tech Station HQ, Dhaka'
      },
      {
        name: 'Tanvir Hossain',
        email: 'customer@techstation.com',
        passwordHash: await bcrypt.hash(customerPassword, salt),
        role: 'customer',
        phone: '01700123456',
        address: 'House 42, Road 11, Banani, Dhaka, Bangladesh'
      }
    ];

    for (const u of seedUsers) {
      const existing = await UserRepo.findByEmail(u.email, false);
      if (!existing) {
        await UserRepo.create(u);
        console.log(`Created user: ${u.email} (${u.role})`);
      }
    }

    // 3. Seed Categories (idempotent)
    const categoriesData = [
      { name: 'Phones', nameBn: 'স্মার্টফোন', displayOrder: 1 },
      { name: 'Laptops', nameBn: 'ল্যাপটপ', displayOrder: 2 },
      { name: 'PC Components', nameBn: 'পিসি উপাদান', displayOrder: 3 },
      { name: 'Monitors', nameBn: 'মনিটর', displayOrder: 4 },
      { name: 'Keyboards', nameBn: 'কিবোর্ড', displayOrder: 5 },
      { name: 'Mice', nameBn: 'মাউস', displayOrder: 6 },
      { name: 'Audio', nameBn: 'অডিও', displayOrder: 7 },
      { name: 'Storage', nameBn: 'স্টোরেজ', displayOrder: 8 },
      { name: 'Smartwatches', nameBn: 'স্মার্টওয়াচ', displayOrder: 9 },
      { name: 'Accessories', nameBn: 'এক্সেসরিজ', displayOrder: 10 }
    ];

    for (const cat of categoriesData) {
      const existing = await CategoryRepo.findByNameInsensitive(cat.name);
      if (!existing) {
        await CategoryRepo.create(cat);
      }
    }
    console.log('Categories verified/seeded in Supabase.');

    // 4. Seed Products (idempotent by SKU)
    const products = [
      {
        name: 'Apple iPhone 15 Pro Max 256GB',
        nameBn: 'অ্যাপল আইফোন ১৫ প্রো ম্যাক্স ২৫৬জিবি',
        brand: 'Apple',
        category: 'Phones',
        description: 'Titanium design, A17 Pro chip, customizable Action button, and pro camera system.',
        descriptionBn: 'টাইটানিয়াম ডিজাইন, এ১৭ প্রো চিপ এবং প্রো ক্যামেরা সিস্টেম।',
        price: 1199,
        discountPrice: 1149,
        stock: 15,
        sku: 'TS-PHN-IP15PM',
        images: ['https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Display', value: '6.7" Super Retina XDR OLED 120Hz' },
          { key: 'Processor', value: 'Apple A17 Pro (3nm)' }
        ],
        featured: true,
        active: true
      },
      {
        name: 'Samsung Galaxy S24 Ultra 512GB',
        nameBn: 'স্যামসাং গ্যালাক্সি এস২৪ আল্ট্রা ৫১২জিবি',
        brand: 'Samsung',
        category: 'Phones',
        description: 'Galaxy AI flagship smartphone with 200MP quad camera and S-Pen.',
        descriptionBn: 'গ্যালাক্সি এআই এবং ২০০এমপি ক্যামেরা সহ ফ্ল্যাগশিপ স্মার্টফোন।',
        price: 1299,
        discountPrice: 1249,
        stock: 10,
        sku: 'TS-PHN-S24U',
        images: ['https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Display', value: '6.8" Dynamic AMOLED 2X 120Hz' },
          { key: 'Processor', value: 'Snapdragon 8 Gen 3' }
        ],
        featured: true,
        active: true
      },
      {
        name: 'MacBook Pro 16-inch M3 Max 36GB',
        nameBn: 'ম্যাকবুক প্রো ১৬-ইঞ্চি এম৩ ম্যাক্স ৩৬জিবি',
        brand: 'Apple',
        category: 'Laptops',
        description: 'Mind-blowing performance with the M3 Max chip and Liquid Retina XDR display.',
        descriptionBn: 'এম৩ ম্যাক্স চিপ ও লিকুইড রেটিনা এক্সডিআর ডিসপ্লে।',
        price: 3499,
        discountPrice: null,
        stock: 8,
        sku: 'TS-LAP-MBP16',
        images: ['https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Chip', value: 'Apple M3 Max' },
          { key: 'RAM', value: '36GB Unified Memory' }
        ],
        featured: true,
        active: true
      },
      {
        name: 'Sony WH-1000XM5 Wireless Headphones',
        nameBn: 'সোনি ডব্লিউএইচ-১০০০এক্সএম৫ হেডফোন',
        brand: 'Sony',
        category: 'Audio',
        description: 'Industry-leading noise canceling headphones with up to 30 hours battery life.',
        descriptionBn: '৩০ ঘণ্টা ব্যাটারি লাইফ সহ নয়েজ ক্যানসেলিং হেডফোন।',
        price: 399,
        discountPrice: 349,
        stock: 18,
        sku: 'TS-AUD-XM5',
        images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Battery Life', value: 'Up to 30 hours' },
          { key: 'Weight', value: '250 grams' }
        ],
        featured: true,
        active: true
      }
    ];

    for (const p of products) {
      const existing = await ProductRepo.findBySku(p.sku);
      if (!existing) {
        await ProductRepo.create(p);
      }
    }
    console.log('Products verified/seeded in Supabase.');
    console.log('Tech Station Supabase seeding completed successfully!');
    if (exitOnComplete) process.exit(0);
  } catch (error) {
    console.error('Database seeding error:', error);
    if (exitOnComplete) process.exit(1);
  }
};

const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirectRun) {
  seedDatabase(true);
}
