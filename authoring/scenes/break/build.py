"""A resting teacher and a quietly moving teacup with two rising wisps."""
from math import cos, pi, radians, sin
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'deploy'))
from motion import Artwork, CutPart, SoftPart, begin_end, gesture, render, wave

CUP_PIVOT = (935, 552)
CUP_RIM = (976, 482)


def moved_point(point, degrees, dx, dy):
    angle = radians(degrees)
    x, y = point[0] - CUP_PIVOT[0], point[1] - CUP_PIVOT[1]
    return (CUP_PIVOT[0] + dx + cos(angle) * x - sin(angle) * y,
            CUP_PIVOT[1] + dy + sin(angle) * x + cos(angle) * y)


def steam(frame, art, t, rim):
    opacity = begin_end(t)
    if opacity == 0:
        return
    left, top = (round(value) for value in art.point((939, 367)))
    right, bottom = (round(value) for value in art.point((1035, 495)))
    width, height = right - left, bottom - top
    supersample = 3
    ink = Image.new('RGBA', (width * supersample, height * supersample))

    def mark(point):
        x, y = art.point(point)
        return ((x - left) * supersample, (y - top) * supersample)

    # Narrow wisps drift upward from the moving rim. Shorter, brighter
    # sections are nearest the tea, while the tip dissolves into the wall.
    for i, offset in enumerate((-10, 8)):
        layer = Image.new('RGBA', ink.size)
        draw = ImageDraw.Draw(layer)
        rise = 52 + 9 * wave(t, 3.8 + .6 * i, .65 * i)
        phase = 2 * pi * t / (4.25 + .4 * i) + i * 1.51

        def strand(along):
            return (rim[0] + offset + (2 + 7 * along) * sin(phase + 4.4 * along) * along,
                    rim[1] - 4 - rise * along)

        for step in range(24):
            a, b = step / 24, (step + 1) / 24
            alpha = round((100 - 17 * i) * opacity * sin(pi * a)**.72 * (1 - .56 * a))
            draw.line([mark(strand(a)), mark(strand(b))], fill=(255, 253, 241, alpha),
                      width=round((3.1 + 2.5 * a) * art.scale * supersample))
        ink.alpha_composite(layer)
    ink = ink.filter(ImageFilter.GaussianBlur(1.24 * supersample)).resize((width, height), Image.Resampling.LANCZOS)
    frame.paste(ink, (left, top), ink.getchannel('A'))


def build():
    art = Artwork(HERE / 'original.png', scale=.79, offset=(74, 99))
    teacher_head = SoftPart(art, (448, 225), (159, 143), pivot=(455, 350))
    shoulders = SoftPart(art, (468, 393), (134, 70))
    resting_hand = SoftPart(art, (420, 526), (44, 62), pivot=(390, 480))
    robot_head = SoftPart(art, (830, 400), (143, 115), pivot=(850, 500))
    antenna = SoftPart(art, (847, 285), (43, 41), pivot=(840, 314))
    cup = CutPart(art, [
        (923, 530), (931, 530), (943, 534), (947, 524),
        (942, 510), (941, 485), (944, 478), (957, 474),
        (983, 473), (999, 476), (1008, 481), (1010, 486),
        (1025, 487), (1035, 493), (1040, 504), (1042, 516),
        (1039, 529), (1034, 537), (1024, 543), (1018, 553),
        (1009, 564), (994, 573), (973, 582), (950, 586),
        (932, 585), (920, 577), (916, 556)
    ], CUP_PIVOT, (1007, 493), blend=31)

    def move(frame, t):
        shoulders.draw(frame, dy=-1.1 * wave(t, 4.3, .68))
        teacher_head.draw(frame, degrees=1.55 * wave(t, 5.15, .35))
        resting_hand.draw(frame, degrees=3.5 * wave(t, 5.7, 1.05), dy=.8 * wave(t, 5.7, 1.05))
        robot_head.draw(frame, degrees=1.2 * wave(t, 5.0, .4))
        antenna.draw(frame, degrees=6.8 * wave(t, 2.65, .79))
        sip = gesture(t, (2.45, 6.97), 1.65)
        angle = -4.4 * sip + .7 * wave(t, 3.1, .17)
        dx, dy = -1.8 * sip, -8.8 * sip
        cup.draw(frame, degrees=angle, dx=dx, dy=dy)
        steam(frame, art, t, moved_point(CUP_RIM, angle, dx, dy))

    render(art, move, HERE)


if __name__ == '__main__':
    build()
