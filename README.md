# Tech Station – Premium Tech E-Commerce Website

> **Tagline:** Powering Your Digital World.  
> **Brand Identity:** Dark Navy (`#0B1120`) • Electric Blue (`#2563EB`) • Cyan (`#00E5FF`) • Purple (`#7C3AED`)

Tech Station is a full-stack, bilingual (English & Bangla) e-commerce platform built for electronics, smartphones, laptops, PC hardware, audio, and gadgets. It uses a responsive React 18 + Vite frontend (`client/`) with a Node.js/Express backend (`server/` & `api/`), integrated with **Supabase** and **Umami Analytics**, and deployed via **Vercel**.

---

## Features

- **Tech Station Branding:** Official hexagonal TS logo, favicons, PWA manifest, Open Graph metadata, and light/dark themes with dark navy, electric blue, cyan, and purple accents.
- **Bilingual Storefront (English & বাংলা):** Dynamic language switcher powered by `translations.js` with `Noto Sans Bengali` typography.
- **Guest Checkout & Order Memos:** Cash on Delivery (COD) checkout, 11-digit Bangladeshi phone validation, dynamic shipping charges, printable A4 memos/invoices (`TS-YYYY-XXXXXX`), and PDF generation.
- **Customer Order Tracking:** Lookup by Order ID / Memo Serial and phone number with live status timeline.
- **Admin Dashboard (`/admin`):** Role-based access control for managing products, categories, inventory alerts, orders, and store settings.
- **Supabase Integration:** Reusable frontend client (`client/src/lib/supabase.ts`) with safe error handling and server-side client (`server/config/supabase.js`).
- **Umami Analytics:** Privacy-first analytics loader and `trackEvent(eventName, eventData)` helper (`client/src/lib/analytics.ts`) with duplicate-injection protection.

---

## Tech Stack

- **Frontend:** React 18, Vite 5, React Router DOM 6, Lucide React
- **Backend:** Node.js, Express 4, JWT, Bcrypt, PDFKit
- **Database / Backend Service:** Supabase (`@supabase/supabase-js`)
- **Analytics:** Umami Analytics
- **Deployment:** Vercel (`outputDirectory: client/dist`)

---

## Database Setup (Supabase)

MongoDB/Mongoose has been completely removed. All API routes (`/api/auth`, `/api/products`, `/api/categories`, `/api/orders`, `/api/admin`) run strictly on **Supabase PostgreSQL** via `server/repositories/supabaseRepo.js`.

1. Open the SQL Editor for project `texgscrozgbeyoftzdiw`:
   https://supabase.com/dashboard/project/texgscrozgbeyoftzdiw/sql/new
2. Paste and execute [`server/db/supabase_schema.sql`](server/db/supabase_schema.sql).
   This creates all tables, indexes, atomic RPC functions (`next_memo_serial`, `decrement_product_stock`, `increment_product_stock`), Row Level Security (RLS) policies, and initial catalog seed rows idempotently.
3. Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-only), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_UMAMI_SCRIPT_URL`, `VITE_UMAMI_WEBSITE_ID`, and `JWT_SECRET` in Vercel Environment Variables.

## Environment Variables

Copy `.env.example` to `.env.local` (or configure in **Vercel → Settings → Environment Variables**):

```env
# Frontend (Vite)
VITE_SUPABASE_URL=https://texgscrozgbeyoftzdiw.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_UMAMI_SCRIPT_URL=https://cloud.umami.is/script.js
VITE_UMAMI_WEBSITE_ID=your_umami_website_id

# Backend (Server-side only — never expose service-role keys in frontend)
SUPABASE_URL=https://texgscrozgbeyoftzdiw.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
JWT_SECRET=your_secure_jwt_secret
```

---

## Local Development & Build

```bash
# Install root and client dependencies
npm install

# Run production build (installs & builds Vite client into client/dist)
npm run build

# Start backend server
npm start
```

---

## License

Developed for **Tech Station – Powering Your Digital World.**
