"""Baut <spiel>.html aus tools/ytg.tmpl:  python3 tools/build_ytg.py <commit-sha> [spiel ...]"""
import os, sys
GAMES = {
    "om-nom-run": "Om Nom Run", "8-ball-classic": "8 Ball Billiards",
    "royal-towers-medieval-td": "Royal Towers", "dan-the-man": "Dan the Man",
    "3d-bowling": "3D Bowling", "attack-hole": "Attack Hole", "archery-world-tour": "Archery World Tour",
    "aquapark-io": "Aquapark.io",
    "bridge-race": "Bridge Race", "stacky-dash": "Stacky Dash",
}
GAMES.update({"mr-racer": "Mr Racer", "parking-rush": "Parking Rush", "state-io": "State.io", "bazooka-boy": "Bazooka Boy", "maze-speedrun": "Maze Speedrun", "pokey-ball": "Pokey Ball", "draw-the-line": "Draw The Line", "pou": "Pou", "ball-blast": "Ball Blast", "sword-play": "Sword Play"})
GAMES.update({'sushi-roll': 'Sushi Roll', 'tower-crash-3d': 'Tower Crash 3D', 'scooter-xtreme': 'Scooter Xtreme', 'freekick-football': 'Freekick Football', 'dig-deep': 'Dig Deep', 'color-water-sort-3d': 'Color Water Sort 3D', 'bottle-jump-3d': 'Bottle Jump 3D', 'go-escape': 'Go Escape', 'cannon-balls-3d': 'Cannon Balls 3D', '99-balls-3d': '99 Balls 3D'})
GAMES.update({'balloon-paradise': 'Balloon Paradise', 'bolly-beat': 'Bolly Beat', 'build-a-queen': 'Build A Queen', 'color-burst-3d': 'Color Burst 3D', 'tiletopia': 'Tiletopia', 'guess-their-answer': 'Guess Their Answer', 'find-the-alien': 'Find The Alien', 'kitchen-bazar': 'Kitchen Bazar', 'fork-n-sausage': 'Fork N Sausage', 'amaze': 'Amaze'})
GAMES.update({'motox3m-spooky': 'Moto X3M Spooky Land', 'arcade-car-drift': 'Arcade Car Drift', 'carnado-stunt-car': 'Carnado Stunt Car', 'littlealchemy': 'Little Alchemy', 'fruit-merge': 'Fruit Merge', 'bob-the-robber-2': 'Bob the Robber 2', 'big-tower-tiny-square': 'Big Tower Tiny Square', 'carrom-clash': 'Carrom Clash', 'dadish2': 'Dadish 2', 'wordle': 'Wordle'})
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmpl = open(os.path.join(root, "tools/ytg.tmpl"), encoding="utf-8").read()
for gid in sys.argv[2:] or GAMES:
    out = tmpl.replace("__TITLE__", GAMES[gid]).replace("__SHA__", sys.argv[1]).replace("__ID__", gid)
    open(os.path.join(root, gid + ".html"), "w", encoding="utf-8").write(out)
