// lang.js - English and Italian, for the Home screen, the photo page and its
// sign-in. The English text is the key; what is missing here stays English.
// The photo service sends this file with LANG_CHOSEN in front: the language
// chosen for TV Home, or '' for the one of the TV or phone itself.
'use strict';

var Lang = (function () {
  var IT = {
    // Home screen
    'All apps': 'Tutte le app', 'Apps': 'App', 'Inputs': 'Ingressi', 'Hidden': 'Nascoste',
    'Good morning': 'Buongiorno', 'Good afternoon': 'Buon pomeriggio', 'Good evening': 'Buonasera', 'Good night': 'Buonanotte',
    'Settings': 'Impostazioni', 'Gallery': 'Galleria', 'Live TV': 'TV in diretta',
    'if the TV asks, choose Allow': 'se la TV lo chiede, scegli Consenti',
    'Open in another way': 'Apri in un altro modo', "The remote's Menu key": 'Tasto Menu del telecomando', 'Full settings, network page': 'Impostazioni complete, pagina Rete',
    "Samsung's settings app": 'App Impostazioni di Samsung', 'Small settings bar': 'Barra rapida delle impostazioni',
    'Try them: the tile keeps the last one that opened': "Provali: il riquadro tiene l'ultimo che si è aperto",
    'The Menu key did not work': 'Il tasto Menu non ha funzionato', 'the old photo service still runs: restart the TV': 'è ancora attivo il vecchio servizio foto: riavvia la TV',
    'the TV does not allow it': 'la TV non lo consente', 'nobody chose Allow in time': 'nessuno ha scelto Consenti in tempo', "the TV's network remote is off": 'il telecomando di rete della TV è spento',
    'Opening {0}': 'Apro {0}', 'Switching to {0}': 'Passo a {0}', 'Could not open {0}': 'Impossibile aprire {0}',
    'use the settings button on the remote': 'usa il tasto impostazioni del telecomando',
    'no answer from the TV': 'la TV non risponde', 'not installed': 'non installata', 'refused': 'la TV non lo permette',
    'Show again': 'Mostra di nuovo', '{0} is back': '{0} si vede di nuovo',
    'Move': 'Sposta', 'Moving {0}': 'Sposto {0}', 'left / right, then OK': 'sinistra / destra, poi OK',
    'Remove from dock': 'Togli dal dock', '{0} is out of the dock': '{0} non è più nel dock', 'it stays in All apps': 'resta in Tutte le app',
    'Add to dock': 'Aggiungi al dock', 'The dock is full': 'Il dock è pieno', 'remove an app from it first': 'prima togli un\'app',
    '{0} is in the dock': '{0} è nel dock', 'left / right to place it, then OK': 'sinistra / destra per la posizione, poi OK',
    'Hide': 'Nascondi', 'The dock needs one app': 'Nel dock serve almeno un\'app', 'add another first': 'prima aggiungine un\'altra',
    '{0} is hidden': '{0} non si vede più', 'All apps, at the end: hold OK to show it again': 'in fondo a Tutte le app: tieni premuto OK per mostrarla',
    'Cancel': 'Annulla', 'Close': 'Chiudi', 'In the dock': 'Nel dock', 'In All apps': 'In Tutte le app', 'nothing connected': 'niente collegato', 'not reported by the TV': 'la TV non lo segnala', 'empty list': 'elenco vuoto', 'no HDMI in its list': 'nessun HDMI nel suo elenco',
    'Clock: 24-hour': 'Orologio: 24 ore', 'Clock: 12-hour': 'Orologio: 12 ore', 'Moving photos: on': 'Foto in movimento: sì', 'Moving photos: off': 'Foto in movimento: no',
    'Language: English': 'Lingua: Italiano',
    'Remove photo page password': 'Rimuovi la password delle foto', 'The password is removed': 'Password rimossa', 'Could not remove the password': 'Impossibile rimuovere la password',
    'set a new one on the photo page': 'puoi sceglierne una nuova dalla pagina delle foto', 'the photo service does not answer': 'il servizio foto non risponde',
    'Photos, names and more on your phone: {0}': 'Foto, nomi e altro dal telefono: {0}', 'The photo page is starting…': 'La pagina delle foto si sta avviando…', 'Demo in a browser': 'Demo nel browser',
    'IP address': 'Indirizzo IP', 'Photos': 'Foto',
    // photo page
    'TV Home Photos': 'Foto di TV Home', 'Connected': 'Connesso', 'TV not reachable': 'TV non raggiungibile', 'Sign out': 'Esci',
    'The background photos of the TV\'s Home screen, and a few settings.': 'Le foto di sfondo della schermata Home della TV e qualche impostazione.',
    'Drop photos here, or tap to choose': 'Trascina qui le foto o tocca per sceglierle',
    'Next, you choose which part of each photo the TV shows': 'Poi scegli quale parte di ogni foto mostra la TV',
    'Choose what the TV shows': 'Scegli cosa mostra la TV', 'Photo {0} of {1}': 'Foto {0} di {1}', 'Zoom': 'Zoom', 'Centre': 'Centra', 'Rotate': 'Ruota', 'Add': 'Aggiungi', 'Add all': 'Aggiungi tutte',
    'Drag the photo to move it, pinch or use the slider to zoom. The clock and the dock show where the TV puts them.': 'Trascina la foto per spostarla; per lo zoom usa due dita o il cursore. L\'orologio e il dock mostrano dove li mette la TV.',
    'Slideshow': 'Presentazione', 'Loading…': 'Caricamento…', 'Next photo after': 'Cambia foto ogni', 'How long each photo stays on the TV': 'Quanto resta ogni foto sulla TV',
    '1 hour': '1 ora', '{0} h': '{0} h', '{0} min': '{0} min', '{0} s': '{0} s',
    'Tap a photo to show it on the TV now. Drag to reorder, or select one and use': 'Tocca una foto per mostrarla subito sulla TV. Trascina per riordinare, oppure selezionane una e usa',
    'Home screen': 'Schermata Home', 'Name in the greeting': 'Nome nel saluto', '“Good evening, …”': '“Buonasera, …”', 'none': 'nessuno', 'e.g. PS5': 'es. PS5', 'e.g. Switch': 'es. Switch', 'Save': 'Salva',
    'Language': 'Lingua', 'On the TV and on this page': 'Sulla TV e su questa pagina', 'Automatic': 'Automatica',
    'Password': 'Password', 'New password': 'Nuova password', 'At least 4 characters': 'Almeno 4 caratteri', 'Set password': 'Imposta password', 'Remove password': 'Rimuovi password',
    '✓ New photo every {0}': '✓ Nuova foto ogni {0}', '{0} — tap to show on the TV, drag or use the arrow keys to reorder': '{0} — tocca per mostrarla sulla TV, trascina o usa le frecce per riordinare',
    'On TV': 'Sulla TV', 'Remove photo': 'Rimuovi foto',
    '1 photo · {1} each': '1 foto · {1}', '{0} photos · {1} each · drag to reorder': '{0} foto · {1} ciascuna · trascina per riordinare',
    'No photos of yours yet: the TV shows its built-in ones.': 'Ancora nessuna foto tua: la TV mostra quelle incluse.',
    '✓ Order saved': '✓ Ordine salvato', '✕ Could not save order': '✕ Impossibile salvare l\'ordine', '✓ On the TV in a few seconds': '✓ Tra qualche secondo sulla TV', '✓ Saved': '✓ Salvato',
    'Remove this photo from the TV?': 'Rimuovere questa foto dalla TV?', '✓ Removed': '✓ Rimossa',
    'the phone no longer gives access to it: choose it again': 'il telefono non permette più di leggerla: sceglila di nuovo',
    'a HEIC photo, which this browser cannot open: save it as JPEG first': 'una foto HEIC, che questo browser non apre: prima salvala come JPEG',
    'cannot read this picture': 'impossibile leggere questa immagine', 'cannot convert this picture': 'impossibile convertire questa immagine',
    'The TV keeps at most {0} photos. Remove some first.': 'La TV tiene al massimo {0} foto. Prima rimuovine qualcuna.',
    '{0} of {1} added': '{0} di {1} aggiunte', 'Not added — {0}': 'Non aggiunte — {0}',
    'Set. Each phone or computer signs in once.': 'Impostata. Ogni telefono o computer accede una volta sola.',
    'None: anyone on your home network can change the photos.': 'Nessuna: chiunque sia nella rete di casa può cambiare le foto.',
    'This TV gives TV Home no storage: photos and settings cannot be saved.': 'Questa TV non dà spazio a TV Home: foto e impostazioni non si possono salvare.',
    '✓ Password set': '✓ Password impostata', '✓ Password removed': '✓ Password rimossa', 'Remove the password?': 'Rimuovere la password?',
    // sign-in
    'TV Home Photos · Sign in': 'Foto di TV Home · Accedi', 'Sign in': 'Accedi', 'Enter the password to manage the TV\'s photos.': 'Inserisci la password per gestire le foto della TV.', 'The TV is not reachable.': 'La TV non è raggiungibile.',
    'Forgot it? On the TV: All apps, TV Home, Remove photo page password.': 'L\'hai dimenticata? Sulla TV: Tutte le app, TV Home, Rimuovi la password delle foto.',
    // what the photo service answers
    'sign in first': 'prima accedi', 'Too many wrong passwords. Try again in 15 minutes.': 'Troppe password sbagliate. Riprova tra 15 minuti.', 'Wrong password.': 'Password sbagliata.',
    'busy, try again in a moment': 'occupata, riprova tra un attimo', 'at least 4 characters': 'almeno 4 caratteri', 'no such photo': 'questa foto non c\'è più',
    'photo too big (15 MB at most)': 'foto troppo grande (massimo 15 MB)', 'at most 200 photos': 'al massimo 200 foto', 'no room: remove some photos first': 'spazio esaurito: prima rimuovi qualche foto',
    'the photo did not arrive whole': 'la foto non è arrivata intera', 'not a JPEG, PNG or WebP picture': 'non è un\'immagine JPEG, PNG o WebP',
    'the picture is damaged or has too many pixels (3840 x 2400 at most)': 'l\'immagine è danneggiata o ha troppi pixel (massimo 3840 x 2400)',
    'this TV gives TV Home no storage': 'questa TV non dà spazio a TV Home', 'no storage on this TV': 'nessuno spazio su questa TV', 'cannot save: {0}': 'impossibile salvare: {0}'
  };
  var own = String(navigator.language || 'en-GB'), chosen = '', fixed = null;

  function now() { return chosen || (/^it/i.test(own) ? 'it' : 'en'); }
  // t('Opening {0}', name)
  function t(text) {
    var values = arguments, saved = /^cannot save: ([^{].*)$/.exec(text);
    if (saved) return t('cannot save: {0}', t(saved[1]));
    var s = now() === 'it' && IT.hasOwnProperty(text) ? IT[text] : String(text);
    return s.replace(/\{(\d)\}/g, function (all, n) { return Number(n) + 1 in values ? values[Number(n) + 1] : all; });
  }
  // The texts written in the page itself, found once: later calls translate the same ones again.
  function page() {
    if (!fixed) {
      fixed = [];
      var walk = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT, null, false), n;
      while ((n = walk.nextNode())) if (n.data.trim() && !/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) fixed.push([n, 'data', n.data]);
      Array.prototype.forEach.call(document.querySelectorAll('[placeholder]'), function (e) { fixed.push([e, 'placeholder', e.placeholder]); });
    }
    document.documentElement.lang = now();
    fixed.forEach(function (f) { var core = f[2].trim(); f[0][f[1]] = f[2].replace(core, function () { return t(core); }); });
  }
  function set(v) { chosen = v === 'it' || v === 'en' ? v : ''; }
  // For the date: the TV's own way of writing it, unless another language was chosen.
  function locale() { return !chosen || own.toLowerCase().indexOf(chosen) === 0 ? own : chosen === 'it' ? 'it-IT' : 'en-GB'; }

  set(typeof LANG_CHOSEN === 'string' ? LANG_CHOSEN : '');
  return { t: t, now: now, page: page, set: set, locale: locale, italian: IT };
})();
var T = Lang.t;
