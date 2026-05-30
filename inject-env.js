const fs = require('fs');

// Fetch all secrets from Netlify environment variables
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';

// reCAPTCHA_SITE_KEY is now hardcoded in affiliate.html, no replacement needed
// reCAPTCHA_SECRET_KEY is server-side only and handled by Netlify functions

// Log what we're injecting
console.log('📋 Environment Variable Injection for Netlify:\n');
console.log(`✓ SUPABASE_URL: ${SUPABASE_URL ? '✅ SET' : '❌ MISSING'}`);
console.log(`✓ SUPABASE_ANON_KEY: ${SUPABASE_ANON_KEY ? '✅ SET' : '❌ MISSING'}`);
console.log(`✓ RECAPTCHA_SITE_KEY: ✅ HARDCODED`);
console.log(`✓ RECAPTCHA_SECRET_KEY: ${process.env.RECAPTCHA_SECRET_KEY ? '✅ SET' : '❌ MISSING (server-side only)'}`);
console.log(`✓ SUPABASE_SERVICE_ROLE_KEY: ${process.env.SUPABASE_SERVICE_ROLE_KEY ? '✅ SET' : '❌ MISSING (server-side only)'}`);
console.log('');

// Warn if critical variables are missing
const criticalVars = [SUPABASE_URL, SUPABASE_ANON_KEY];
if (criticalVars.some(v => !v)) {
  console.warn('⚠️  Some required environment variables are not set — placeholders will remain.\n');
}

// Inject into frontend files (only Supabase URLs, not reCAPTCHA keys which are hardcoded)
['affiliate.html', 'dashboard.html', 'credentials.html'].forEach(file => {
  if (!fs.existsSync(file)) {
    console.log(`⊘ Skipped ${file} (not found)`);
    return;
  }
  
  let content = fs.readFileSync(file, 'utf8');
  content = content.replaceAll('##SUPABASE_URL##', SUPABASE_URL);
  content = content.replaceAll('##SUPABASE_ANON_KEY##', SUPABASE_ANON_KEY);
  fs.writeFileSync(file, content, 'utf8');
  console.log(`✅ Injected env into ${file}`);
});

console.log('\n✨ Environment injection complete!\n');
console.log('Server-side only variables (set in Netlify for serverless functions):');
console.log('  • RECAPTCHA_SECRET_KEY → used in /api/verify-recaptcha endpoint');
console.log('  • SUPABASE_SERVICE_ROLE_KEY → used for admin operations\n');
