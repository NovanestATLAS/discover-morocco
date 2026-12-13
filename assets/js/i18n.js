// Interface text for the site's scripts, in the page's language (<html lang="…">).
// English is the key; a missing translation shows the English text. Placeholders: {name}.
// Page text itself is translated by scripts/translate-pages.mjs from i18n/<lang>/*.txt.
export const LANG = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
export const LOCALE = { en: 'en-US', fr: 'fr-FR', es: 'es-ES' }[LANG] || 'en-US';

const STRINGS = {
  fr: {
    // Analytics banner
    'Cookie choice': 'Choix des cookies',
    'May we use Google Analytics cookies to count visits and see which pages help travellers? Nothing is loaded unless you accept. ':
      'Pouvons-nous utiliser les cookies de Google Analytics pour compter les visites et voir quelles pages aident les voyageurs\u00a0? Rien n\'est chargé sans votre accord. ',
    'Privacy notice': 'Politique de confidentialité',
    'Accept analytics': 'Accepter la mesure d\'audience',
    Decline: 'Refuser',
    // Budget
    'Enter valid numbers to see an estimate.': 'Saisissez des nombres valides pour obtenir une estimation.',
    '{n} traveller': '{n} voyageur',
    '{n} travellers': '{n} voyageurs',
    '{n} day': '{n} jour',
    '{n} days': '{n} jours',
    '{n} night': '{n} nuit',
    '{n} nights': '{n} nuits',
    'Indicative total: {range} for {who} over {span}': 'Total indicatif\u00a0: {range} pour {who} sur {span}',
    Budget: 'Petit budget',
    'Mid-range': 'Milieu de gamme',
    'Boutique / upscale': 'Boutique / haut de gamme',
    'Enter your own daily amount per person (MAD) to see a total.': 'Saisissez votre propre montant quotidien par personne (MAD) pour obtenir un total.',
    'Based on {per} per person, per day. Excludes international flights; adjust for transport, season and activities.':
      'Sur la base de {per} par personne et par jour. Hors vols internationaux\u00a0; à ajuster selon les transports, la saison et les activités.',
    // Planner
    'Marrakech': 'Marrakech',
    'Fes': 'Fès',
    'Chefchaouen': 'Chefchaouen',
    'Essaouira': 'Essaouira',
    'Rabat': 'Rabat',
    'Meknes & Volubilis': 'Meknès & Volubilis',
    'Tangier & Asilah': 'Tanger & Asilah',
    'Ouarzazate & Aït Benhaddou': 'Ouarzazate & Aït Benhaddou',
    'Imlil, Toubkal & Ouzoud': 'Imlil, Toubkal & Ouzoud',
    'Merzouga & the Sahara': 'Merzouga & le Sahara',
    'Guide suggests 2–4 days, longer with day trips.': 'Le guide conseille 2 à 4 jours, davantage avec des excursions.',
    'Guide suggests at least two nights; three for a comfortable pace.': 'Le guide conseille au moins deux nuits\u00a0; trois pour un rythme confortable.',
    'Guide suggests one or two nights, plus one for a mountain walk.': 'Le guide conseille une ou deux nuits, plus une pour une randonnée en montagne.',
    'Guide suggests two nights for a short break; three for a slower pace.': 'Le guide conseille deux nuits pour une courte escapade\u00a0; trois pour un rythme plus lent.',
    'Guide suggests one or two nights.': 'Le guide conseille une ou deux nuits.',
    'Guide suggests one or two nights, with half a day for Volubilis.': 'Le guide conseille une ou deux nuits, avec une demi-journée pour Volubilis.',
    'Guide suggests one or two nights, including Cap Spartel or Asilah.': 'Le guide conseille une ou deux nuits, Cap Spartel ou Asilah compris.',
    'Guide suggests one or two nights on the way to the desert.': 'Le guide conseille une ou deux nuits sur la route du désert.',
    'Guide suggests at least two days for the Toubkal climb.': 'Le guide conseille au moins deux jours pour l\'ascension du Toubkal.',
    'Guide suggests at least two nights in the region.': 'Le guide conseille au moins deux nuits dans la région.',
    'Add your first stop to start building a route.': 'Ajoutez votre première étape pour commencer à construire un itinéraire.',
    'All {n} nights are allocated.': 'Les {n} nuits sont toutes réparties.',
    '{n} night still to allocate.': '{n} nuit reste à répartir.',
    '{n} nights still to allocate.': '{n} nuits restent à répartir.',
    '{n} night over your trip length.': '{n} nuit de plus que la durée de votre voyage.',
    '{n} nights over your trip length.': '{n} nuits de plus que la durée de votre voyage.',
    'No Discover Morocco guide yet — research this stop separately.': 'Pas encore de guide Discover Morocco\u00a0: renseignez-vous séparément sur cette étape.',
    'Shorter than suggested. {hint}': 'Plus court que conseillé. {hint}',
    "Longer than the guide's suggestion — fine for a slower pace or day trips. {hint}": 'Plus long que ce que conseille le guide\u00a0: très bien pour un rythme plus lent ou des excursions. {hint}',
    'Nights in {place}': 'Nuits à {place}',
    nights: 'nuits',
    'Move {place} earlier': 'Avancer {place}',
    'Move {place} later': 'Reculer {place}',
    'Remove {place}': 'Retirer {place}',
    '{a} of {b}': '{a} sur {b}',
    '{summary}. Uses {basis} per person, per day, applied to each night. Excludes international flights.':
      '{summary}. Calculé avec {basis} par personne et par jour, appliqué à chaque nuit. Hors vols internationaux.',
    'your own daily amount': 'votre propre montant quotidien',
    'the “{style}” planning range': 'la fourchette «\u00a0{style}\u00a0»',
    'Enter your own daily amount per person (MAD) to see a budget.': 'Saisissez votre propre montant quotidien par personne (MAD) pour obtenir un budget.',
    'Google Maps links support up to {n} stops between start and finish; later middle stops are left out of the map link.':
      'Les liens Google Maps acceptent jusqu\'à {n} étapes entre le départ et l\'arrivée\u00a0; les étapes intermédiaires suivantes ne figurent pas dans le lien.',
    'Opens Google Maps with your stops in order. Check travel times and transport options there.':
      'Ouvre Google Maps avec vos étapes dans l\'ordre. Vérifiez-y les temps de trajet et les options de transport.',
    'Link copied. Anyone with the link sees this plan.': 'Lien copié. Toute personne disposant du lien voit ce plan.',
    'Copy failed — copy the address from your browser bar instead.': 'La copie a échoué\u00a0: copiez plutôt l\'adresse dans la barre de votre navigateur.',
    'Plan cleared.': 'Plan effacé.',
    '{place} was added to your plan.': '{place} a été ajouté à votre plan.',
    // Search
    'Type a word to search, for example taxi or Chefchaouen.': 'Tapez un mot à rechercher, par exemple taxi ou Chefchaouen.',
    'Top 25 results for “{q}”': 'Les 25 meilleurs résultats pour «\u00a0{q}\u00a0»',
    '{n} result for “{q}”': '{n} résultat pour «\u00a0{q}\u00a0»',
    '{n} results for “{q}”': '{n} résultats pour «\u00a0{q}\u00a0»',
    'No results for “{q}”. Try another spelling or a shorter word.': 'Aucun résultat pour «\u00a0{q}\u00a0». Essayez une autre orthographe ou un mot plus court.',
    'Search could not load. Please reload the page.': 'La recherche n\'a pas pu se charger. Veuillez recharger la page.',
    Home: 'Accueil',
  },
};

export function t(text, vars = {}) {
  const s = STRINGS[LANG]?.[text] ?? text;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}
