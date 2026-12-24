import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';
import { isSupabaseConfigured } from '../config/supabase.js';
import { UserRepo } from '../repositories/supabaseRepo.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const targetEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const targetPassword = process.env.ADMIN_PASSWORD || '';
const targetName = process.env.ADMIN_NAME || 'Tech Station Admin';

async function run() {
  if (!isSupabaseConfigured()) {
    throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before running upsertAdmin.');
  }
  if (!targetEmail || !targetPassword) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD environment variables (no hardcoded passwords).');
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(targetPassword, salt);

  const existing = await UserRepo.findByEmail(targetEmail, false);
  if (existing) {
    await UserRepo.updateById(existing.id, {
      name: targetName,
      passwordHash,
      role: 'admin'
    });
    console.log(`[Supabase] Updated existing admin user: ${targetEmail}`);
  } else {
    await UserRepo.create({
      name: targetName,
      email: targetEmail,
      passwordHash,
      role: 'admin'
    });
    console.log(`[Supabase] Created new admin user: ${targetEmail}`);
  }
}

run().catch((err) => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});
