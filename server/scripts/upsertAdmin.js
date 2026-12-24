import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createClient } from '@supabase/supabase-js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const mongoUri = process.env.MONGODB_URI;
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

const targetEmail = process.env.ADMIN_EMAIL || 'admin@techstation.com';
const targetPassword = 'm@hin01935467658';
const targetName = 'Main Admin (Mahin)';

async function run() {
  console.log('1. Connecting to MongoDB Atlas...');
  await mongoose.connect(mongoUri, {
    dbName: process.env.MONGODB_DB_NAME || 'techstation',
    serverSelectionTimeoutMS: 15000
  });
  console.log('MongoDB Connected successfully!');

  const userSchema = new mongoose.Schema(
    {
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true, lowercase: true },
      passwordHash: { type: String, required: true },
      role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
      phone: { type: String, default: '' },
      address: { type: String, default: '' }
    },
    { timestamps: true }
  );

  const User = mongoose.models.User || mongoose.model('User', userSchema);

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(targetPassword, salt);

  const existing = await User.findOne({ email: targetEmail.toLowerCase() });
  let mongoResult;
  if (existing) {
    existing.name = targetName;
    existing.passwordHash = passwordHash;
    existing.role = 'admin';
    existing.phone = '01935467658';
    await existing.save();
    mongoResult = existing;
    console.log(`[MongoDB] Updated existing user to admin: ${existing.email}`);
  } else {
    mongoResult = await User.create({
      name: targetName,
      email: targetEmail.toLowerCase(),
      passwordHash,
      role: 'admin',
      phone: '01935467658',
      address: 'Dhaka, Bangladesh'
    });
    console.log(`[MongoDB] Created new admin user: ${mongoResult.email}`);
  }

  // Verify password match
  const testMatch = await bcrypt.compare(targetPassword, mongoResult.passwordHash);
  console.log(`[MongoDB] Password verification test: ${testMatch ? 'PASSED' : 'FAILED'}`);

  console.log('\n2. Upserting into Supabase PostgreSQL (public.users)...');
  const supabase = createClient(supabaseUrl, supabaseKey);

  const { data: supaExisting, error: selectErr } = await supabase
    .from('users')
    .select('id, email')
    .eq('email', targetEmail.toLowerCase())
    .maybeSingle();

  if (selectErr) {
    console.error('Supabase select error:', selectErr.message);
  }

  if (supaExisting) {
    const { data: updated, error: updateErr } = await supabase
      .from('users')
      .update({
        name: targetName,
        password_hash: passwordHash,
        role: 'admin',
        phone: '01935467658'
      })
      .eq('id', supaExisting.id)
      .select();

    if (updateErr) {
      console.error('Supabase update error:', updateErr.message);
    } else {
      console.log(`[Supabase] Successfully updated user ${targetEmail} as admin!`, updated);
    }
  } else {
    const { data: inserted, error: insertErr } = await supabase
      .from('users')
      .insert({
        name: targetName,
        email: targetEmail.toLowerCase(),
        password_hash: passwordHash,
        role: 'admin',
        phone: '01935467658'
      })
      .select();

    if (insertErr) {
      console.error('Supabase insert error:', insertErr.message);
    } else {
      console.log(`[Supabase] Successfully inserted user ${targetEmail} as admin!`, inserted);
    }
  }

  await mongoose.disconnect();
  console.log('\nAll done! Main admin successfully configured.');
}

run().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
