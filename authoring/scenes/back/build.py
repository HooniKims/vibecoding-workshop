"""Animate the magnifier and request envelope in the server room."""
from math import pi, sin
from pathlib import Path
import sys

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent/'intro'))
from build import (ART_OFFSET, ART_SCALE, Wrist, draw_cutout, export,
                   loop_strength, make_base, pulse, sample, smooth)


class Scene:
    def __init__(self):
        self.base = make_base(HERE/'original.png')
        self.teacher = Wrist((588, 430), (96, 58), (541, 440), .60)
        self.head = Wrist((352, 210), (164, 158), (384, 320), .67)
        self.shoulder = Wrist((300, 370), (76, 42), (347, 365))
        self.koko_head = Wrist((986, 452), (151, 109), (991, 560), .59)
        self.antenna = Wrist((1019, 330), (43, 49), (1009, 356), .59)
        self.lens = Wrist((809, 529), (77, 92), (851, 574), .75)
        self.lens_alpha = self.lens.matte((
            (750, 485), (757, 476), (770, 470), (781, 467),
            (794, 468), (807, 471), (820, 478), (832, 488),
            (842, 501), (849, 516), (851, 533), (849, 546),
            (842, 557), (834, 562), (843, 573), (850, 576),
            (850, 581), (840, 584), (829, 567), (818, 569),
            (804, 568), (790, 563), (776, 554), (765, 542),
            (756, 530), (751, 517), (748, 503), (748, 493),
        ), .65)
        self.clean = self.make_clean_plate()
        self.grip = Wrist((859, 597), (40, 40), (894, 614))
        self.envelope = Wrist((660, 613), (124, 76), (670, 680), .61)

    def make_clean_plate(self):
        x = (self.lens.x-ART_OFFSET[0])/ART_SCALE
        y = (self.lens.y-ART_OFFSET[1])/ART_SCALE
        ref = np.asarray(self.base, dtype=np.float32)

        def material(donor_x, donor_y):
            coords = (ART_OFFSET[1]+ART_SCALE*donor_y,
                      ART_OFFSET[0]+ART_SCALE*donor_x)
            return sample(ref, coords)

        wall = material(x-.18*(y-390), y-127)
        paper = material(x-29, y+1)
        paper_edge = 770+.27*(y-548)
        mix = smooth((y-545)/3)*smooth((paper_edge-x)/3)
        return wall+(paper-wall)*mix[..., None]

    def frame(self, t):
        image = self.base.copy()
        live = loop_strength(t)
        check = (pulse(t, .59, 2.31, 2.64, 4.12)
                 + pulse(t, 4.8, 6.7, 7.04, 8.69))
        cue = (pulse(t, .28, 1.14, 1.43, 2.54)
               + pulse(t, 4.73, 5.77, 6.04, 7.32))
        self.head.draw(image, degrees=-1.6*check, dy=1.8*check)
        self.shoulder.draw(image, dy=sin(2*pi*t/3.8)*live)
        self.teacher.draw(image, degrees=4.8*cue)
        self.koko_head.draw(image, degrees=.70*check)
        self.antenna.draw(image, degrees=3.1*sin(2*pi*t/2.8)*live)
        self.envelope.draw(image, degrees=-.75*check, dx=1.10*check)
        self.grip.draw(image, dy=.80*check)
        draw_cutout(image, self.lens, self.lens_alpha, self.clean,
                    degrees=4.4*check, dy=.65*check)
        return image


if __name__ == '__main__':
    export(Scene(), 'back', HERE)
