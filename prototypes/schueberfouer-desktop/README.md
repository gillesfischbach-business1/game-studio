# Schueberfouer 2026 – Desktop-App für Windows (Prototyp)

> **Entscheidung des Nutzers (2026-11-29):** Das Spiel läuft **nur lokal**. Das Streaming vom eigenen PC ist deshalb
> standardmäßig **aus**: Die App ist im Netz nicht erreichbar und zeigt weder Adresse noch PIN. Der Streaming-Code
> bleibt als Experiment erhalten und lässt sich nur mit dem Schalter `--stream` einschalten. Alles, was unten zum
> Streaming steht, gilt nur mit diesem Schalter.

**Status:** in Arbeit. Die App baut und startet; das Streaming ist im Test-Browser Ende-zu-Ende geprüft.
Auf einem echten Windows-PC ist noch nichts getestet.

## Hypothese
Das Browser-Spiel aus `../schueberfouer` lässt sich ohne Neubau als eigenständige Windows-App ausliefern, die auf dem
PC mit der echten Grafikkarte in höchster Qualität läuft, und derselbe PC kann das Spiel als „Heim-Cloud" an jeden
Browser im Netz streamen (Handy, Tablet, Laptop), mit Eingaben zurück.

## Wie es aufgebaut ist

```
PC mit der App                                   anderes Gerät
┌──────────────────────────────────────┐         ┌───────────────────────────┐
│ Electron-Fenster: Spiel (Ultra)      │ Bild +  │ Browser: http://PC:8765/  │
│  + host.js  ── WebRTC ───────────────┼── Ton ─▶│  Video + Touch/Tastatur   │
│ server.js: Spiel-Dateien, Client-    │◀─ Ein- ─┤                           │
│  Seite, Verbindungsaufbau (PIN)      │  gaben  │                           │
└──────────────────────────────────────┘         └───────────────────────────┘
```

| Datei | Aufgabe |
|---|---|
| `app/main.js` | Electron-Hülle: Fenster, Vollbild (F11), startet den Server, erlaubt dem Fenster, sich selbst aufzunehmen |
| `app/preload.js` | Schmale Brücke Spiel ↔ App: Foto speichern, Foto-Ordner öffnen, Vollbild |
| `app/server.js` | Lokaler Server ohne Abhängigkeiten: liefert Spiel und Client, vermittelt WebRTC (WHEP-Muster), prüft die PIN |
| `app/host/host.js` | Läuft im Spielfenster: schickt Bild und Ton an Zuschauer, führt deren Eingaben aus, zeigt Adresse und PIN |
| `app/client/index.html` | Seite für Zuschauer: Video, Tastatur, Maus, Gamepad, Touch-Steuerung |
| `scripts/bundle.mjs` | Kopiert das Spiel nach `app/game/` und macht es offline-fähig (three.js und Schriften lokal) |
| `tests/stream-e2e.cjs` | Test: Host-Seite und Zuschauer-Seite in einem Browser, prüft Bild, Ton, PIN und Eingaben |

## Starten und Bauen

```
npm ci
npm run bundle          # Spiel nach app/game/ kopieren
npm start               # App starten (Entwicklung)
npm run dist:win        # Windows-Pakete nach dist/ (geht auch unter Linux)
node tests/stream-e2e.cjs   # Streaming-Test (braucht Playwright mit Chromium)
```

Fertige Windows-Pakete baut auch GitHub Actions (`.github/workflows/windows.yml`); sie liegen dort als Artefakte
`schueberfouer-windows-portable` (eine einzelne `.exe`) und `schueberfouer-windows-zip`.

Schalter der App: `--stream` (Streaming einschalten, sonst nur lokal), `--quality=low|mid|high|ultra` (Standard `ultra`), `--fullscreen`, `--port=8765`, `--pin=1234`,
`--mbit=12` (Bitrate des Streams), `--canvas-only` (nur 3D-Bild streamen).

## Spielen und Streamen (für Nutzer)

1. `Schueberfouer-2026-portable.exe` starten. Windows fragt beim ersten Start, ob die App im Netzwerk erreichbar sein
   darf: für **private Netzwerke erlauben**, sonst kommen andere Geräte nicht durch.
