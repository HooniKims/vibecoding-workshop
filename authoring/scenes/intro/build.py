"""Render the opening scene, its local wrist movements, and the four-frame proof."""
from dataclasses import dataclass
from io import BytesIO
from math import cos, pi, radians, sin
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import map_coordinates, maximum_filter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
ART = ROOT / 'public' / 'art'
SIZE = (1536, 1024)
FPS = 24
SECONDS = 10
FRAMES = FPS * SECONDS
CREAM = (247, 241, 229)
ART_SCALE = .86
ART_OFFSET = (102, 59)
FFMPEG = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y']
ENCODER = [
    '-an', '-c:v', 'libx264', '-preset', 'fast', '-qp', '4', '-g', str(FRAMES),
    '-tune', 'zerolatency', '-x264-params',
    'scenecut=0:ref=1:no-deblock=1:ipratio=1:aq-mode=0:mbtree=0:weightp=0',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
]


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def ramp(t, start, end):
    return float(smooth((t - start) / (end - start)))


def loop_strength(t):
    return ramp(t, .07, .62) - ramp(t, 9.12, 9.72)


def pulse(t, start, peak, hold, end):
    return ramp(t, start, peak) - ramp(t, hold, end)


def point(x, y):
    return (ART_OFFSET[0] + ART_SCALE*x, ART_OFFSET[1] + ART_SCALE*y)


def make_base(source=HERE / 'original.png'):
    with Image.open(source) as original:
        assert original.size == SIZE
        art = original.convert('RGB').resize(tuple(round(n*ART_SCALE) for n in SIZE),
                                            Image.Resampling.LANCZOS)
    w, h = art.size
    y, x = np.mgrid[:h, :w].astype('float32')
    # Let the top-left wall recede farther for the adjacent copy. The
    # curve preserves the nearby teacher's hair and leaves both shoes solid.
    x /= w-1
    y /= h-1
    corners = ((x-.52)/.56)**6 + ((y-.52)/.59)**6
    radial = 1 - smooth((corners-.44)/.78)
    horizontal = smooth(x/.116) * smooth((1-x)/.12)
    vertical = smooth(y/.115) * smooth((1-y)/.09)
    alpha = Image.fromarray(np.rint(255*radial*horizontal*vertical).astype('uint8'))
    field = Image.new('RGB', SIZE, CREAM)
    field.paste(art, ART_OFFSET, alpha)
    return field


@dataclass
class Wrist:
    """Resample only a few pixels around the wrist and its adjacent material."""
    center: tuple
    radius: tuple
    pivot: tuple
    inner: float = .49

    def __post_init__(self):
        cx, cy = point(*self.center)
        rx, ry = (v * ART_SCALE for v in self.radius)
        self.px, self.py = point(*self.pivot)
        left, top, right, bottom = map(round, (cx-rx-5, cy-ry-5, cx+rx+6, cy+ry+6))
        self.box = (left, top, right, bottom)
        self.y, self.x = np.mgrid[top:bottom, left:right].astype('float32')
        distance = np.hypot((self.x-cx)/rx, (self.y-cy)/ry)
        # A rigid inner region preserves the felt grain. A smooth border
        # continues the surrounding wall/keyboard into the exposed sliver
        # with no hard matte, detached wrist, or substituted background block.
        self.weight = 1 - smooth((distance-self.inner)/(1-self.inner))

    def coordinates(self, dy, degrees, dx):
        left, top, _, _ = self.box
        x = self.x-self.px-self.weight*dx
        y = self.y-self.py-self.weight*dy
        angle = radians(degrees)*self.weight
        c, s = np.cos(angle), np.sin(angle)
        return self.py+x*s+y*c-top, self.px+x*c-y*s-left

    def draw(self, frame, dy=0, degrees=0, dx=0):
        if not (dx or dy or degrees):
            return
        rgb = np.asarray(frame.crop(self.box), dtype=np.float32)
        chip = sample(rgb, self.coordinates(dy, degrees, dx))
        frame.paste(Image.fromarray(np.rint(chip).astype('uint8')), self.box[:2])

    def matte(self, path, softness=.60):
        left, top, right, bottom = self.box
        scale = 4
        size = (right-left, bottom-top)
        mask = Image.new('L', (size[0]*scale, size[1]*scale))
        vertex = [(round((point(x, y)[0]-left)*scale),
                   round((point(x, y)[1]-top)*scale)) for x, y in path]
        ImageDraw.Draw(mask).polygon(vertex, fill=255)
        mask = mask.resize(size, Image.Resampling.BOX)
        return np.asarray(mask.filter(ImageFilter.GaussianBlur(softness)),
                          dtype=np.float32)/255


