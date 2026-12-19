/// <reference types='vitest' />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { nxReadySignal } from '@nx/vite/plugins/nx-ready-signal.plugin';

export default defineConfig({
	root: import.meta.dirname,
	cacheDir: '../../node_modules/.vite/apps/pitscout',
	server: {
		open: true,
		port: 3000,
		host: 'localhost',
	},
	preview: {
		port: 4300,
		host: 'localhost',
	},
	resolve: {
    tsconfigPaths: true, // Added for @mui
		conditions: ['mui-modern', 'module', 'browser', 'development|production']
	},
	plugins: [
		react(),
		nxReadySignal(),
		VitePWA({
			injectRegister: null, // Manually register the service worker
			manifest: false,
			strategies: 'injectManifest',
			srcDir: 'src',
			filename: 'service-worker.ts',
			includeAssets: ['manifest.json', 'logos/*.{png,ico,svg,jpg,gif,webp}']
		})
	],
	build: {
		outDir: '../../_build/pitscout',
		emptyOutDir: true,
		reportCompressedSize: true,
		commonjsOptions: {
			transformMixedEsModules: true,
		},
	},
	test: {
		watch: false,
		globals: true,
		environment: 'jsdom',
		include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
		reporters: ['default'],
		coverage: {
			reportsDirectory: '../../coverage/apps/pitscout',
			provider: 'v8',
		},
	}
});
