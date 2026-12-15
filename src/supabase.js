import { createClient } from '@supabase/supabase-js';

const env = import.meta.env;
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY;

export const configOk = Boolean(url && key);

// Never crash the whole page when keys are missing: show a clear banner instead.
if (!configOk) {
  const show = () => {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99;background:#b42318;color:#fff;padding:12px 16px;font:600 14px system-ui,sans-serif';
    d.textContent = 'Setup problem: this site is missing its Supabase keys (VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY). Add them in your hosting settings and redeploy.';
    document.body.prepend(d);
  };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', show) : show();
}

export const supabase = createClient(url || 'https://missing.invalid', key || 'missing');
