import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Product from './models/Product.js';
import Order from './models/Order.js';
import Category from './models/Category.js';
import Settings from './models/Settings.js';

dotenv.config();

export const seedDatabase = async (exitOnComplete = true) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    console.log('Seeding Tech Station database...');

    // Clear existing collections
    await User.deleteMany({});
    await Product.deleteMany({});
    await Order.deleteMany({});
    await Category.deleteMany({});
    await Settings.deleteMany({});

    // 0. Create Default Store Settings
    await Settings.create({
      storeName: 'Tech Station',
      tagline: 'Powering Your Digital World.',
      adminWhatsapp: '+8801700123456',
      supportPhone: '+880 1700-123456',
      supportEmail: 'support@techstation.com',
      storeAddress: 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh',
      googleSheetWebhookUrl: '',
      googleSheetSyncEnabled: true,
      insideDhakaShippingFee: 60,
      outsideDhakaShippingFee: 120,
      freeShippingThreshold: 5000,
      lastMemoSequence: 1
    });

    // 1. Create Seed Users
    const salt = await bcrypt.genSalt(10);
    const mainAdminPasswordHash = await bcrypt.hash('m@hin01935467658', salt);
    const adminPasswordHash = await bcrypt.hash('admin123', salt);
    const customerPasswordHash = await bcrypt.hash('customer123', salt);

    const mainAdmin = await User.create({
      name: 'Main Admin',
      email: process.env.ADMIN_NOTIFICATION_EMAIL || 'admin-alerts@techstation.com',
      passwordHash: mainAdminPasswordHash,
      role: 'admin',
      phone: '01935467658',
      address: 'Tech Station HQ, Dhaka'
    });

    const admin = await User.create({
      name: 'Tech Station Admin',
      email: 'admin@techstation.com',
      passwordHash: adminPasswordHash,
      role: 'admin',
      phone: '+1-800-555-ADMIN',
      address: 'Tech Station HQ, 100 Tech Park Way'
    });

    const customer = await User.create({
      name: 'Tanvir Hossain',
      email: 'customer@techstation.com',
      passwordHash: customerPasswordHash,
      role: 'customer',
      phone: '+880-1700-123456',
      address: 'House 42, Road 11, Banani, Dhaka, Bangladesh'
    });

    console.log('Users created:');
    console.log(`- Main Admin: ${mainAdmin.email}`);
    console.log(`- Admin: ${admin.email}`);
    console.log(`- Customer: ${customer.email}`);

    // 1.5 Create Seed Categories
    const categoriesData = [
      { name: 'Phones', nameBn: 'ফোন' },
      { name: 'Laptops', nameBn: 'ল্যাপটপ' },
      { name: 'PC Components', nameBn: 'পিসি উপাদান' },
      { name: 'Monitors', nameBn: 'মনিটর' },
      { name: 'Keyboards', nameBn: 'কিবোর্ড' },
      { name: 'Mice', nameBn: 'মাউস' },
      { name: 'Audio', nameBn: 'অডিও' },
      { name: 'Storage', nameBn: 'স্টোরেজ' },
      { name: 'Smart Devices', nameBn: 'স্মার্ট ডিভাইস' },
      { name: 'Accessories', nameBn: 'এক্সেসরিজ' }
    ];

    const seededCategories = await Category.insertMany(
      categoriesData.map((item, i) => ({
        name: item.name,
        nameBn: item.nameBn,
        slug: item.name.toLowerCase().replace(/\s+/g, '-'),
        active: true,
        displayOrder: i + 1
      }))
    );
    console.log(`Created ${seededCategories.length} categories in MongoDB.`);

    // 2. Create Tech Products
    const products = [
      {
        name: 'Apple iPhone 15 Pro Max 256GB',
        nameBn: 'অ্যাপল আইফোন ১৫ প্রো ম্যাক্স ২৫৬জিবি',
        brand: 'Apple',
        category: 'Phones',
        description: 'Titanium design, A17 Pro chip, customizable Action button, and the most powerful iPhone camera system ever.',
        descriptionBn: 'টাইটানিয়াম ডিজাইন, এ১৭ প্রো চিপ, অ্যাকশন বাটন এবং আইফোনের সবচেয়ে শক্তিশালী ক্যামেরা সিস্টেম।',
        price: 1199,
        discountPrice: 1149,
        stock: 15,
        sku: 'BGC-PHN-IP15PM',
        images: ['https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Display', value: '6.7" Super Retina XDR OLED 120Hz' },
          { key: 'Processor', value: 'Apple A17 Pro (3nm)' },
          { key: 'Storage', value: '256GB NVMe' },
          { key: 'Camera', value: '48MP Main + 12MP Telephoto 5x + 12MP Ultra Wide' }
        ],
        featured: true,
        active: true
      },
      {
        name: 'Samsung Galaxy S24 Ultra 512GB',
        nameBn: 'স্যামসাং গ্যালাক্সি এস২৪ আল্ট্রা ৫১২জিবি',
        brand: 'Samsung',
        category: 'Phones',
        description: 'Welcome to the era of mobile AI. With Galaxy AI in your hands, unleash whole new levels of creativity, productivity and possibility.',
        descriptionBn: 'মোবাইল এআই যুগে স্বাগতম। গ্যালাক্সি এআই ও এস-পেন সহ প্রিমিয়াম ফ্ল্যাগশিপ ক্যামেরা ও সর্বোচ্চ পারফরম্যান্স।',
        price: 1299,
        discountPrice: 1249,
        stock: 10,
        sku: 'BGC-PHN-S24U',
        images: ['https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Display', value: '6.8" Dynamic AMOLED 2X 120Hz' },
          { key: 'Processor', value: 'Snapdragon 8 Gen 3 for Galaxy' },
          { key: 'Camera', value: '200MP Quad Camera System with S-Pen' }
        ],
        featured: true,
        active: true
      },
      {
        name: 'MacBook Pro 16-inch M3 Max 36GB',
        nameBn: 'ম্যাকবুক প্রো ১৬-ইঞ্চি এম৩ ম্যাক্স ৩৬জিবি',
        brand: 'Apple',
        category: 'Laptops',
        description: 'Mind-blowing performance with the M3 Max chip. Up to 22 hours of battery life. Liquid Retina XDR display.',
        descriptionBn: 'এম৩ ম্যাক্স চিপের অবিশ্বাস্য পারফরম্যান্স, ২২ ঘণ্টা ব্যাটারি লাইফ এবং লিকুইড রেটিনা এক্সডিআর ডিসপ্লে।',
        price: 3499,
        discountPrice: null,
        stock: 8,
        sku: 'BGC-LAP-MBP16',
        images: ['https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Chip', value: 'Apple M3 Max 16-core CPU, 40-core GPU' },
          { key: 'RAM', value: '36GB Unified Memory' },
          { key: 'SSD', value: '1TB Ultra-fast NVMe' }
        ],
        featured: true,
        active: true
      },
      {
        name: 'ASUS ROG Zephyrus G16 OLED Gaming Laptop',
        brand: 'ASUS',
        category: 'Laptops',
        description: 'Ultra-thin AI Gaming Laptop featuring Intel Core Ultra 9, RTX 4080 GPU, and 240Hz ROG Nebula OLED display.',
        price: 2699,
        discountPrice: 2499,
        stock: 6,
        sku: 'BGC-LAP-G16',
        images: ['https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'CPU', value: 'Intel Core Ultra 9 185H' },
          { key: 'GPU', value: 'NVIDIA GeForce RTX 4080 12GB' },
          { key: 'Screen', value: '16" 2.5K 240Hz OLED' }
        ],
        featured: true,
        active: true
      },
      {
        name: 'NVIDIA GeForce RTX 4090 Founders Edition 24GB',
        brand: 'NVIDIA',
        category: 'PC Components',
        description: 'The ultimate GeForce GPU. It brings an enormous leap in performance, efficiency, and AI-powered graphics with DLSS 3.',
        price: 1599,
        discountPrice: null,
        stock: 3, // LOW STOCK TRIGGER
        sku: 'BGC-PCC-RTX4090',
        images: ['https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'VRAM', value: '24GB GDDR6X' },
          { key: 'CUDA Cores', value: '16,384' },
          { key: 'Architecture', value: 'Ada Lovelace' }
        ],
        featured: true,
        active: true
      },
      {
        name: 'Intel Core i9-14900K Desktop Processor',
        brand: 'Intel',
        category: 'PC Components',
        description: '24 Cores (8 P-cores + 16 E-cores) up to 6.0 GHz unlocked desktop processor for high-performance gaming and content creation.',
        price: 549,
        discountPrice: 519,
        stock: 12,
        sku: 'BGC-PCC-I914900K',
        images: ['https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Cores / Threads', value: '24 Cores / 32 Threads' },
          { key: 'Max Boost', value: '6.0 GHz Intel Thermal Velocity Boost' },
          { key: 'Socket', value: 'LGA1700' }
        ],
        featured: false,
        active: true
      },
      {
        name: 'Sony WH-1000XM5 Wireless Noise Canceling Headphones',
        brand: 'Sony',
        category: 'Audio',
        description: 'Industry-leading noise canceling headphones with two processors and 8 microphones for unparalleled call quality and sound.',
        price: 399,
        discountPrice: 349,
        stock: 18,
        sku: 'BGC-AUD-XM5',
        images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Battery Life', value: 'Up to 30 hours' },
          { key: 'Noise Canceling', value: 'HD Noise Canceling Processor QN1' },
          { key: 'Weight', value: '250 grams' }
        ],
        featured: true,
        active: true
      },
      {
        name: 'Logitech G502 HERO High Performance Gaming Mouse',
        brand: 'Logitech',
        category: 'Mice',
        description: 'HERO 25K Sensor, 11 Programmable Buttons, Adjustable Weights, LIGHTSYNC RGB lighting.',
        price: 79,
        discountPrice: 49,
        stock: 0, // OUT OF STOCK TRIGGER FOR ADMIN ALERT
        sku: 'BGC-MIC-G502',
        images: ['https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Sensor', value: 'HERO 25,600 DPI' },
          { key: 'Buttons', value: '11 programmable buttons' },
          { key: 'RGB', value: 'LIGHTSYNC RGB' }
        ],
        featured: false,
        active: true
      },
      {
        name: 'Keychron Q1 Pro Wireless Custom Mechanical Keyboard',
        brand: 'Keychron',
        category: 'Keyboards',
        description: 'QMK/VIA wireless custom mechanical keyboard with full aluminum body, double-gasket design, and hot-swappable switches.',
        price: 199,
        discountPrice: null,
        stock: 3, // LOW STOCK TRIGGER FOR ADMIN ALERT
        sku: 'BGC-KBD-Q1PRO',
        images: ['https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Layout', value: '75% Compact' },
          { key: 'Connectivity', value: 'Bluetooth 5.1 & Type-C Cable' },
          { key: 'Switches', value: 'Keychron K Pro Mechanical' }
        ],
        featured: true,
        active: true
      },
      {
        name: 'Samsung 990 PRO 2TB NVMe M.2 SSD',
        brand: 'Samsung',
        category: 'Storage',
        description: 'Blazing read speeds up to 7450 MB/s. PCIe Gen 4.0 expansion for high-performance PCs and PlayStation 5.',
        price: 229,
        discountPrice: 179,
        stock: 4, // LOW STOCK TRIGGER FOR ADMIN ALERT
        sku: 'BGC-STR-990PRO2',
        images: ['https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Sequential Read', value: 'Up to 7,450 MB/s' },
          { key: 'Sequential Write', value: 'Up to 6,900 MB/s' },
          { key: 'Form Factor', value: 'M.2 2280' }
        ],
        featured: false,
        active: true
      },
      {
        name: 'LG UltraGear 34-inch OLED Curved Gaming Monitor',
        brand: 'LG',
        category: 'Monitors',
        description: '34" WQHD (3440 x 1440) 240Hz 0.03ms OLED Curved Gaming Monitor with NVIDIA G-SYNC Compatibility.',
        price: 1299,
        discountPrice: 999,
        stock: 5,
        sku: 'BGC-MON-LG34OLED',
        images: ['https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Resolution', value: '3440 x 1440 WQHD' },
          { key: 'Refresh Rate', value: '240Hz' },
          { key: 'Response Time', value: '0.03ms GtG OLED' }
        ],
        featured: true,
        active: true
      },
      {
        name: 'Apple Watch Ultra 2 GPS + Cellular 49mm',
        brand: 'Apple',
        category: 'Smart Devices',
        description: 'The ultimate sports and adventure watch. Brightest Apple display ever, S9 SiP, and double tap gesture.',
        price: 799,
        discountPrice: 769,
        stock: 14,
        sku: 'BGC-SMT-AWU2',
        images: ['https://images.unsplash.com/photo-1510017803434-a899398421b3?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Case', value: '49mm Titanium Case' },
          { key: 'Display', value: '3000 nits Always-On Retina' },
          { key: 'Water Resistance', value: '100m Water Resistant' }
        ],
        featured: false,
        active: true
      },
      {
        name: 'Anker 737 Power Bank 24,000mAh 140W',
        brand: 'Anker',
        category: 'Accessories',
        description: 'Ultra-powerful 3-port portable charger with smart digital display and 140W fast charging capability for laptops and phones.',
        price: 149,
        discountPrice: 109,
        stock: 25,
        sku: 'BGC-ACC-ANK737',
        images: ['https://images.unsplash.com/photo-1609592424089-22a8627e366e?auto=format&fit=crop&w=800&q=80'],
        specifications: [
          { key: 'Capacity', value: '24,000 mAh' },
          { key: 'Max Output', value: '140W Power Delivery 3.1' },
          { key: 'Display', value: 'Color Smart Digital Display' }
        ],
        featured: false,
        active: true
      }
    ];

    const createdProducts = await Product.insertMany(products);
    console.log(`Created ${createdProducts.length} tech products.`);

    // 3. Create Sample Order
    const rtxProduct = createdProducts.find(p => p.sku === 'BGC-PCC-RTX4090');
    const xm5Product = createdProducts.find(p => p.sku === 'BGC-AUD-XM5');

    const sampleOrder = await Order.create({
      orderId: 'TS-2026-DEMO01',
      memoSerial: 'TS-2026-000001',
      customer: customer._id,
      customerName: customer.name,
      customerPhone: customer.phone,
      whatsappPhone: '+8801700123456',
      imoPhone: '+8801700123456',
      shippingAddress: customer.address,
      district: 'Dhaka',
      area: 'Banani',
      deliveryInstructions: 'Please deliver during business hours.',
      preferredContactMethod: 'WhatsApp',
      items: [
        {
          product: rtxProduct._id,
          name: rtxProduct.name,
          nameBn: 'এনভিডিয়া জিফোর্স আরটিএক্স ৪০৯০ ২৪জিবি',
          brand: rtxProduct.brand,
          price: rtxProduct.price,
          quantity: 1,
          image: rtxProduct.images[0],
          sku: rtxProduct.sku
        },
        {
          product: xm5Product._id,
          name: xm5Product.name,
          nameBn: 'সোনি ডব্লিউএইচ-১০০০এক্সএম৫ ওয়্যারলেস হেডফোন',
          brand: xm5Product.brand,
          price: xm5Product.discountPrice || xm5Product.price,
          quantity: 1,
          image: xm5Product.images[0],
          sku: xm5Product.sku
        }
      ],
      subtotal: rtxProduct.price + (xm5Product.discountPrice || xm5Product.price),
      shippingFee: 0,
      discount: 0,
      total: rtxProduct.price + (xm5Product.discountPrice || xm5Product.price),
      paymentMethod: 'Cash on Delivery (COD)',
      paymentStatus: 'Unpaid',
      status: 'Processing',
      statusHistory: [
        {
          status: 'Pending',
          note: 'Order placed by customer via Cash on Delivery',
          changedAt: new Date(Date.now() - 3600000 * 2)
        },
        {
          status: 'Confirmed',
          note: 'Order confirmed by Tech Station team after phone verification',
          changedAt: new Date(Date.now() - 3600000)
        },
        {
          status: 'Processing',
          note: 'Items packaged and ready for courier pickup',
          changedAt: new Date()
        }
      ],
      adminNotes: 'Verified customer over phone.'
    });

    console.log(`Sample order created: #${sampleOrder.orderId} (Memo: ${sampleOrder.memoSerial})`);
    console.log('Database seeding completed successfully!');
    if (exitOnComplete) {
      process.exit(0);
    }
  } catch (error) {
    console.error('Database seeding error:', error);
    if (exitOnComplete) {
      process.exit(1);
    }
  }
};

const isDirectRun = process.argv[1] && (process.argv[1].endsWith('seed.js') || process.argv[1].includes('seed'));
if (isDirectRun) {
  seedDatabase(true);
}
