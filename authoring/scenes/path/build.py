"""The teacher and Koko indicate the route while three leaves sway above the school."""
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'deploy'))
from motion import Artwork, CutPart, SoftPart, render, wave


def build():
    art = Artwork(HERE / 'original.png', scale=.87, offset=(67, 77))
    teacher_head = SoftPart(art, (428, 244), (147, 134), pivot=(436, 340))
    shoulders = SoftPart(art, (396, 376), (99, 58))
    hand = CutPart(art, [
        (491, 385), (509, 392), (535, 402), (558, 399), (587, 385),
        (606, 380), (625, 368), (639, 356), (649, 356), (652, 362),
        (645, 376), (670, 378), (683, 381), (687, 389), (683, 400),
        (672, 408), (657, 414), (621, 418), (610, 431), (578, 446),
        (547, 460), (521, 463), (497, 454), (484, 439)
    ], (500, 421), (664, 385), blend=42)
    robot_head = SoftPart(art, (738, 512), (143, 120), pivot=(754, 602))
    antenna = SoftPart(art, (753, 402), (41, 37), pivot=(747, 428))
    robot_glove = CutPart(art, [
        (808, 595), (827, 587), (849, 592), (871, 584), (895, 576),
        (908, 565), (918, 559), (927, 563), (925, 574), (920, 581),
        (942, 579), (952, 581), (956, 589), (952, 601), (938, 613),
        (917, 618), (904, 620), (893, 628), (869, 632), (845, 637),
        (827, 636), (815, 630)
    ], (821, 615), (934, 590), blend=25)
    leaves = CutPart(art, [
        (1341, 128), (1344, 138), (1332, 149), (1345, 162), (1352, 183),
        (1355, 207), (1340, 235), (1319, 215), (1310, 197), (1305, 179),
        (1298, 205), (1283, 231), (1262, 259), (1255, 241), (1251, 212),
        (1259, 192), (1234, 187), (1213, 186), (1225, 165), (1240, 148),
        (1260, 134), (1282, 131), (1301, 135), (1312, 134)
    ], (1336, 133), (1265, 218), blend=23)

    def move(frame, t):
        shoulders.draw(frame, dy=1.05 * wave(t, 3.7, .4))
        teacher_head.draw(frame, degrees=1.45 * wave(t, 5.0, .3))
        hand.draw(frame, degrees=4.2 * wave(t, 5.3, .72))
        robot_head.draw(frame, degrees=1.28 * wave(t, 4.1, .82))
        antenna.draw(frame, degrees=7 * wave(t, 2.53, .55))
        robot_glove.draw(frame, degrees=5 * wave(t, 3.8, 1.1), dy=.75 * wave(t, 3.8, 1.1))
        leaves.draw(frame, degrees=4.8 * wave(t, 3.6, .3) + 1.7 * wave(t, 2.6, .7))

    render(art, move, HERE)


if __name__ == '__main__':
    build()