def sample(rgb, coords):
    if rgb.ndim == 2:
        return map_coordinates(rgb, coords, order=1, mode='nearest')
    return np.stack([map_coordinates(rgb[..., c], coords, order=1,
                                     mode='nearest') for c in range(3)], axis=-1)


def draw_cutout(frame, region, alpha, clean, *, dy=0, degrees=0, dx=0):
    """Restore the artwork behind a part before repositioning its premultiplied pixels."""
    if not (dy or degrees or dx):
        return
    rgb = np.asarray(frame.crop(region.box), dtype=np.float32)
    a = alpha[..., None]
    ink = np.clip(rgb - clean*(1-a), 0, 255*a)
    source_erase = maximum_filter(alpha, size=3)
    coords = region.coordinates(dy, degrees, dx)
    new_ink = sample(ink, coords)
    new_alpha = sample(alpha, coords)
    clean_weight = source_erase[..., None]
    background = rgb + (clean-rgb)*clean_weight
    moved = new_ink + background*(1-new_alpha[..., None])
    shift = np.hypot(coords[1]-(region.x-region.box[0]),
                     coords[0]-(region.y-region.box[1]))
    blend = smooth(shift/.72)[..., None]
    result = rgb+(moved-rgb)*blend
    frame.paste(Image.fromarray(np.rint(np.clip(result, 0, 255)).astype('uint8')),
                region.box[:2])


# Coordinates in the untouched 1536 × 1024 scene.
TEACHER = ((580, 424), (74, 50), (529, 439))
NEAR_PAW = ((804, 603), (52, 26), (776, 598))
FAR_PAW = ((909, 594), (37, 25), (891, 588))
SCREEN = ((989, 452), (1162, 458), (1108, 612), (948, 586))


def code_position(x, y):
    tl, tr, br, bl = (np.array(vertex) for vertex in SCREEN)
    upper, lower = (1-x)*tl+x*tr, (1-x)*bl+x*br
    return point(*((1-y)*upper+y*lower))