2. Unten links im Spielfenster stehen **Adresse** und **PIN** (F10 blendet die Anzeige aus und ein, F11 schaltet Vollbild).
3. Auf dem Handy oder Laptop im selben WLAN die Adresse im Browser öffnen und die PIN eingeben.
4. Steuerung im Browser: Tastatur wie im Spiel; Maus gedrückt ziehen oder Doppelklick (Maus fangen) zum Umschauen,
   einfacher Klick bedient Menüs; am Handy linker Stick zum Laufen, rechts wischen zum Umschauen, Tippen zum Klicken.

5. Fotos (Taste im Spiel): Im Foto-Fenster legt „Am Biller-Dossier späicheren“ das Bild unter
   `Bilder\Schueberfouer 2026` ab.

## Web-Paket für itch.io

Entscheidung des Nutzers (2026-11-29): Veröffentlichung als Browser-Spiel auf itch.io. Das Spiel läuft dort lokal im
Browser jedes Besuchers; es wird nichts gestreamt.

```
npm run bundle && npm run dist:itch     # -> dist/schueberfouer-2026-itch.zip (ca. 16 MB, 144 Dateien)
```

Das Skript prüft die Grenzen von itch.io (1000 Dateien, 500 MB entpackt, 200 MB je Datei). GitHub Actions baut das
Paket als Artefakt `schueberfouer-itch-web`. Einstellungen auf itch.io: „Kind of project" = HTML, Datei hochladen und
„This file will be played in the browser" ankreuzen, Größe 1280 × 720, „Fullscreen button" und „Mobile friendly" an.

Geprüft: entpackt in einem Unterordner, in einem Frame von einer anderen Adresse geladen (so bindet itch.io Spiele
ein): Spiel startet, keine Fehler, keine fehlenden Dateien, keine Zugriffe ins Internet, Spielstand-Speicher
funktioniert. Nicht geprüft: die echte itch.io-Seite, Maus-Fangen und Vollbild dort.

## Sicherheit
- Zuschauer brauchen die PIN; nach fünf falschen Versuchen wird die Adresse 30 Sekunden gesperrt.
- Das Spiel selbst und die Host-Schnittstellen sind nur vom PC aus erreichbar, nicht aus dem Netz.
- Die Verbindung zur Client-Seite ist unverschlüsseltes HTTP; Bild, Ton und Eingaben laufen über WebRTC verschlüsselt.
  Gedacht für das eigene Heimnetz. **Nicht** ohne zusätzlichen Schutz (VPN oder HTTPS-Tunnel) ins Internet freigeben.

## Geprüft
- **Streaming-Test** (`tests/stream-e2e.cjs`, Chromium mit Software-Grafik): falsche PIN abgewiesen, Bild und Ton kommen an,
  Taste W bewegt die Spielfigur auf dem Host, Umschauen dreht die Kamera, Menü per Taste geöffnet und per Klick
  geschlossen, Trennen räumt auf, Anfrage ohne PIN ergibt 401.
- **App-Start** unter Linux mit virtuellem Bildschirm: Spiel lädt (three r187, WebGL 2, WebGPU verfügbar), Host bereit,
  Anzeige mit Adresse und PIN erscheint.
- **Foto speichern** (Selbsttest der App unter Linux): Datei landet im Bilder-Ordner. Der Knopf im Foto-Fenster
  selbst ist nicht durchgeklickt.
- **Windows-Build** unter Linux: `Schueberfouer-2026-portable.exe` (126 MB) und Zip (170 MB) entstehen.

## Nicht geprüft
- Start und Bildrate auf einem echten Windows-PC.
- **Fensteraufnahme:** In der Testumgebung fand die App ihr eigenes Fenster nicht als Aufnahmequelle und fiel auf das
  reine 3D-Bild zurück (dann fehlen Menüs und HUD im Stream). Ob die Aufnahme des ganzen Fensters unter Windows klappt,
  ist offen.
- Streaming zwischen zwei echten Geräten im WLAN und über das Internet.
- Die App ist nicht signiert; Windows SmartScreen wird beim ersten Start warnen.

## Erkenntnisse (bisher)
- Kein Neubau nötig: Die App nutzt denselben Spielcode wie Browser und Android.
- Der bestehende WHEP-Client des Spiels (`js/cloud.js`) passt zum Server dieser App (gleiche Nachrichten).
- Eine native Fassung in Unity oder Unreal bleibt der Weg zu deutlich höherer Grafikqualität (siehe ADR-0001);
  diese App ist die schnelle Zwischenlösung.
