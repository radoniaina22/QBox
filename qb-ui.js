// Q.box — composants d'interface communs (style : design-system.css).
// Aucune donnée ni appel serveur : tout passe par les boutons existants de l'application.
//   QBoxUI.confirm(message, options) → Promise<boolean> : fenêtre de confirmation (remplace confirm()).
//   QBoxUI.toast(message, tone)      : notification brève en bas à droite (success, error, info).
//   QBoxUI.openPalette()             : recherche rapide des écrans (Ctrl+K, « / » ou bouton de l'en-tête).
//   Barre d'accès en bas de l'écran sur téléphone.
(function () {
    'use strict';

    const doc = document;
    const strip = text => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

    function el(tag, className, text) {
        const node = doc.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }
    function icon(name) {
        const node = el('i', `ph ${name}`);
        node.setAttribute('aria-hidden', 'true');
        return node;
    }

    // Garde le focus dans une fenêtre ouverte (Tab / Maj+Tab).
    function trapFocus(container, event) {
        if (event.key !== 'Tab') return;
        const focusable = [...container.querySelectorAll('button, input, [tabindex]:not([tabindex="-1"])')].filter(node => !node.disabled);
        if (!focusable.length) return;
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first.focus(); }
    }

    // ---------- Confirmation ----------
    const DANGER = /^(supprimer|retirer|abandonner|detruire|renvoyer|annuler)/;
    function confirmDialog(message, options = {}) {
        return new Promise(resolve => {
            const text = String(message || '');
            const plain = strip(text);
            const tone = options.tone || (DANGER.test(plain) ? 'danger' : 'primary');
            const verb = (text.match(/^([A-ZÀ-Ý][a-zà-ÿ]+)/) || [])[1];
            const confirmLabel = options.confirmLabel || (verb && /(er|ir|re)$/.test(verb) ? verb : 'Confirmer');
            const title = options.title || (tone === 'danger' ? 'Action à confirmer' : 'Confirmation');

            const overlay = el('div', 'qb-overlay qb-overlay-center');
            const dialog = el('div', 'qb-dialog qb-confirm');
            dialog.dataset.tone = tone;
            dialog.setAttribute('role', 'alertdialog');
            dialog.setAttribute('aria-modal', 'true');
            const titleId = `qb-confirm-title-${Date.now()}`;
            dialog.setAttribute('aria-labelledby', titleId);
            const body = el('div', 'qb-confirm-body');
            const badge = el('span', 'qb-confirm-icon');
            badge.append(icon(tone === 'danger' ? 'ph-warning' : 'ph-question'));
            const content = el('div');
            const heading = el('h2', '', title);
            heading.id = titleId;
            content.append(heading, el('p', '', text));
            body.append(badge, content);
            const actions = el('div', 'qb-confirm-actions');
            const cancel = el('button', 'qb-btn-secondary', options.cancelLabel || 'Annuler');
            cancel.type = 'button';
            const ok = el('button', tone === 'danger' ? 'qb-btn-danger' : 'qb-btn-primary', confirmLabel);
            ok.type = 'button';
            actions.append(cancel, ok);
            dialog.append(body, actions);
            overlay.append(dialog);
            const previous = doc.activeElement;
            let done = false;
            const close = value => {
                if (done) return;
                done = true;
                doc.removeEventListener('keydown', onKey, true);
                overlay.remove();
                if (previous && previous.focus) previous.focus();
                resolve(value);
            };
            const onKey = event => {
                if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(false); }
                else if (event.key === 'Enter' && doc.activeElement !== cancel) { event.preventDefault(); event.stopPropagation(); close(true); }
                else trapFocus(dialog, event);
            };
            cancel.addEventListener('click', () => close(false));
            ok.addEventListener('click', () => close(true));
            overlay.addEventListener('mousedown', event => { if (event.target === overlay) close(false); });
            doc.addEventListener('keydown', onKey, true);
            doc.body.append(overlay);
            (tone === 'danger' ? cancel : ok).focus();
        });
    }

    // ---------- Notifications ----------
    let toastHost = null;
    function toast(message, tone = 'success') {
        if (!message) return;
        if (!toastHost) {
            toastHost = el('div', 'qb-toasts no-print');
            toastHost.setAttribute('aria-live', 'polite');
            doc.body.append(toastHost);
        }
        const item = el('div', `qb-toast qb-toast-${tone}`);
        item.setAttribute('role', tone === 'error' ? 'alert' : 'status');
        item.append(icon(tone === 'error' ? 'ph-warning-circle' : tone === 'info' ? 'ph-info' : 'ph-check-circle'), el('span', '', message));
        toastHost.append(item);
        while (toastHost.children.length > 3) toastHost.firstElementChild.remove();
        const leave = () => { item.classList.add('is-leaving'); setTimeout(() => item.remove(), 260); };
        const timer = setTimeout(leave, tone === 'error' ? 7000 : 4200);
        item.addEventListener('click', () => { clearTimeout(timer); leave(); });
    }

    // ---------- Recherche rapide des écrans ----------
    function entries() {
        const list = [];
        for (const button of doc.querySelectorAll('.sidebar-nav .nav-item')) {
            if (button.disabled || button.closest('.postgres-hidden')) continue;
            const label = button.querySelector('span')?.textContent.trim();
            if (!label) continue;
            const group = button.closest('details')?.querySelector('summary span')?.textContent.trim() || 'Pilotage';
            const glyph = [...(button.querySelector('i')?.classList || [])].find(name => name.startsWith('ph-')) || 'ph-squares-four';
            list.push({label, group, icon:glyph, run:() => button.click()});
        }
        const actions = [
            ['#alerts-open', 'Mes alertes e-mail', 'ph-bell'],
            ['#password-open', 'Changer mon mot de passe', 'ph-key'],
            ['.qb-theme-toggle', 'Basculer le mode clair / sombre', 'ph-moon-stars']
        ];
        for (const [selector, label, glyph] of actions) {
            const target = doc.querySelector(selector);
            if (target && !target.closest('.postgres-hidden')) list.push({label, group:'Actions', icon:glyph, run:() => target.click()});
        }
        return list;
    }

    let palette = null;
    function closePalette() {
        if (!palette) return;
        doc.removeEventListener('keydown', palette.onKey, true);
        palette.overlay.remove();
        if (palette.previous && palette.previous.focus) palette.previous.focus();
        palette = null;
    }
    function openPalette() {
        if (palette || !doc.documentElement.classList.contains('qb-has-session')) return;
        const all = entries();
        const overlay = el('div', 'qb-overlay no-print');
        const dialog = el('div', 'qb-dialog');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-label', 'Recherche rapide');
        const search = el('div', 'qb-palette-search');
        const input = el('input');
        input.type = 'search';
        input.placeholder = 'Rechercher un écran ou une action…';
        input.setAttribute('aria-label', 'Rechercher un écran ou une action');
        input.setAttribute('role', 'combobox');
        input.setAttribute('aria-controls', 'qb-palette-list');
        input.setAttribute('aria-expanded', 'true');
        input.autocomplete = 'off';
        const esc = el('kbd', 'qb-kbd', 'Échap');
        search.append(icon('ph-magnifying-glass'), input, esc);
        const list = el('ul', 'qb-palette-list');
        list.id = 'qb-palette-list';
        list.setAttribute('role', 'listbox');
        const foot = el('div', 'qb-palette-foot');
        for (const [key, label] of [['↑ ↓', 'parcourir'], ['Entrée', 'ouvrir'], ['Ctrl K', 'ouvrir / fermer']]) {
            const hint = el('span');
            hint.append(el('kbd', 'qb-kbd', key), doc.createTextNode(label));
            foot.append(hint);
        }
        dialog.append(search, list, foot);
        overlay.append(dialog);

        let shown = [], index = 0;
        const select = next => {
            index = Math.max(0, Math.min(shown.length - 1, next));
            [...list.querySelectorAll('.qb-palette-item')].forEach((item, position) => {
                const active = position === index;
                item.setAttribute('aria-selected', active ? 'true' : 'false');
                if (active) { item.scrollIntoView({block:'nearest'}); input.setAttribute('aria-activedescendant', item.id); }
            });
        };
        const run = entry => { closePalette(); entry.run(); };
        const render = () => {
            const query = strip(input.value).trim();
            const words = query.split(/\s+/).filter(Boolean);
            shown = all.filter(entry => words.every(word => strip(`${entry.label} ${entry.group}`).includes(word)));
            list.replaceChildren();
            if (!shown.length) { list.append(el('li', 'qb-palette-empty', 'Aucun écran ne correspond à cette recherche.')); return; }
            let group = '';
            shown.forEach((entry, position) => {
                if (entry.group !== group) {
                    group = entry.group;
                    const header = el('li', 'qb-palette-group', group);
                    header.setAttribute('role', 'presentation');
                    list.append(header);
                }
                const item = el('li', 'qb-palette-item');
                item.id = `qb-palette-item-${position}`;
                item.setAttribute('role', 'option');
                item.append(icon(entry.icon), el('span', '', entry.label), el('small', '', entry.group));
                item.addEventListener('mousemove', () => { if (index !== position) select(position); });
                item.addEventListener('click', () => run(entry));
                list.append(item);
            });
            select(0);
        };
        const onKey = event => {
            if (event.key === 'Escape') { event.preventDefault(); closePalette(); }
            else if (event.key === 'ArrowDown') { event.preventDefault(); select(index + 1); }
            else if (event.key === 'ArrowUp') { event.preventDefault(); select(index - 1); }
            else if (event.key === 'Enter' && shown[index]) { event.preventDefault(); run(shown[index]); }
            else trapFocus(dialog, event);
        };
        input.addEventListener('input', render);
        overlay.addEventListener('mousedown', event => { if (event.target === overlay) closePalette(); });
        palette = {overlay, onKey, previous:doc.activeElement};
        doc.addEventListener('keydown', onKey, true);
        doc.body.append(overlay);
        render();
        input.focus();
    }

    // ---------- Barre d'accès en bas (téléphone) ----------
    function mountBottomBar() {
        if (doc.querySelector('.qb-bottom-bar')) return;
        const bar = el('nav', 'qb-bottom-bar no-print');
        bar.setAttribute('aria-label', 'Accès rapide');
        const items = [
            ['dashboard', 'Accueil', 'ph-house', () => doc.getElementById('nav-dashboard')?.click()],
            ['stocks', 'Stocks', 'ph-package', () => doc.getElementById('nav-stocks')?.click()],
            ['search', 'Rechercher', 'ph-magnifying-glass', openPalette],
            ['menu', 'Menu', 'ph-list', () => doc.getElementById('qb-menu-toggle')?.click()]
        ];
        for (const [key, label, glyph, action] of items) {
            const button = el('button');
            button.type = 'button';
            button.dataset.view = key;
            button.append(icon(glyph), el('span', '', label));
            button.addEventListener('click', action);
            bar.append(button);
        }
        doc.body.append(bar);
        const sync = () => {
            const view = (location.hash.match(/^#\/([\w-]+)/) || [])[1] || 'dashboard';
            for (const button of bar.querySelectorAll('button')) button.classList.toggle('is-active', button.dataset.view === view);
        };
        window.addEventListener('hashchange', sync);
        sync();
    }

    function start() {
        // Le bouton de thème (theme-toggle.js) rejoint les outils de l'en-tête.
        const tools = doc.getElementById('qb-header-tools');
        const placeTheme = () => {
            const theme = doc.querySelector('#main-app > main > header > .qb-theme-toggle');
            if (tools && theme) tools.append(theme);
        };
        placeTheme();
        setTimeout(placeTheme, 0);
        doc.getElementById('qb-search-open')?.addEventListener('click', openPalette);
        doc.addEventListener('keydown', event => {
            const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName || '') || event.target?.isContentEditable;
            if ((event.ctrlKey || event.metaKey) && strip(event.key) === 'k') {
                event.preventDefault();
                if (palette) closePalette(); else openPalette();
            } else if (event.key === '/' && !typing && !palette && !doc.querySelector('.qb-overlay')) {
                event.preventDefault();
                openPalette();
            }
        });
        mountBottomBar();
        mountTasks();
    }

    // ---------- Panneau « À faire » (contenu : 12-centre-de-taches.js) ----------
    function mountTasks() {
        const button = doc.getElementById('qb-tasks-open'), panel = doc.getElementById('qb-tasks-panel');
        if (!button || !panel) return;
        const setOpen = open => {
            panel.hidden = !open;
            button.setAttribute('aria-expanded', open ? 'true' : 'false');
            if (open) panel.querySelector('button')?.focus();
        };
        button.addEventListener('click', event => { event.stopPropagation(); setOpen(panel.hidden); });
        doc.addEventListener('mousedown', event => {
            if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) setOpen(false);
        });
        doc.addEventListener('keydown', event => {
            if (event.key === 'Escape' && !panel.hidden) { setOpen(false); button.focus(); }
        });
    }

    window.QBoxUI = {confirm:confirmDialog, toast, openPalette};
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start, {once:true});
    else start();
})();
