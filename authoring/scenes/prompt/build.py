"""Animate the handoff and Koko's glance at the prompt note."""
from math import pi, sin
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent/'intro'))
from build import Wrist, export, loop_strength, make_base, pulse


class Scene:
    def __init__(self):
        self.base = make_base(HERE/'original.png')
        self.teacher = Wrist((683, 436), (119, 105), (598, 438), .67)
        self.head = Wrist((389, 210), (166, 161), (400, 326), .69)
        self.shoulder = Wrist((308, 376), (74, 44), (363, 376))
        self.receiving = Wrist((761, 547), (50, 43), (789, 567), .53)
        self.note = Wrist((971, 639), (96, 90), (1018, 674), .63)
        self.koko_head = Wrist((946, 482), (160, 113), (945, 574), .64)
        self.antenna = Wrist((1010, 369), (48, 45), (988, 405), .59)

    def frame(self, t):
        image = self.base.copy()
        live = loop_strength(t)
        offer = (pulse(t, .38, 2.12, 2.66, 3.59)
                 + pulse(t, 5.04, 6.38, 6.74, 8.17))
        read = (pulse(t, 1.49, 2.82, 3.64, 4.9)
                + pulse(t, 5.9, 7.22, 7.85, 8.87))
        self.head.draw(image, degrees=-1.75*offer, dy=1.9*offer)
        self.shoulder.draw(image, dy=sin(2*pi*t/3.9)*live)
        self.koko_head.draw(image, degrees=-2.0*read, dy=2.4*read)
        self.antenna.draw(image, degrees=3.3*sin(2*pi*t/2.54)*live)
        self.receiving.draw(image, dy=-3.6*offer, degrees=2.0*offer)
        self.teacher.draw(image, dx=4.0*offer, dy=2.5*offer, degrees=-4.6*offer)
        self.note.draw(image, dy=-7.3*read, degrees=3.0*read)
        return image


if __name__ == '__main__':
    export(Scene(), 'prompt', HERE)
