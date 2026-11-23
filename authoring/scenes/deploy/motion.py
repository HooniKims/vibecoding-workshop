"""Local felt cutout movements and seamless 10-second renders for scenes 8, 10, 11 and 15."""
from io import BytesIO
from math import cos, hypot, pi, radians, sin
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

SIZE = (1536, 1024)
CREAM = (247, 241, 229)
FPS = 24
FRAMES = 10 * FPS
PROOF_TIMES = (0, 2.5, 5, 7.5)
FFMPEG = ['ffmpeg', '-hide_banner', '-loglevel', 'error']


def ease(value):
    value = np.clip(value, 0, 1)
    return value**2 * (3 - 2 * value)


def begin_end(time):
    return float(ease(time / .28) * ease((9.958333333 - time) / .27))


def wave(time, period, phase=0):
    return begin_end(time) * sin(2 * pi * (time - phase) / period)


def gesture(time, centers, radius):
    """Rounded, individually timed gestures that return naturally to the resting pose."""
    distance = min(abs(time - center) for center in centers)
    return begin_end(time) * .5 * (1 + cos(pi * min(1, distance / radius)))


class Artwork:
    def __init__(self, source, scale=.87, offset=None):
        self.scale = scale
        self.offset = offset or tuple(round(canvas * (1 - scale) / 2) for canvas in SIZE)
        size = tuple(round(length * scale) for length in SIZE)
        with Image.open(source) as original:
            if original.size != SIZE:
                raise ValueError(f'Expected a 1536×1024 scene, got {original.size}')
            art = original.convert('RGB').resize(size, Image.Resampling.LANCZOS)

        width, height = size
        y, x = np.mgrid[:height, :width].astype('float32')
        x /= width - 1
        y /= height - 1
        edge = ease(x / .10) * ease((1 - x) / .10) * ease(y / .10) * ease((1 - y) / .09)
        corners = 1 - ease((((x - .52) / .56)**6 + ((y - .53) / .57)**6 - .40) / .82)
        alpha = Image.fromarray(np.rint(255 * edge * corners).astype('uint8'))
        self.base = Image.new('RGB', SIZE, CREAM)
        self.base.paste(art, self.offset, alpha)

    def point(self, point):
        x, y = point
        return (self.offset[0] + x * self.scale, self.offset[1] + y * self.scale)


class Patch:
    def __init__(self, artwork, bounds, pivot):
        self.artwork = artwork
        self.box = tuple(round(value) for value in (*artwork.point(bounds[:2]), *artwork.point(bounds[2:])))
        self.px, self.py = artwork.point(pivot)
        left, top, right, bottom = self.box
        self.yy, self.xx = np.mgrid[top:bottom, left:right].astype('float32')

    def inverse(self, weight, degrees, dx, dy):
        angle = radians(degrees) * weight
        x = self.xx - self.px - (dx * self.artwork.scale) * weight
        y = self.yy - self.py - (dy * self.artwork.scale) * weight
        c, s = np.cos(angle), np.sin(angle)
        left, top, _, _ = self.box
        return (self.py - x * s + y * c - top, self.px + x * c + y * s - left)

    @staticmethod
    def sample(rgb, points):
        return np.stack([map_coordinates(rgb[..., i], points, order=1, mode='nearest')
                         for i in range(3)], axis=-1)

    def paste(self, frame, rgb):
        frame.paste(Image.fromarray(np.rint(np.clip(rgb, 0, 255)).astype('uint8')), self.box[:2])


class SoftPart(Patch):
    """Feather a small local deformation into the original paper grain."""
    def __init__(self, artwork, center, radii, pivot=None):
        x, y = center
        rx, ry = radii
        super().__init__(artwork, (x - rx - 4, y - ry - 4, x + rx + 4, y + ry + 4), pivot or center)
        cx, cy = artwork.point(center)
        reach_x, reach_y = rx * artwork.scale, ry * artwork.scale
        distance = np.hypot((self.xx - cx) / reach_x, (self.yy - cy) / reach_y)
        self.weight = 1 - ease((distance - .43) / .57)

    def draw(self, frame, *, degrees=0, dx=0, dy=0):
        if not (degrees or dx or dy):
            return
        source = np.asarray(frame.crop(self.box), dtype=np.float32)
        points = self.inverse(self.weight, degrees, dx, dy)
        self.paste(frame, self.sample(source, points))


