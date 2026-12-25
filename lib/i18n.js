// Every text the app shows, per language. Used by both the pages and the API routes.
export const LANGUAGES = { en: 'English', de: 'Deutsch' };

const en = {
  greeting: (name) => `Hello ${name},`,
  today: 'Today', wardrobe: 'Wardrobe', settings: 'Settings',
  all: 'All', clothes: 'Clothes', jewelry: 'Jewelry', shoes: 'Shoes',
  // Today
  emptyTitle: 'Your wardrobe is empty',
  emptyText: 'Add photos of your clothes, shoes and jewelry in the Wardrobe tab. Your first outfit will be waiting here.',
  weather: (w) => `${w.now}° and ${w.condition} in ${w.place.split(',')[0]}, high ${w.high}°, low ${w.low}°, ${w.rainChance}% chance of rain`,
  noCity: 'Add your city in Settings to get outfits that fit the weather.',
  outfitHeading: "Today's outfit", changeHeading: 'Change the outfit', historyHeading: 'Your changes today',
  isNew: 'New', notOwned: 'Not in your wardrobe yet', addOne: 'Add a photo',
  making: "Putting today's outfit together…",
  noOutfit: 'No outfit yet',
  tryAgain: 'Try again',
  piecesGone: 'These pieces are no longer in your wardrobe. Ask for something else.',
  hint: 'Pick one, or write what you want. The photos update.',
  changing: 'Changing the outfit…',
  added: 'Added', removed: 'Removed', same: 'Same pieces as before',
  quick: [
    ['Warmer', 'Make it warmer.'],
    ['More casual', 'Make it more casual.'],
    ['Dressier', 'Make it dressier.'],
    ['Something else', 'Show me a different outfit.'],
  ],
  askLabel: 'Or write it yourself', askPlaceholder: 'I have a dinner tonight…', change: 'Change',
  startOver: 'Start over', startOverConfirm: "Clear today's changes and get a new outfit?",
  // Wardrobe
  analyzing: (i, n) => `Analyzing photo ${i} of ${n}…`,
  tagFailed: (e) => `Saved, but couldn't auto-tag a photo: ${e}`,
  itemName: 'Item name', removeConfirm: (name) => `Remove "${name}"?`,
  categoryLabel: 'Category for new photos', detect: 'Detect category',
  addAs: { clothes: 'Add as clothes', jewelry: 'Add as jewelry', shoes: 'Add as shoes' },
  addPhotos: 'Add photos', rename: 'Rename', remove: 'Remove',
  nothing: 'Nothing here yet. Add photos of your clothes, jewelry and shoes.',
  noneOf: { clothes: 'No clothes yet.', jewelry: 'No jewelry yet.', shoes: 'No shoes yet.' },
  // Settings and login
  language: 'Language', city: 'City (for the weather)', cityPlaceholder: 'e.g. Izmir',
  preferences: 'Style preferences and instructions',
  preferencesPlaceholder: 'e.g. I love earth tones, hate itchy wool, prefer flats on workdays, always keep jewelry minimal…',
  save: 'Save', saved: 'Saved.',
  password: 'Password', signIn: 'Sign in', wrongPassword: 'Wrong password',
  // Errors
  generic: 'Something went wrong', notSignedIn: 'Not signed in',
  addFirst: 'Add some photos to your wardrobe first',
  suggestFailed: (e) => `Couldn't put an outfit together: ${e}`,
  changeFailed: (e) => `Couldn't change the outfit: ${e}`,
  emptyMessage: 'Empty message', noFile: 'No file uploaded',
  badType: 'Use a JPEG, PNG, WebP or GIF photo', tooBig: 'Photo is larger than 10 MB',
  untitled: 'Untitled item',
};

const CONDITIONS_DE = {
  'clear sky': 'klarer Himmel', 'mostly clear': 'überwiegend klar', 'partly cloudy': 'teilweise bewölkt', overcast: 'bedeckt',
  fog: 'Nebel', 'freezing fog': 'gefrierender Nebel',
  'light drizzle': 'leichter Nieselregen', drizzle: 'Nieselregen', 'heavy drizzle': 'starker Nieselregen',
  'freezing drizzle': 'gefrierender Nieselregen', 'heavy freezing drizzle': 'starker gefrierender Nieselregen',
  'light rain': 'leichter Regen', rain: 'Regen', 'heavy rain': 'starker Regen',
  'freezing rain': 'gefrierender Regen', 'heavy freezing rain': 'starker gefrierender Regen',
  'light snow': 'leichter Schneefall', snow: 'Schneefall', 'heavy snow': 'starker Schneefall', 'snow grains': 'Schneegriesel',
  'light showers': 'leichte Schauer', showers: 'Schauer', 'violent showers': 'heftige Schauer',
  'snow showers': 'Schneeschauer', 'heavy snow showers': 'starke Schneeschauer',
  thunderstorm: 'Gewitter', 'thunderstorm with hail': 'Gewitter mit Hagel',
  'severe thunderstorm with hail': 'schweres Gewitter mit Hagel', unknown: 'unbekannt',
};

