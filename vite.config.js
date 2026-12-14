import { defineConfig } from 'vite';
import { resolve } from 'path';

// Add each new page here as we build it (register, login, dashboard, admin...)
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        register: resolve(__dirname, 'register.html'),
        admin: resolve(__dirname, 'admin.html'),
        activate: resolve(__dirname, 'activate.html'),
        studentLogin: resolve(__dirname, 'student-login.html'),
        studentDashboard: resolve(__dirname, 'student-dashboard.html'),
      },
    },
  },
});