class Scene:
    def __init__(self):
        self.base = make_base()
        self.teacher = Wrist(*TEACHER, inner=.59)
        self.head = Wrist((380, 199), (160, 151), (397, 322), .69)
        self.shoulder = Wrist((328, 355), (87, 50), (364, 352))
        self.antenna = Wrist((811, 286), (43, 47), (805, 319), .61)
        self.near = Wrist(*NEAR_PAW)
        self.far = Wrist(*FAR_PAW)

    def code(self, frame, t):
        reset = 1 - ramp(t, 8.84, 9.62)
        if not reset:
            return
        left, top = map(int, point(934, 437))
        right, bottom = map(int, point(1172, 625))
        width, height = right-left, bottom-top
        scale = 4
        overlay = Image.new('RGBA', (width*scale, height*scale))
        draw = ImageDraw.Draw(overlay)

        def screen_sample(x, y):
            px, py = code_position(x, y)
            return (round((px-left)*scale), round((py-top)*scale))
        for start, y, x, length, color in (
            (1.18, .37, .16, .48, (173, 211, 190)),
            (2.91, .48, .21, .41, (241, 207, 126)),
            (4.45, .59, .21, .53, (240, 229, 194)),
            (6.28, .71, .16, .36, (191, 222, 202)),
            (7.02, .81, .28, .39, (233, 165, 126)),
        ):
            writing = ramp(t, start, start+.38)
            if not writing:
                continue
            opacity = round(230 * reset * min(1, 4*writing))
            p1 = screen_sample(x, y)
            p2 = screen_sample(x+length*writing, y)
            radius = 2.35*scale
            draw.line((*p1, *p2), fill=(*color, opacity), width=round(2*radius))
            for px, py in (p1, p2):
                draw.ellipse((px-radius, py-radius, px+radius, py+radius),
                             fill=(*color, opacity))
        ink = overlay.resize((width, height), Image.Resampling.LANCZOS)
        frame.paste(ink, (left, top), ink.getchannel('A'))

    def frame(self, t):
        frame = self.base.copy()
        envelope = loop_strength(t)
        beats = pulse(t, .2, 1.34, 1.50, 2.52) + pulse(t, 5.3, 6.42, 6.62, 7.62)
        nods = pulse(t, 1.2, 1.8, 1.92, 2.58) + pulse(t, 5.6, 6.23, 6.35, 7.05)
        self.teacher.draw(frame, degrees=5.1*beats + .62*sin(2*pi*t/3.8)*envelope)
        self.head.draw(frame, degrees=-1.75*nods, dy=2.2*nods)
        self.shoulder.draw(frame, dy=-sin(2*pi*t/3.8)*envelope)
        self.antenna.draw(frame, degrees=3.1*sin(2*pi*t/2.2)*envelope)
        # Opposed beats: between two strokes one paw lifts as the other rests.
        clock = cos(2*pi*(t-.60)/.86)
        self.near.draw(frame, dy=-2.8*max(0, clock)**2*envelope)
        self.far.draw(frame, dy=-2.8*max(0, -clock)**2*envelope)
        self.code(frame, t)
        return frame


def render_video(scene, destination):
    w, h = SIZE
    raw = ['-f', 'rawvideo', '-pixel_format', 'rgb24', '-video_size', f'{w}x{h}',
           '-framerate', str(FPS), '-i', '-']
    command = [*FFMPEG, *raw, *ENCODER, '-force_key_frames', '9.75,9.958333', str(destination)]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        assert encoder.stdin is not None
        for index in range(FRAMES):
            encoder.stdin.write(scene.frame(index/FPS).tobytes())
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError('FFmpeg could not encode the scene')


def decoded_frames(video):
    for t in (0, 2.5, 5, 7.5):
        data = subprocess.check_output([*FFMPEG, '-ss', str(t), '-i', str(video),
                                        '-frames:v', '1', '-f', 'image2pipe',
                                        '-codec:v', 'png', '-'])
        with Image.open(BytesIO(data)) as frame:
            yield frame.convert('RGB')


def make_contact(video, path):
    width, height = 768, 512
    sheet = Image.new('RGB', (width*2, (height+30)*2), CREAM)
    draw = ImageDraw.Draw(sheet)
    for i, (t, frame) in enumerate(zip((0, 2.5, 5, 7.5), decoded_frames(video))):
        x, y = (i%2)*width, (i//2)*(height+30)
        sheet.paste(frame.resize((width, height), Image.Resampling.LANCZOS), (x, y))
        draw.text((x+18, y+height+8), f'{t:.1f} s', fill='#234a43')
    sheet.save(path)


def export(scene, key, directory):
    qa = ROOT / '_qa'
    qa.mkdir(exist_ok=True)
    # Keep the large intermediate files on the external drive.
    with TemporaryDirectory(dir=directory) as scratch:
        work = Path(scratch)
        still = work/f'scene-{key}.webp'
        film = work/f'scene-{key}-loop.mp4'
        proof = work/f'scene-{key}-frames.png'
        scene.base.save(still, lossless=True, method=6)
        render_video(scene, film)
        make_contact(film, proof)
        still.replace(ART/still.name)
        film.replace(ART/film.name)
        proof.replace(qa/proof.name)


if __name__ == '__main__':
    export(Scene(), 'intro', HERE)
