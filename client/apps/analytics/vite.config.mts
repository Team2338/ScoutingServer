/// <reference types='vitest' />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { nxReadySignal } from '@nx/vite/plugins/nx-ready-signal.plugin';

export default defineConfig({
	root: import.meta.dirname,
	cacheDir: '../../node_modules/.vite/apps/analytics',
	server: {
		open: true, // Open the browser automatically
		port: 3000,
		host: 'localhost'
	},
	preview: {
		port: 4300,
		host: 'localhost'
	},
	resolve: {
    tsconfigPaths: true, // Added for @mui
		conditions: ['mui-modern', 'module', 'browser', 'development|production']
	},
	plugins: [
		react(),
		nxReadySignal()
	],
	build: {
		outDir: '../../_build/analytics',
		emptyOutDir: true,
		reportCompressedSize: true,
		commonjsOptions: {
			transformMixedEsModules: true
		}
	},
	test: {
		watch: false,
		globals: true,
		environment: 'jsdom',
		include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
		reporters: ['default'],
		coverage: {
			reportsDirectory: '../../coverage/apps/analytics',
			provider: 'v8',
		},
	}
});
