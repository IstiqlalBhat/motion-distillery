"""Score for the example: one small bright figure, a held breath, and the same figure with everyone in. The players are this example's own, and no hint for another film."""
import sys; from pathlib import Path
HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parents[2] / 'engine/audio'))
from band import *
song = Song(HERE, feel='pocket', key='F', bpm=120, form=[('write', 2, 0), ('press', 2, 2), ('hush', 1, 0), ('name', 2, 'end')],
            hook=('marimba', "1 . 5 . 3 . . 2 | . . 1 . 2 - . . | 1 . 5 . 6 . . 5 | . . 3 . 2 . 1 ."), double='vibes')
song.play(); song.map(); song.foley(); song.finish()
