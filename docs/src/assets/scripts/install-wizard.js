// Drives the install-wizard mixin (the "Setup" card): swaps pre-highlighted
// <template data-snippet> blocks when the Format/Usage selects change, and
// remembers the chosen tab + selects in localStorage across pages.
//
// Runs from the global block (before each page's PanelSet.init), so it can set the
// saved tab active before PanelSet reads the starting panel.
(function () {
	var KEY = 'panelset-docs:install-prefs';

	function load() {
		try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
	}
	function save(patch) {
		try { localStorage.setItem(KEY, JSON.stringify(Object.assign(load(), patch))); } catch (e) {}
	}

	function updatePanel(panel) {
		var source   = panel.dataset.iwSource;
		var formatEl = panel.querySelector('.iw-format');
		var usageEl  = panel.querySelector('.iw-usage');
		var outputEl = panel.querySelector('.iw-output');
		var langEl   = panel.querySelector('.iw-lang');
		var format = formatEl ? formatEl.value : (source === 'cdn' ? 'iife' : 'esm');
		var usage  = usageEl  ? usageEl.value  : 'api';
		var key    = source + ':' + format + ':' + usage;
		var tpl    = panel.querySelector('template[data-snippet="' + key + '"]');

		if (!tpl || !outputEl) return;
		if (langEl && tpl.dataset.lang) langEl.textContent = tpl.dataset.lang;
		outputEl.replaceChildren(tpl.content.cloneNode(true));
	}

	// Make the saved tab the active panel. Runs before PanelSet.init(), which reads
	// the .active panel as its starting one.
	function setActiveSource(wiz, source) {
		wiz.querySelectorAll('[role="tabpanel"]').forEach(function (panel) {
			var match = panel.dataset.iwSource === source;
			panel.hidden = !match;
			panel.classList.toggle('active', match);
		});
	}

	document.querySelectorAll('.install-wizard').forEach(function (wiz) {
		var prefs = load();
		var cardContent = wiz.querySelector('[data-panelset]');

		// Restore the saved tab + select values, then render every tab.
		if (prefs.source) setActiveSource(wiz, prefs.source);
		wiz.querySelectorAll('[role="tabpanel"]').forEach(function (panel) {
			var u = panel.querySelector('.iw-usage');
			var f = panel.querySelector('.iw-format');
			if (u && prefs.usage)  u.value = prefs.usage;
			if (f && prefs.format) f.value = prefs.format;
			updatePanel(panel);
		});

		// A select changed: keep the same choice on every tab, persist it, re-render.
		wiz.addEventListener('change', function (e) {
			var sel = e.target.closest && e.target.closest('select');
			if (!sel) return;
			if (sel.classList.contains('iw-usage')) {
				wiz.querySelectorAll('.iw-usage').forEach(function (s) { s.value = sel.value; });
				save({ usage: sel.value });
			} else if (sel.classList.contains('iw-format')) {
				wiz.querySelectorAll('.iw-format').forEach(function (s) { s.value = sel.value; });
				save({ format: sel.value });
			}
			wiz.querySelectorAll('[role="tabpanel"]').forEach(updatePanel);
		});

		// Persist the tab whenever PanelSet activates one (covers click + keyboard).
		if (cardContent) {
			cardContent.addEventListener('ps:activationcomplete', function () {
				var active = wiz.querySelector('[role="tabpanel"]:not([hidden])');
				if (active && active.dataset.iwSource) save({ source: active.dataset.iwSource });
			});
		}
	});
})();
