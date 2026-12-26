# WasJetzt in den Apple App Store

Stand 26.12.2026. Alles, was ohne Mac und ohne Apple-Konto geht, liegt in
diesem Ordner. Der Rest braucht dich.

## Was hier vorbereitet ist

| Datei | Wofür |
|---|---|
| `capacitor.config.json` | iOS-Hülle (Capacitor), App-ID `de.wasjetzt.app`, lädt die Live-Seite |
| `www/index.html` | Ersatzseite, wenn kein Internet da ist |
| `assets/icon-1024.png` | App-Store-Icon 1024 × 1024, ohne Transparenz (Quelle: `icon.svg`) |
| `assets/icon-only.png` | Vorlage, aus der `@capacitor/assets` alle iOS-Größen erzeugt |
| `ios-vorlagen/Info.plist-Ergaenzungen.xml` | Standort-Begründung, Sprache, Export-Verschlüsselung |
| `ios-vorlagen/PrivacyInfo.xcprivacy` | Privacy Manifest, das Apple seit 2024 verlangt |
| `screenshots/iphone-6.9-0*.png` | 4 Screenshots 1290 × 2796 (Pflichtgröße 6,9") |

## Was du selbst tun musst

1. **Apple Developer Program** beitreten: 99 € pro Jahr, developer.apple.com/programs.
   Als Einzelperson erscheint dein Name als Anbieter im App Store. Mit einer
   Firma (UG/GmbH) brauchst du eine D-U-N-S-Nummer (kostenlos, ca. 1–2 Wochen).
2. **Mac mit Xcode** (oder ein Cloud-Mac wie MacinCloud, Codemagic): iOS-Apps
   lassen sich nur dort bauen und hochladen. Windows reicht nicht.
3. Auf dem Mac in diesem Ordner:
   ```
   npm run einrichten     # installiert Capacitor, legt ios/ an, erzeugt Icons
   ```
   Dann die beiden Dateien aus `ios-vorlagen/` einbauen
   (`PrivacyInfo.xcprivacy` in Xcode zum Ziel „App“ hinzufügen, die
   Info.plist-Zeilen einfügen), `npm run xcode`, Team auswählen, Archive,
   Upload.
4. **App Store Connect** ausfüllen (Texte unten zum Kopieren).
5. **Vorher live:** Die Hülle zeigt die Live-Seite. Impressum,
   Datenschutzerklärung und die neuen Funktionen müssen also erst deployt sein –
   Apple prüft die Datenschutz-URL.

## Größtes Risiko: Richtlinie 4.2 („Minimum Functionality“)

Apple lehnt Apps ab, die nur eine Website in einem Rahmen sind. Was dagegen
spricht: WasJetzt ist eine echte Anwendung (Planung, Karte, Standort,
Kalender-Export, Teilen), kein Webauftritt. Was die Chance deutlich erhöht,
bevor du einreichst:

- Standort über das native Capacitor-Plugin `@capacitor/geolocation` statt
  über den Browser abfragen,
- Teilen über `@capacitor/share` (natives Teilen-Menü),
- später Mitteilungen („Regen ab 15 Uhr – Plan B?“) über Push.

Die ersten beiden sind je ein kleiner Umbau in der Web-App (Erkennen, ob sie in
der Hülle läuft). Ich würde sie vor dem ersten Einreichen einbauen.

## App Store Connect – Texte

- **Name:** WasJetzt
- **Untertitel (30 Zeichen):** Dein Plan für heute
- **Kategorie:** Reisen (Zweitkategorie: Lifestyle)
- **Altersfreigabe:** 4+ (Glücksspiel ist in der App ausgeschlossen)
- **Schlüsselwörter (100 Zeichen):** freizeit,ausflug,berlin,brandenburg,tagesplan,unternehmen,date,familie,wetter,route
- **Beschreibung:**
  Was machen wir jetzt? WasJetzt plant euren Nachmittag, Abend oder Ausflug in
  Berlin und Brandenburg – mit echten Orten, Öffnungszeiten, Wetter und Wegen
  dazwischen. Sag, mit wem, wie lange und worauf ihr Lust habt, und bekommt
  einen fertigen Plan. Teilen per Link, in den Kalender übernehmen, Stationen
  tauschen. Keine Anmeldung, kein Tracking.
- **Support-URL:** https://wasjetzt-three.vercel.app/impressum
- **Datenschutz-URL:** https://wasjetzt-three.vercel.app/datenschutz
- **Hinweis für die Prüfung:** Keine Anmeldung nötig. Startpunkt „Berlin Mitte“
  wählen, „Jetzt los“ tippen.

## App Privacy („Datenschutz-Etikett“)

- **Tracking:** Nein.
- **Erhobene Daten:** Genauer Standort – Zweck „App-Funktionalität“, **nicht**
  mit der Identität verknüpft, kein Tracking. (Der Plan mit Startpunkt liegt
  7 Tage in der Datenbank, ohne Namen oder Konto.)
- **Sonstige Nutzerinhalte** (Gruppenchat-Nachrichten und selbst gewählter
  Anzeigename) – Zweck „App-Funktionalität“, nicht mit der Identität
  verknüpft, kein Tracking, nach 7 Tagen gelöscht.
- Sonst nichts: keine Kontaktdaten, keine Kennungen, keine Analyse.

**Mitteilungen in der iOS-App:** Web-Push funktioniert auf dem iPhone nur in
Safari als Home-Bildschirm-App (iOS 16.4+), nicht in der Capacitor-Hülle.
Für Mitteilungen in der App-Store-Version braucht es `@capacitor/push-notifications`
mit Apple Push (APNs-Schlüssel aus deinem Developer-Konto) – das ist ein
eigener Ausbauschritt nach dem ersten Einreichen. Gleichzeitig ist es das
stärkste Argument gegen Richtlinie 4.2.

## Was ich nicht vorbereiten konnte

- Das Xcode-Projekt selbst (`ios/`) – entsteht erst auf dem Mac mit `npx cap add ios`.
- Screenshots für das iPad – nur nötig, wenn die App auch für iPad angeboten
  wird. Empfehlung: zunächst nur iPhone.
- Signierung, Zertifikate, Bundle-ID-Registrierung – laufen über dein Apple-Konto.