const de = {
  greeting: (name) => `Hallo ${name},`,
  today: 'Heute', wardrobe: 'Schrank', settings: 'Einstellungen',
  all: 'Alle', clothes: 'Kleidung', jewelry: 'Schmuck', shoes: 'Schuhe',
  emptyTitle: 'Dein Kleiderschrank ist leer',
  emptyText: 'Füge unter „Schrank“ Fotos von Kleidung, Schuhen und Schmuck hinzu. Dein erstes Outfit wartet dann hier.',
  weather: (w) => `${w.place.split(',')[0]}: ${w.now}°, ${CONDITIONS_DE[w.condition] || w.condition}, max. ${w.high}°, min. ${w.low}°, ${w.rainChance} % Regenwahrscheinlichkeit`,
  noCity: 'Trag in den Einstellungen deine Stadt ein, damit das Outfit zum Wetter passt.',
  outfitHeading: 'Dein Outfit für heute', changeHeading: 'Outfit ändern', historyHeading: 'Deine Änderungen heute',
  isNew: 'Neu', notOwned: 'Noch nicht in deinem Schrank', addOne: 'Foto hinzufügen',
  making: 'Dein Outfit für heute wird zusammengestellt…',
  noOutfit: 'Noch kein Outfit',
  tryAgain: 'Erneut versuchen',
  piecesGone: 'Diese Teile sind nicht mehr in deinem Schrank. Lass dir etwas anderes zeigen.',
  hint: 'Wähle etwas aus oder schreib, was du möchtest. Die Fotos passen sich an.',
  changing: 'Das Outfit wird geändert…',
  added: 'Neu dabei', removed: 'Entfernt', same: 'Dieselben Teile wie vorher',
  quick: [
    ['Wärmer', 'Mach es wärmer.'],
    ['Lässiger', 'Mach es lässiger.'],
    ['Schicker', 'Mach es schicker.'],
    ['Etwas anderes', 'Zeig mir ein anderes Outfit.'],
  ],
  askLabel: 'Oder schreib es selbst', askPlaceholder: 'Heute Abend gehe ich essen…', change: 'Ändern',
  startOver: 'Neu beginnen', startOverConfirm: 'Heutige Änderungen löschen und ein neues Outfit holen?',
  analyzing: (i, n) => `Foto ${i} von ${n} wird analysiert…`,
  tagFailed: (e) => `Gespeichert, aber ein Foto konnte nicht automatisch beschrieben werden: ${e}`,
  itemName: 'Name des Teils', removeConfirm: (name) => `„${name}“ entfernen?`,
  categoryLabel: 'Kategorie für neue Fotos', detect: 'Kategorie erkennen',
  addAs: { clothes: 'Als Kleidung', jewelry: 'Als Schmuck', shoes: 'Als Schuhe' },
  addPhotos: 'Fotos hinzufügen', rename: 'Umbenennen', remove: 'Entfernen',
  nothing: 'Hier ist noch nichts. Füge Fotos von Kleidung, Schmuck und Schuhen hinzu.',
  noneOf: { clothes: 'Noch keine Kleidung.', jewelry: 'Noch kein Schmuck.', shoes: 'Noch keine Schuhe.' },
  language: 'Sprache', city: 'Stadt (für das Wetter)', cityPlaceholder: 'z. B. Izmir',
  preferences: 'Stilvorlieben und Hinweise',
  preferencesPlaceholder: 'z. B. Ich liebe Erdtöne, mag keine kratzige Wolle, trage an Arbeitstagen flache Schuhe und nur wenig Schmuck…',
  save: 'Speichern', saved: 'Gespeichert.',
  password: 'Passwort', signIn: 'Anmelden', wrongPassword: 'Falsches Passwort',
  generic: 'Etwas ist schiefgelaufen', notSignedIn: 'Nicht angemeldet',
  addFirst: 'Füge zuerst Fotos zu deinem Schrank hinzu',
  suggestFailed: (e) => `Das Outfit konnte nicht zusammengestellt werden: ${e}`,
  changeFailed: (e) => `Das Outfit konnte nicht geändert werden: ${e}`,
  emptyMessage: 'Leere Nachricht', noFile: 'Keine Datei hochgeladen',
  badType: 'Bitte ein Foto als JPEG, PNG, WebP oder GIF verwenden', tooBig: 'Das Foto ist größer als 10 MB',
  untitled: 'Teil ohne Namen',
};

export function strings(language) {
  return language === 'de' ? de : en;
}

// The login page can't read the saved settings, so the browser remembers the language too.
export function rememberLanguage(language) {
  document.documentElement.lang = language;
  try { localStorage.setItem('language', language); } catch { /* storage blocked: login stays English */ }
}
export function rememberedLanguage() {
  try { return localStorage.getItem('language') === 'de' ? 'de' : 'en'; } catch { return 'en'; }
}
