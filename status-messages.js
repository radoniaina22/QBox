// Q.box — mise en forme commune des messages d'état (erreur, avertissement, succès, chargement, information).
// Les écrans écrivent leurs messages en texte simple (textContent) dans des éléments role="status" ;
// ce script observe ces éléments et leur donne un ton (attribut data-qb-tone) d'après le texte.
// Le style est dans status-messages.css. Un écran peut imposer le ton avec data-qb-tone-force.
(function () {
    'use strict';

    const SELECTOR = 'p[role="status"], span[role="status"], p[role="alert"], #signup-status, #password-status, #admin-name-status';
    // Éléments déjà dessinés comme des bandeaux propres : on n'y touche pas.
    const EXCLUDED = '.plan-validation-warning, .dv-banner, .stock-chart-message';

    const RULES = [
        // Chargement : « Chargement… », « Copie des données en cours… ».
        ['loading', /(…|\.\.\.)\s*$/],
        // Résultat partiel (« enregistrée, mais … ») : avant les succès.
        ['warning', /\bmais\b|partiel|filtres ont changé|appliquez les filtres|terminez ou annulez|patientez|attention|avertissement|hors ligne|pas encore configur/i],
        ['error', /impossible|indisponible|erreur|échec|echec|refus|invalide|introuvable|insuffisant|expirée|interdit|ne disposez pas|ne peut|ne doit|ne doivent|n[’']est pas|n[’']a pas pu|dépasse|vérifiez|renseignez|indiquez|sélectionnez|choisissez|doit (?:contenir|être|précéder)|seul un|aucun port|connexion a été interrompue|après une interruption|avant de recommencer|avant de réessayer|vérifier le résultat|avant une nouvelle/i],
        ['success', /enregistr(?:é|ée|és|ées)\b|soumis\b|validé|envoyé|créé|supprimé|exporté|mis à jour|copié|réussi|prêt|terminé|code .* lu\.|relu|chargé\.$|aperçu chargé/i]
    ];

    function toneOf(element, text) {
        const forced = element.getAttribute('data-qb-tone-force');
        if (forced) return forced;
        // Indices explicites laissés par les écrans existants.
        if (element.classList.contains('is-error')) return 'error';
        const color = (element.style && element.style.color || '').replace(/\s/g, '').toLowerCase();
        if (color === '#b91c1c' || color === 'rgb(185,28,28)') return 'error';
        if (color === '#166534' || color === 'rgb(22,101,52)') return /(…|\.\.\.)\s*$/.test(text) ? 'loading' : 'success';
        for (const [tone, pattern] of RULES) if (pattern.test(text)) return tone;
        // Comptes et horodatages (« 12 port(s) · Actualisé le … ») : simple mention discrète.
        if (/actualisé le|^\d|·|identifiant/i.test(text)) return 'neutral';
        return 'info';
    }

    function update(element) {
        if (element.matches(EXCLUDED)) return;
        const text = (element.textContent || '').trim();
        // Contenu structuré (liens, boutons…) ou vide : pas de bandeau.
        if (!text || element.children.length) {
            if (element.hasAttribute('data-qb-tone')) element.removeAttribute('data-qb-tone');
            delete element.dataset.qbText;
            return;
        }
        const tone = toneOf(element, text);
        const changed = element.getAttribute('data-qb-tone') !== tone || element.dataset.qbText !== text;
        if (!changed) return;
        element.dataset.qbText = text;
        element.setAttribute('data-qb-tone', tone);
        // Rejoue l'apparition douce à chaque nouveau message.
        element.classList.remove('qb-status-enter');
        void element.offsetWidth;
        element.classList.add('qb-status-enter');
        // Succès écrit hors de la vue (fenêtre refermée, bas de page) : notification brève (qb-ui.js).
        if (tone === 'success' && window.QBoxUI && !inView(element)) window.QBoxUI.toast(text, 'success');
    }

    function inView(element) {
        if (!element.getBoundingClientRect || element.offsetParent === null) return false;
        const box = element.getBoundingClientRect();
        return box.bottom > 0 && box.top < (window.innerHeight || 0) && box.width > 0;
    }

    const watched = new WeakSet();
    const observer = new MutationObserver(records => {
        const seen = new Set();
        for (const record of records) {
            const node = record.type === 'characterData' ? record.target.parentElement : record.target;
            const element = node && node.closest ? node.closest(SELECTOR) : null;
            if (element && !seen.has(element)) { seen.add(element); update(element); }
        }
    });

    function watch(element) {
        if (watched.has(element)) return;
        watched.add(element);
        observer.observe(element, {childList:true, characterData:true, subtree:true, attributes:true, attributeFilter:['class', 'style', 'data-qb-tone-force']});
        update(element);
    }

    function scan(root) {
        for (const element of (root || document).querySelectorAll(SELECTOR)) watch(element);
    }

    function start() {
        scan(document);
        // Messages ajoutés plus tard (fenêtres construites en JS) : nouvelle recherche quand le DOM grandit.
        let pending = false;
        new MutationObserver(() => {
            if (pending) return;
            pending = true;
            requestAnimationFrame(() => { pending = false; scan(document); });
        }).observe(document.body, {childList:true, subtree:true});
    }

    window.QBoxStatus = {toneOf, refresh: () => scan(document)};
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
    else start();
})();
