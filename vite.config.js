import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'path';

// Writes robots.txt + sitemap.xml and fills in the real domain for canonical / share links.
// Set VITE_SITE_URL (for example https://scholarsbridge.com.ng) in your hosting settings.
function seo(site) {
  return {
    name: 'sb-seo',
    transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', site),
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10);
      this.emitFile({ type: 'asset', fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\nDisallow: /activate.html\n${site ? `\nSitemap: ${site}/sitemap.xml\n` : ''}` });
      if (!site) { this.warn('VITE_SITE_URL is not set: canonical links, share images and the sitemap need your real domain.'); return; }
      const url = (path, freq, pri) => `  <url>\n    <loc>${site}${path}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${freq}</changefreq>\n    <priority>${pri}</priority>\n  </url>`;
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${url('/', 'weekly', '1.0')}\n${url('/register.html', 'monthly', '0.8')}\n${url('/free-mock.html', 'monthly', '0.7')}\n</urlset>\n` });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const raw = env.VITE_SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + env.VERCEL_PROJECT_PRODUCTION_URL : '');
  const site = raw.replace(/\/+$/, '');
  return {
    plugins: [seo(site)],
    build: {
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          register: resolve(__dirname, 'register.html'),
          admin: resolve(__dirname, 'admin.html'),
          activate: resolve(__dirname, 'activate.html'),
          studentLogin: resolve(__dirname, 'student-login.html'),
          studentDashboard: resolve(__dirname, 'student-dashboard.html'),
          mocks: resolve(__dirname, 'mocks.html'),
          mockExam: resolve(__dirname, 'mock-exam.html'),
          mockReview: resolve(__dirname, 'mock-review.html'),
          attend: resolve(__dirname, 'attend.html'),
          videos: resolve(__dirname, 'videos.html'),
          freeMock: resolve(__dirname, 'free-mock.html'),
          freeMockExam: resolve(__dirname, 'free-mock-exam.html'),
          forgotPassword: resolve(__dirname, 'forgot-password.html'),
          resetPassword: resolve(__dirname, 'reset-password.html'),
        },
      },
    },
  };
});
