# Quelle: Bridges

- **Name:** Bridges (Hashiwokakero-artiges Denkspiel)
- **Originalspiel:** Simon Tatham, Teil von "Simon Tatham's Portable Puzzle Collection"
  - Originaladresse: https://www.chiark.greenend.org.uk/~sgtatham/puzzles/
- **HTML5-Fassung:** Mike Edmunds, https://github.com/medmunds/puzzles (Branch gh-pages, Commit-Stand: Abruf am 26.12.2026)
- **Lizenz für Code:** MIT (Edmunds, Tatham), siehe `LICENSE`
- **Lizenz für Grafik und Ton:** Die Puzzles haben keine Grafik- oder Tondateien außer den Symbolen im Ordner `img/`. Diese stammen aus der Fassung von Edmunds und stehen unter derselben MIT-Lizenz. Ton: keiner.

## Was geändert wurde

- Die Seite `index.html` ist aus `bridges.html` der gh-pages-Fassung entstanden. Entfernt wurden:
  - das Laden von jQuery und html5shiv von cdnjs.com (durch lokale jQuery 2.2.4 aus dem npm-Paket `jquery`, MIT, ersetzt),
  - der Cloudflare-Beacon (Tracker),
  - der Hinweis mit Weiterleitung auf puzzles.twistymaze.com,
  - der Google-Fonts-Import in `css/puzzles.css`,
  - Links auf fremde Seiten (Anleitung bei chiark.greenend.org.uk, "Other puzzles").
- Keine Werbung, keine Belohnungen, keine Zwischenwerbung in diesem Spiel.
- `js/`, `css/` und `img/` sind von Edmunds übernommen, nur die für Bridges nötigen Dateien.
