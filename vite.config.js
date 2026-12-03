import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { defineConfig } from 'vite';

// Agrupa las dependencias de node_modules en chunks de vendor estables para que
// el entry (app.js) no supere el límite de 500 kB y el navegador pueda cachear
// React e Inertia entre deploys. Las páginas ya se cargan con import.meta.glob (lazy).
function vendorChunk(id) {
    if (!id.includes('node_modules')) {
        return undefined;
    }

    if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) {
        return 'vendor-react';
    }

    if (/node_modules\/(@inertiajs|axios|qs|lodash-es|laravel-precognition)\//.test(id)) {
        return 'vendor-inertia';
    }

    return 'vendor';
}

export default defineConfig(({ isSsrBuild }) => ({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            ssr: 'resources/js/ssr.jsx',
            refresh: true,
        }),
        react(),
        tailwindcss(),
    ],
    build: {
        rollupOptions: {
            output: isSsrBuild ? {} : { manualChunks: vendorChunk },
        },
    },
    esbuild: {
        jsx: 'automatic',
    },
    server: {
        host: '0.0.0.0',
        port: Number(process.env.VITE_PORT) || 5174,
        strictPort: true,
        hmr: {
            host: 'localhost',
            port: Number(process.env.VITE_PORT) || 5174,
        },
    },
}));
