import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 720,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Rule 5: Normalize Windows backslashes so vendor & feature chunks never collapse into index.js
          const n = id.split('\\').join('/');
          if (
            n.includes('/node_modules/react/') ||
            n.includes('/node_modules/react-dom/') ||
            n.includes('/node_modules/scheduler/')
          ) {
            return 'react-vendor';
          }
          if (n.includes('/node_modules/three/')) {
            return 'three-vendor';
          }
          if (
            n.includes('/src/graphics/') ||
            n.includes('/src/engines/cleanroomActivityDirector') ||
            n.includes('/src/components/SiliconCleanroomStage3D')
          ) {
            return 'graphics-aaa';
          }
          if (
            n.includes('/src/engines/siliconEngine') ||
            n.includes('/src/i18n/translations')
          ) {
            return 'thermal-solver';
          }
          if (
            n.includes('/src/components/WorkbenchDeepLab') ||
            n.includes('/src/components/StaPowerTimingPanel') ||
            n.includes('/src/components/WaferYieldPanel') ||
            n.includes('/src/components/WaferYieldSvg') ||
            n.includes('/src/components/DisaggregationCostChart') ||
            n.includes('/src/components/UcieDefExportPanel') ||
            n.includes('/src/components/BspdnPowerEmPanel') ||
            n.includes('/src/components/HighNaWarpagePanel') ||
            n.includes('/src/components/ThermalHeatmap2D')
          ) {
            return 'workbench-deep';
          }
          return undefined;
        },
      },
    },
  },
});
