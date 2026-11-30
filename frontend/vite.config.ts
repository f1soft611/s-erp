import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  build: {
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /[\\/]node_modules[\\/](react|react-dom|react-router-dom)[\\/]/,
            },
            {
              name: 'vendor-emotion',
              test: /[\\/]node_modules[\\/]@emotion[\\/]/,
            },
            {
              name: 'vendor-mui-icons',
              test: /[\\/]node_modules[\\/]@mui[\\/]icons-material[\\/]/,
            },
            {
              name: 'vendor-mui-x',
              test: /[\\/]node_modules[\\/]@mui[\\/]x-[^\\/]+[\\/]/,
            },
            {
              name: 'vendor-mui',
              test: /[\\/]node_modules[\\/]@mui[\\/]/,
            },
            {
              name: 'vendor-exceljs',
              test: /[\\/]node_modules[\\/]exceljs[\\/]/,
            },
          ],
        },
      },
    },
  },

  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    // CI(GitHub Actions는 CI=true)는 기본 5초를 유지하고, 로컬 병렬 실행의 부하로 인한 시간 초과만 완화한다.
    testTimeout: process.env.CI ? 5000 : 20000,
    include: ['tests/**/*.{test,spec}.{js,jsx,ts,tsx}'],
    reporters: [
      'default',
      ['json', { outputFile: '.artifacts/vitest/report.json' }],
    ],
    outputFile: '.artifacts/vitest/report.json',

    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/.git/**',
      '**/coverage/**',
    ],
  },
});