class CutPart(Patch):
    """Bend a hand and its prop together, restoring paper inside the swept silhouette."""
    def __init__(self, artwork, outline, pivot, reach, blend=28, fill_edge=None):
        xs, ys = zip(*outline)
        super().__init__(artwork, (min(xs) - 38, min(ys) - 38, max(xs) + 38, max(ys) + 38), pivot)
        left, top, right, bottom = self.box
        width, height = right - left, bottom - top
        supersample = 4
        matte = Image.new('L', (width * supersample, height * supersample))
        polygon = [artwork.point(point) for point in outline]
        ImageDraw.Draw(matte).polygon([((x - left) * supersample, (y - top) * supersample)
                                      for x, y in polygon], fill=255)
        small = matte.resize((width, height), Image.Resampling.LANCZOS)
        self.alpha = np.asarray(small.filter(ImageFilter.GaussianBlur(.42)), dtype=np.float32) / 255
        source = np.asarray(artwork.base.crop(self.box), dtype=np.float32)
        # Sample a short distance outside the traced silhouette. Sampling
        # its immediate border would drag antialiased felt into the fill.
        distance = distance_transform_edt(self.alpha <= .12)
        fringe = artwork.scale * 3.8
        self.erase = 1 - ease(distance / fringe)
        yy, xx = distance_transform_edt(distance < artwork.scale * 7.5,
                                         return_distances=False, return_indices=True)
        extended = source[yy, xx]
        if fill_edge:
            self.extend_vertical_edge(extended, source, fill_edge)
        self.clean = gaussian_filter(extended, sigma=(.85, .85, 0))
        a = self.alpha[..., None]
        self.foreground = np.clip(source - self.clean * (1 - a), 0, 255 * a)

        rx, ry = reach[0] - pivot[0], reach[1] - pivot[1]
        length = hypot(rx, ry)
        arm = ((self.xx - self.px) * rx + (self.yy - self.py) * ry) / length
        self.weight = ease(arm / (blend * artwork.scale))

    def extend_vertical_edge(self, extended, source, fill_edge):
        direction, start_x, end_x = fill_edge
        height, width = self.alpha.shape
        rows = np.arange(height)[:, None]
        inside = self.alpha > .12
        if direction == 'below':
            edge = np.max(np.where(inside, rows, -height), axis=0)
            distance = edge - rows
            sign = 1
        else:
            edge = np.min(np.where(inside, rows, height * 2), axis=0)
            distance = rows - edge
            sign = -1
        seed = np.clip(edge + sign * (8 + np.maximum(0, distance) * .13), 0, height - 1).astype(int)
        x0, _ = self.artwork.point((start_x, 0))
        x1, _ = self.artwork.point((end_x, 0))
        use_edge = (distance >= -5) & (distance <= 28) & (self.xx >= x0) & (self.xx <= x1)
        sampled = source[seed, np.arange(width)]
        extended[use_edge] = sampled[use_edge]

    def draw(self, frame, *, degrees=0, dx=0, dy=0):
        if not (degrees or dx or dy):
            return
        points = self.inverse(self.weight, degrees, dx, dy)
        matte = map_coordinates(self.alpha, points, order=1, mode='constant', cval=0)
        sprite = self.sample(self.foreground, points)
        source = np.asarray(frame.crop(self.box), dtype=np.float32)
        erase = self.erase[..., None]
        backdrop = source * (1 - erase) + self.clean * erase
        sprite += backdrop * (1 - matte[..., None])
        swept = ((self.erase > 0) | (matte > .006)) & (self.weight > .002)
        self.paste(frame, np.where(swept[..., None], sprite, source))


def render(artwork, motion, source_dir):
    key = source_dir.name
    root = source_dir.parents[2]
    public_art = root / 'public' / 'art'
    qa = root / '_qa'
    qa.mkdir(exist_ok=True)
    width, height = SIZE
    with TemporaryDirectory(dir=source_dir) as temporary:
        scratch = Path(temporary)
        still = scratch / f'scene-{key}.webp'
        movie = scratch / f'scene-{key}-loop.mp4'
        proof = scratch / f'scene-{key}-frames.png'
        artwork.base.save(still, format='WEBP', lossless=True, method=5)

        args = [*FFMPEG, '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{width}x{height}',
                '-framerate', str(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-profile:v', 'high',
                '-preset', 'fast', '-threads', '4', '-qp', '16',
                '-x264-params', 'keyint=240:min-keyint=1:scenecut=0:open-gop=0:ipratio=1:aq-mode=0:mbtree=0',
                '-vf', 'scale=out_color_matrix=bt709,format=yuv420p',
                '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                '-force_key_frames', str((FRAMES - 1) / FPS), '-movflags', '+faststart', str(movie)]
        with subprocess.Popen(args, stdin=subprocess.PIPE) as encoder:
            for index in range(FRAMES):
                if index in (0, FRAMES - 1):
                    frame = artwork.base
                else:
                    frame = artwork.base.copy()
                    motion(frame, index / FPS)
                encoder.stdin.write(frame.tobytes())
            encoder.stdin.close()
            if encoder.wait():
                raise RuntimeError(f'FFmpeg failed to encode {key}')
        make_proof(movie, proof)
        still.replace(public_art / still.name)
        movie.replace(public_art / movie.name)
        proof.replace(qa / proof.name)


def make_proof(movie, output):
    w, h = 768, 512
    sheet = Image.new('RGB', (w * 2, (h + 28) * 2), CREAM)
    labels = ImageDraw.Draw(sheet)
    for index, time in enumerate(PROOF_TIMES):
        png = subprocess.check_output([*FFMPEG, '-ss', str(time), '-i', str(movie), '-frames:v', '1',
                                       '-f', 'image2pipe', '-c:v', 'png', '-'])
        with Image.open(BytesIO(png)) as frame:
            preview = frame.convert('RGB').resize((w, h), Image.Resampling.LANCZOS)
        x, y = (index % 2) * w, (index // 2) * (h + 28)
        sheet.paste(preview, (x, y))
        labels.text((x + 12, y + h + 8), f'{time:.1f} s', fill='#234a43')
    sheet.save(output)
