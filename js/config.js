/* ==========================================================================
   Tabby — Runtime Configuration (Supabase URL & Public Anon Key)
   On Vercel, /env-config.json rewrites automatically to /api/config which reads
   your Vercel Environment Variables (SUPABASE_URL & SUPABASE_ANON_KEY).
   For quick local testing without Vercel, you may optionally fill values below.
   ========================================================================== */

(function () {
  window.TABBY_CONFIG = window.TABBY_CONFIG || {
    supabaseUrl: '',
    supabaseAnonKey: ''
  };

  window.loadTabbyConfig = async function loadTabbyConfig() {
    if (window.TABBY_CONFIG.supabaseUrl && window.TABBY_CONFIG.supabaseAnonKey) {
      return window.TABBY_CONFIG;
    }
    if (!window.location.protocol.startsWith('http')) {
      return window.TABBY_CONFIG;
    }
    try {
      const endpoints = ['/env-config.json'];
      const host = window.location.hostname;
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        endpoints.push('/api/config');
      }
      for (const endpoint of endpoints) {
        const res = await fetch(endpoint, { cache: 'no-store' });
        if (!res.ok) continue;
        const data = await res.json();
        if (data && data.supabaseUrl && data.supabaseAnonKey) {
          window.TABBY_CONFIG = {
            supabaseUrl: String(data.supabaseUrl).replace(/\/+$/, ''),
            supabaseAnonKey: String(data.supabaseAnonKey).trim()
          };
          break;
        }
      }
    } catch (e) {
      // Graceful fallback to local/guest mode
    }
    return window.TABBY_CONFIG;
  };
})();
