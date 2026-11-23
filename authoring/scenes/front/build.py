"""Animate the teacher tapping the block-game monitor while Koko watches."""
from math import pi, sin
from pathlib import Path
import sys

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent/'intro'))
from build import Wrist, export, loop_strength, make_base, point, pulse, smooth


class Scene:
    def __init__(self):
        self.base = make_base(HERE/'original.png')
        self.hand = Wrist((728, 579), (77, 41), (663, 567), .53)
        self.head = Wrist((390, 269), (154, 138), (408, 390), .67)
        self.shoulder = Wrist((332, 420), (71, 44), (369, 420))
        self.koko_head = Wrist((601, 430), (116, 90), (600, 507), .64)
        self.antenna = Wrist((606, 348), (36, 38), (588, 371), .54)
        x1, y1 = point(741, 540)
        x2, y2 = point(815, 622)
        self.button_box = tuple(round(v) for v in (x1, y1, x2, y2))
        y, x = np.indices((self.button_box[3]-self.button_box[1],
                           self.button_box[2]-self.button_box[0]), dtype=np.float32)
        self.button_edge = 1-smooth((np.hypot((x-31)/35, (y-34)/36)-.65)/.35)

    def button(self, frame, pressure):
        rgb = np.asarray(frame.crop(self.button_box), dtype=np.float32)
        r, g, b = rgb.transpose(2, 0, 1)
        # Select the coral felt, leaving the finger and green game board alone.
        pigment = smooth((r-g-28)/46)*smooth((r-b-24)/45)*smooth((163-g)/31)
        light = (self.button_edge*pigment*pressure)[..., None] * np.array((15, 7, 4))
        frame.paste(Image.fromarray(np.clip(rgb+light, 0, 255).astype('uint8')),
                    self.button_box[:2])

    def frame(self, t):
        image = self.base.copy()
        live = loop_strength(t)
        retreat = (pulse(t, .36, 1.27, 1.53, 2.31)
                   + pulse(t, 3.8, 4.63, 4.83, 5.48)
                   + pulse(t, 6.26, 7.38, 7.58, 8.2))
        response = (pulse(t, 1.64, 2.25, 2.43, 2.95)
                    + pulse(t, 4.95, 5.42, 5.59, 6.03)
                    + pulse(t, 7.69, 8.15, 8.32, 8.92))
        self.koko_head.draw(image, degrees=1.85*sin(2*pi*t/4.2)*live)
        self.antenna.draw(image, degrees=3.0*sin(2*pi*t/2.64)*live)
        self.head.draw(image, degrees=-1.5*response, dy=1.3*response)
        self.shoulder.draw(image, dy=sin(2*pi*t/3.7)*live)
        self.hand.draw(image, dx=-5.5*retreat, dy=-1.8*retreat,
                       degrees=3.4*retreat)
        if response:
            self.button(image, response)
        return image


if __name__ == '__main__':
    export(Scene(), 'front', HERE)
