import { defineConfig } from 'vite';
import { resolve } from "path";
import { readFileSync } from "fs";
import vituum from "vituum";
import pug from '@vituum/vite-plugin-pug';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import { highlight, highlightTemplate } from './src/build/highlight.js';

const navData = JSON.parse(readFileSync(new URL('./src/data/nav.json', import.meta.url), 'utf-8'));
const SITE_URL = 'https://martinomagnifico.github.io/panelset/';
// The version of the library, for the docs as `version`.
const { version } = JSON.parse(readFileSync(resolve(import.meta.dirname, '../package.json'), 'utf8'));

export default defineConfig(({ mode }) => {
	const isDev = mode === 'development';
    const isProd = mode === 'production';

	return {
		base: isProd ? '/panelset/' : '/',
		build: {
	        outDir: "dist",
	        emptyOutDir: false,
			// Browsers that support light-dark(), so the build does not rewrite it.
			cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5', 'ios17.5'],
	        rollupOptions: {
	            input: [
					resolve(import.meta.dirname, "src/views/**/[!_]*.pug"),
	                resolve(import.meta.dirname, "src/assets/styles/[!_]*.scss"),
	                resolve(import.meta.dirname, "src/assets/scripts/[!_]*.js")
	            ],
	            output: {
	                entryFileNames: (chunkInfo) => {
	                    if (chunkInfo.name === 'main') {
	                        return "assets/scripts/main.js";
	                    }
	                    if (chunkInfo.name === 'copybutton') {
	                        return "assets/scripts/copybutton.js";
	                    }
	                    return "assets/scripts/[name].js";
	                },
	                assetFileNames: (assetInfo) => {
	                    if (/\.css$/.test(assetInfo.names[0])) {
	                        return "assets/style/[name].[ext]";
	                    }
	                    return "assets/[name].[ext]";
	                },
	            }
	        },
	    },
		plugins: [
			{
				name: 'og-url',
				transformIndexHtml(html, ctx) {
					const path = (ctx.path || '/')
						.replace(/^\//, '')
						.replace(/^src\/views\//, '')
						.replace(/\.pug\.html$/, '.html');
					const url = SITE_URL + (path === 'index.html' ? '' : path);
					return html.replace(
						'<meta property="og:type"',
						`<meta property="og:url" content="${url}">\n<link rel="canonical" href="${url}">\n<meta property="og:type"`
					);
				},
			},
			{
				name: 'pug-full-reload',
				configureServer(server) {
					server.watcher.add(resolve(import.meta.dirname, 'src/**/*.pug'));
					server.watcher.add(resolve(import.meta.dirname, 'src/data/*.json'));
				},
				handleHotUpdate({ file, server, modules }) {
					// The pug plugin reads src/data/*.json again on each render, so the docs follow size.json.
					if (file.endsWith('.pug') || /src\/data\/[^/]+\.json$/.test(file)) {
						modules.forEach(mod => server.moduleGraph.invalidateModule(mod));
						server.moduleGraph.invalidateAll();
						const hot = server.hot ?? server.ws;
						setTimeout(() => hot.send({ type: 'full-reload' }), 150);
					}
				}
			},
            viteStaticCopy({
                targets: [
                { src: '../dist/panelset.js', dest: 'lib' },
                { src: '../dist/panelset.css', dest: 'lib' }
                ]
            }),
			vituum({
	            pages: {
	                dir: "src/views",
	                normalizeBasePath: true,
	            },
	        }),
	        pug({
	            root: "src",
				globals: {
					isProd: isProd,
					basePath: isProd ? '/panelset/' : '/',
					siteUrl: SITE_URL, // absolute, for Open Graph: a relative og:image is ignored
					url: (h) => (isProd ? '/panelset/' : '/') + String(h).replace(/^\//, ''),
					sidebar: navData,
					version,
					highlight,
					highlightTemplate,
				},
	            options: {
	                pretty: true,
	                cache: false,
	                doctype: 'html',
	            }
	        })
		],
	    server: {
	        host: true,
	        open: "index.html",
	    },
		css: {
	        preprocessorOptions: {
	            scss: {
	                api: "modern"
	            }
	        }
	    },
		resolve: {
			alias: {
				'panelset': isDev
					? resolve(import.meta.dirname, '../src/js/index.ts')
					: resolve(import.meta.dirname, '../dist/panelset.mjs')
			}
		}
	};
});