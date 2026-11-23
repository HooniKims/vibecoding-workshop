"""Lower Koko's index card behind the painted drawer lip."""
from math import pi, sin
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import maximum_filter

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent/'intro'))
from build import (ART_OFFSET, ART_SCALE, Wrist, draw_cutout, export,
                   loop_strength, make_base, point, pulse, sample, smooth)


class Scene:
    def __init__(self):
        self.base = make_base(HERE/'original.png')
        self.teacher = Wrist((566, 426), (86, 57), (531, 440), .58)
        self.head = Wrist((364, 209), (162, 157), (380, 322), .68)
        self.shoulder = Wrist((305, 371), (72, 45), (350, 370))
        self.koko_head = Wrist((774, 436), (153, 116), (778, 543), .61)
        self.antenna = Wrist((780, 309), (41, 49), (770, 339), .57)
        self.card = Wrist((989, 542), (141, 139), (878, 570))
        # The note itself moves as a flat sheet. Feather motion into the
        # nearby sleeve on the left, and into the wall/cabinet on the right.
        x = (self.card.x-ART_OFFSET[0])/ART_SCALE
        y = (self.card.y-ART_OFFSET[1])/ART_SCALE
        self.card.weight = (smooth((x-856)/83)*smooth((1119-x)/33)
                            *smooth((y-420)/61)*smooth((662-y)/31))
        x0, y0 = map(round, point(907, 580))
        x1, y1 = map(round, point(1174, 720))
        self.lip_at = (x0, y0)
        self.lip = self.base.crop((x0, y0, x1, y1))
        self.lip_mask = Image.new('L', self.lip.size)
        outline = ((917, 611), (1096, 623), (1165, 584),
                   (1168, 700), (916, 718))
        ImageDraw.Draw(self.lip_mask).polygon(
            [(point(x, y)[0]-x0, point(x, y)[1]-y0) for x, y in outline],
            fill=255
        )
        self.lip_mask = self.lip_mask.filter(ImageFilter.GaussianBlur(.53))

        # Keep the cuff, paw and cardstock connected up to the elbow.
        # The shot's fixed cabinet is filled from adjacent, unmarked felt.
        self.card_mask = self.card.matte((
            (857, 551), (869, 544), (887, 529), (901, 514), (914, 487),
            (929, 478), (945, 472), (959, 463), (977, 458), (990, 460),
            (1008, 466), (1023, 480), (1029, 495), (1028, 501),
            (1085, 505), (1088, 511), (1085, 589), (1080, 592),
            (969, 586), (965, 582), (966, 530), (947, 540),
            (931, 550), (905, 572), (876, 592), (853, 603)
        ), .7)
        self.card_mask = maximum_filter(self.card_mask, size=3)
        # The cuff turns away where the card begins. Trim the narrow wedge
        # of painted drawer shadow between the cuff and the paper.
        notch = self.card.matte(((961, 533), (968, 531), (969, 553),
                                (963, 554), (958, 547)), .72)
        self.card_mask *= 1-notch
        self.clean = self.make_clean_plate(x, y)

    def make_clean_plate(self, x, y):
        wall_x = np.clip(x+55, 956, 1035)
        wall_y = 402+np.mod(y-420, 43)
        panel_x = np.where(x<1058, x, 1142+np.mod(x-1058, 12))
        panel_y = np.where(x<1058, y-91, y+.055*(panel_x-x))
        donor_x = np.where(x<1040, wall_x, panel_x)
        donor_y = np.where(x<1040, wall_y, panel_y)
        ref = np.asarray(self.base, dtype=np.float32)
        coords = (ART_OFFSET[1]+ART_SCALE*donor_y, ART_OFFSET[0]+ART_SCALE*donor_x)
        return sample(ref, coords)

    def insert_card(self, image, amount):
        draw_cutout(image, self.card, self.card_mask, self.clean, dy=amount)
        image.paste(self.lip, self.lip_at, self.lip_mask)

    def frame(self, t):
        image = self.base.copy()
        live = loop_strength(t)
        insert = (pulse(t, .46, 2.28, 2.89, 4.41)
                  + pulse(t, 4.96, 7.16, 7.77, 9.15))
        cue = (pulse(t, .27, 1.28, 1.63, 2.72)
               + pulse(t, 5.15, 6.36, 6.64, 7.74))
        self.head.draw(image, degrees=-1.63*insert, dy=1.7*insert)
        self.shoulder.draw(image, dy=sin(2*pi*t/3.8)*live)
        self.teacher.draw(image, degrees=4.9*cue)
        self.koko_head.draw(image, degrees=-1.6*insert, dy=1.4*insert)
        self.antenna.draw(image, degrees=3.2*sin(2*pi*t/2.6)*live)
        if insert:
            self.insert_card(image, 31.0*insert)
        return image


if __name__ == '__main__':
    export(Scene(), 'db', HERE)
