# Spiele für Moki: Prüfungen

Stand: 26.12.2026. Ziel laut Auftrag sind 100 geprüfte Spiele. **Bisher geprüft: 1.**

## Tabelle

| Nr | Name | Kennung | Kategorie | Lizenz | Größe | Computer | Handy | Belohnung | Speichern | Bemerkung |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Bridges | bridges | Denken | MIT (Edmunds, Tatham) | ca. 0,9 MB | geladen und Startbild geprüft, Spiel nicht durchgespielt | Layout geladen (355 px Brett), nicht bespielt | keine | nicht geprüft | Keine externen Anfragen, keine Konsolenfehler. Back-Knopf sendet `moki-close` (geprüft). Ausgabe ohne Ton. Spielstand nicht geprüft. |

## Aussortiert

Noch keine.

## Hinweise zur Prüfung

- Test: Playwright, Chromium, geladen über den Launcher `bridges.html` Launcher `4b4d14e`, geladen wird der Spielstand fest bei Commit `5948551`.
- Zählt noch nicht als fertig: Spielzüge (Brücken ziehen), Neustart, Speichern und das Verhalten am Handy sind nicht geprüft.
