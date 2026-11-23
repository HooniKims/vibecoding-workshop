"""The teacher looks at a phone and Koko taps its tablet at the classroom TV."""
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'deploy'))
from motion import Artwork, CutPart, SoftPart, gesture, render, wave


def build():
    art = Artwork(HERE / 'original.png', scale=.86, offset=(63, 78))
    teacher_head = SoftPart(art, (480, 243), (150, 127), pivot=(486, 348))
    shoulders = SoftPart(art, (479, 393), (118, 64))
    phone = CutPart(art, [
        (574, 479), (579, 455), (588, 442), (596, 432), (597, 416),
        (615, 355), (620, 342), (628, 339), (663, 341), (674, 346),
        (673, 357), (662, 393), (668, 406), (666, 418), (660, 434),
        (649, 447), (642, 466), (623, 482), (603, 492), (581, 495)
    ], (584, 476), (642, 384), blend=30)
    robot_head = SoftPart(art, (785, 501), (139, 125), pivot=(793, 582))
    antenna = SoftPart(art, (806, 383), (42, 43), pivot=(802, 410))
    tap_finger = CutPart(art, [
        (855, 599), (862, 588), (871, 582), (883, 577), (900, 576), (912, 583),
        (920, 595), (923, 605), (918, 615), (914, 623), (902, 625),
        (888, 626), (878, 628), (869, 626), (864, 622), (860, 615)
    ], (859, 607), (900, 609), blend=19, fill_edge=('above', 871, 924))

    def move(frame, t):
        shoulders.draw(frame, dy=-1.1 * wave(t, 3.5, .32))
        teacher_head.draw(frame, degrees=1.55 * wave(t, 4.9, .48))
        phone.draw(frame, degrees=4.4 * wave(t, 5.75, .2), dy=1.1 * wave(t, 4.6))
        robot_head.draw(frame, degrees=1.25 * wave(t, 4.6, .69))
        antenna.draw(frame, degrees=7 * wave(t, 2.46, .4))
        tap = gesture(t, (1.28, 2.51, 4.84, 6.03, 7.52, 9.12), .42)
        tap_finger.draw(frame, dy=8 * tap, degrees=4.3 * tap, dx=-1.8 * tap)

    render(art, move, HERE)


if __name__ == '__main__':
    build()
