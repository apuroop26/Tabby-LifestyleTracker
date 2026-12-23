// Vercel Serverless Function for self-service permanent account deletion.
// Verifies the caller's Supabase access token first, then deletes that exact
// authenticated user via Supabase Auth Admin API (which cascades all public tables).
module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = String(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
  const anonKey = String(process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  const secretKey = String(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!supabaseUrl || !anonKey || !secretKey) {
    return res.status(501).json({
      error: 'Server-side account deletion is not configured yet. Run the delete_user_account SQL function in Supabase or add SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY in Vercel Environment Variables.'
    });
  }

  const authHeader = req.headers.authorization || req.headers.Authorization || '';
  const match = String(authHeader).match(/^Bearer\s+(.+)$/i);
  const userToken = match && match[1] ? match[1].trim() : '';
  if (!userToken) {
    return res.status(401).json({ error: 'Missing bearer access token.' });
  }

  try {
    // 1. Verify caller identity directly with Supabase GoTrue using their JWT
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${userToken}`
      }
    });
    if (!userRes.ok) {
      return res.status(401).json({ error: 'Session invalid or expired. Please sign in again.' });
    }
    const user = await userRes.json();
    if (!user || !user.id) {
      return res.status(401).json({ error: 'Could not verify user account.' });
    }

    // 2. Delete only the verified user's auth record via Auth Admin API
    const adminHeaders = {
      apikey: secretKey,
      'Content-Type': 'application/json'
    };
    // Legacy service_role JWTs accept Bearer auth; sb_secret_ keys must only be sent in apikey
    if (!secretKey.startsWith('sb_secret_') && secretKey.split('.').length === 3) {
      adminHeaders.Authorization = `Bearer ${secretKey}`;
    }

    const delRes = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(user.id)}`, {
      method: 'DELETE',
      headers: adminHeaders
    });

    if (!delRes.ok) {
      const txt = await delRes.text();
      let msg = 'Failed to delete user from Supabase Auth.';
      try {
        const parsed = JSON.parse(txt);
        msg = parsed.msg || parsed.message || parsed.error_description || parsed.error || msg;
      } catch (e) {
        if (txt) msg = txt;
      }
      return res.status(delRes.status || 500).json({ error: msg });
    }

    return res.status(200).json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: (err && err.message) || 'Unexpected error deleting account.' });
  }
};
