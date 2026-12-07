# Sandboxels · Bauwerkstatt

Der Launcher in `index.html` öffnet die aktuelle offizielle Version von [Sandboxels](https://neal.fun/sandboxels/) und zeigt die Adresse des Baumods. Sandboxels gehört [R74n](https://github.com/R74nCom/sandboxels). Das Spiel wird von seiner offiziellen Website geladen.

1. Im Original **Mods** öffnen.
2. `https://cdn.jsdelivr.net/gh/AntonOG22/browser-games@96868bf3ad01528dfeea99bae06f955917b72239/sandboxels/build-mod.js` eingeben, mit Enter bestätigen und das Spiel neu laden.
3. **Bauwerkstatt** öffnen und einen JSON-Bauplan einsetzen. Für den Einstieg gibt es dort **Demo einfügen**.

## Baupläne

```json
{
  "shapes": [
    {"shape": "rect", "element": "rock_wall", "x1": 10, "y1": 90, "x2": 90, "y2": 95},
    {"shape": "line", "element": "wood", "x1": 20, "y1": 90, "x2": 50, "y2": 40}
  ]
}
```

`rect` füllt ein Rechteck, `line` zeichnet eine Linie. Alle Koordinaten sind ganze Prozentpunkte. Links oben ist `0,0`. Spätere Formen im selben Plan haben Vorrang. Bereits belegte Felder bleiben erhalten. Die Simulation pausiert beim Bauen und kann anschließend über **Pause** fortgesetzt werden.

Materialien: `wall`, `brick`, `rock_wall`, `glass`, `wood`, `sand`, `water`, `dirt`, `plant`, `concrete`, `steel`, `snow`, `ice`.

Ein Link der Form `https://neal.fun/sandboxels/#bauplan=<URL-kodiertes JSON>` füllt das Feld bei installiertem Mod. Die Anwendung startet über die Schaltfläche im Spiel.

Unterstützt der Browser WebMCP, stellt der Mod im geöffneten Spieltab `sandboxels_world` und `sandboxels_build` bereit. Dieselbe Bauaktion ist über das Bedienfeld verfügbar.
