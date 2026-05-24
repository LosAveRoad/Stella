import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { apiHandler } from './src/server/api-handler';

export default defineConfig(({ mode }) => {
	// Load .env file manually for server-side access
	const env = loadEnv(mode, process.cwd(), '');
	// Inject VITE_ env vars into process.env for the dev server middleware
	for (const [key, value] of Object.entries(env)) {
		process.env[key] = value;
	}

	return {
		base: './',
		plugins: [react(), tailwindcss(), apiHandler()],
	};
});
