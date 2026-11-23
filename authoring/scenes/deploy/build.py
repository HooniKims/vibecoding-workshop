"""The teacher lifts a phone as Koko shifts a parcel towards the server shelf."""
from pathlib import Path

from motion import Artwork, CutPart, SoftPart, gesture, render, wave

HERE = Path(__file__).resolve().parent


def build():
    art = Artwork(HERE / 'original.png', scale=.87, offset=(70, 70))
    teacher_head = SoftPart(art, (405, 253), (153, 132), pivot=(417, 359))
    shoulders = SoftPart(art, (383, 394), (105, 65))
    phone = CutPart(art, [
        (478, 480), (485, 449), (496, 432), (492, 421), (496, 408),
        (516, 347), (521, 340), (559, 340), (568, 346), (560, 384),
        (567, 403), (568, 417), (563, 431), (558, 460), (549, 478),
        (538, 495), (516, 509), (494, 510)
    ], (490, 495), (532, 380), blend=31)
    parcel = CutPart(art, [
        (741, 582), (770, 576), (800, 588), (830, 583), (850, 570),
        (852, 528), (906, 514), (1005, 521), (1009, 528), (1008, 559),
        (1017, 569), (1018, 581), (1011, 599), (975, 612), (933, 621),
        (909, 628), (884, 631), (872, 637), (851, 644), (806, 650), (778, 648),
        (741, 636), (720, 618)
    ], (748, 610), (982, 568), blend=52, fill_edge=('below', 793, 1022))
    robot_head = SoftPart(art, (737, 466), (142, 124), pivot=(742, 566))
    antenna = SoftPart(art, (745, 348), (39, 40), pivot=(738, 386))

    def move(frame, t):
        shoulders.draw(frame, dy=-1.1 * wave(t, 3.9, .3))
        teacher_head.draw(frame, degrees=1.55 * wave(t, 4.7, .4))
        phone.draw(frame, degrees=3.85 * wave(t, 5.6, .35), dy=-.9 * wave(t, 4.4))
        putting = gesture(t, (2.5, 7.55), 2.0)
        parcel.draw(frame, degrees=-3.35 * putting, dx=5.4 * putting, dy=-1.9 * putting)
        robot_head.draw(frame, degrees=1.3 * wave(t, 4.7, .8))
        antenna.draw(frame, degrees=7 * wave(t, 2.55, .32))

    render(art, move, HERE)


if __name__ == '__main__':
    build()
