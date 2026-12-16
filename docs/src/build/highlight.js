import { bundledThemes, createHighlighter } from 'shiki';

const LANG_ALIASES = {
	html: 'html',
	css: 'css',
	js: 'js',
	javascript: 'js',
	ts: 'ts',
	typescript: 'ts',
	md: 'md',
	markdown: 'md',
	bash: 'bash',
	sh: 'bash',
	shell: 'bash',
	json: 'json',
	plaintext: 'text',
	text: 'text',
};

// Scopes rendered at font-weight: 600, matching the original docs theme.
const SEMIBOLD_SCOPES = [
	'entity.name.tag',
	'support.type.property-name.css',
	'variable.css',
	'keyword.control',
	'keyword.other',
	'storage.type',
	'storage.modifier',
	'entity.name.function',
	'entity.name.class',
	'entity.name.type',
	'entity.name.section',
	'markup.heading',
];

const withSemibold = (theme) => ({
	...theme,
	tokenColors: [...theme.tokenColors, { scope: SEMIBOLD_SCOPES, settings: { fontStyle: 'bold' } }],
});

const lightTheme = withSemibold((await bundledThemes['github-light']()).default);
const darkTheme = withSemibold((await bundledThemes['github-dark']()).default);

const highlighter = await createHighlighter({
	themes: [lightTheme, darkTheme],
	langs: ['html', 'css', 'js', 'ts', 'md', 'bash', 'json'],
});

// Strip common leading indentation from multi-line strings.
function dedent(source) {
	const lines = String(source).replace(/^\n+|\n+$/g, '').split('\n');
	const indent = lines
		.filter((line) => line.trim().length > 0)
		.reduce((min, line) => Math.min(min, line.match(/^\s*/)?.[0].length ?? 0), Infinity);
	return indent === Infinity ? String(source).trim() : lines.map((line) => line.slice(indent)).join('\n');
}

function resolveLang(lang) {
	return LANG_ALIASES[String(lang || 'html').toLowerCase()] || 'text';
}

// Convert Shiki's bold font-weight marker to a CSS class so CSS sets 600 and dimmed lines can reset it to 400.
const semiboldTransformer = {
	span(node) {
		const style = String(node.properties.style || '');
		if (!style.includes('font-weight:bold')) return;
		node.properties.style = style.replace(/;?--shiki-(?:light|dark)-font-weight:bold/g, '').replace(/^;/, '');
		this.addClassToHast(node, 'sb');
	},
};

// Parse line range strings like "2-6" or "1, 4-8" into a Shiki line transformer.
function lineRangeTransformer(range) {
	if (!range) return [];
	const active = new Set();
	for (const part of String(range).split(',')) {
		const [start, end = start] = part.trim().split('-').map(Number);
		for (let line = start; line <= end; line++) active.add(line);
	}
	return [
		{
			pre(node) {
				this.addClassToHast(node, 'has-highlighted-lines');
			},
			line(node, lineNumber) {
				if (active.has(lineNumber)) {
					this.addClassToHast(node, 'highlighted');
				}
			},
		},
	];
}

// Synchronous highlighter exposed to Pug globals.
export function highlight(code, lang = 'html', highlightLines = '') {
	return highlighter.codeToHtml(dedent(code), {
		lang: resolveLang(lang),
		themes: {
			light: lightTheme.name,
			dark: darkTheme.name,
		},
		defaultColor: false,
		transformers: [semiboldTransformer, ...lineRangeTransformer(highlightLines)],
	});
}

// Template highlighter that turns __TOKEN_NAME__ placeholders into live-updatable spans.
export function highlightTemplate(code, lang = 'html', highlightLines = '') {
	return highlight(code, lang, highlightLines).replace(
		/__([A-Z0-9_]+)__/g,
		(_, key) => `<span data-token="${key.toLowerCase()}"></span>`
	);
}
