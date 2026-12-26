# Livegang WasJetzt – was noch fehlt

Stand 26.12.2026. Live ist `2ea28e4`. Nichts davon geht ohne dein OK live.

## Branches

| Branch | Inhalt | Gepusht |
|---|---|---|
| `fix/kopf-weg` | Tageslicht-Regel + Test in CI | ja, CI grün |
| `feat/extras` (baut auf `fix/kopf-weg` auf) | Kalender-Export, Link-Vorschaubild, App-Icon, Manifest, iOS-Hülle (`mobile/`) | ja |
| `feat/gruppenchat` (baut auf `feat/extras` auf) | Gruppenchat, Mitteilungen, Next.js-Sicherheitsupdate, kein Ort doppelt im Plan | ja |
| `feat/rechtstexte` | Impressum, Datenschutz, Fußzeile, Adress-Schutz | **nein, nur lokal** |

Livegang = beide Branches nach `main` zusammenführen und pushen.

## Blocker 1: Anschrift fürs Impressum

Die Privatadresse steht nirgends in `feat/rechtstexte`. Die Anschrift kommt aus
`lib/impressum.ts`; dort stehen Platzhalter für die Geschäftsadresse eines
Impressum-Service. Solange die Platzhalter drinstehen, schlägt
`infra/tests/rechtstexte.mts` fehl – ein Livegang ohne Anschrift fällt also auf.

Was du tun musst: einen Impressum-/Postanschrift-Service buchen (ladungsfähige
Anschrift mit Postweiterleitung; Größenordnung 10–20 € im Monat) und mir die
Adresse geben. Ein reines Postfach reicht rechtlich nicht.

Ein Test (`rechtstexte.mts --nur-privat`, läuft in CI) verhindert, dass die
Privatadresse in irgendeine versionierte Datei gerät.

## Blocker 2: E-Mail info@wasjetzt.de

`wasjetzt.de` liegt bei Cloudflare (Nameserver `samara`/`seamus.ns.cloudflare.com`)
und hat keinen MX-Eintrag. Am einfachsten und kostenlos: **Cloudflare Email
Routing** leitet an dein bestehendes Postfach weiter.

1. Cloudflare-Dashboard → Domain `wasjetzt.de` → **Email** → **Email Routing** → Aktivieren.
2. Cloudflare legt dabei selbst an (bestätigen):
   - 3 × **MX** `wasjetzt.de` → `route1/2/3.mx.cloudflare.net` (Prioritäten wie vorgeschlagen)
   - **TXT** `wasjetzt.de` → `v=spf1 include:_spf.mx.cloudflare.net ~all`
   - **TXT** `cf2024-1._domainkey` (DKIM) – Wert gibt Cloudflare vor
3. **Zieladresse** hinzufügen (dein privates Postfach) und den Bestätigungslink anklicken.
4. **Regel**: `info@wasjetzt.de` → Zieladresse.
5. Optional **DMARC**: TXT `_dmarc` → `v=DMARC1; p=none; rua=mailto:info@wasjetzt.de`
6. Test: von einem fremden Konto an info@wasjetzt.de schreiben.

Antworten *als* info@wasjetzt.de geht damit noch nicht (nur Empfang). Fürs
Impressum reicht Empfang. Senden später z. B. über Zoho Mail Free oder ein
Postfach beim Domain-Anbieter.

## Für Mitteilungen im Gruppenchat: VAPID-Schlüssel

Ohne diese Schlüssel läuft der Chat, aber kein Handy klingelt.

1. Einmal ausführen (erzeugt ein Schlüsselpaar, nur in deinem Terminal):
   `npx web-push generate-vapid-keys`
2. In Vercel → Projekt wasjetzt → Settings → Environment Variables (Production
   und Preview) anlegen:
   - `VAPID_PUBLIC_KEY` = Public Key
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` = derselbe Public Key
   - `VAPID_PRIVATE_KEY` = Private Key (als „Sensitive“ markieren)
3. Neu deployen. Den Private Key nirgends sonst speichern und nie in den Chat kopieren.

Auf dem iPhone klingelt es nur, wenn WasJetzt über Safari → Teilen →
„Zum Home-Bildschirm“ installiert und von dort geöffnet wird (iOS 16.4+).
Android, Windows und Mac gehen direkt im Browser.

## Danach

1. Anschrift in `lib/impressum.ts` eintragen → `rechtstexte.mts` muss grün sein.
2. Dein „live“ → Merge `fix/kopf-weg`, `feat/extras`, `feat/rechtstexte` nach `main`.
3. Nach dem Deploy prüfe ich: `/impressum`, `/datenschutz`, Kalender, Vorschaubild, Plan in 8 Städten.
4. App Store: siehe `mobile/APP-STORE.md`.
