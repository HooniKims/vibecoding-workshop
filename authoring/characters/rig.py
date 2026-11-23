"""Assemble ImageGen paper puppets and export a transparent GIF and two poses."""
from __future__ import annotations

import math
import sys
from pathlib import Path

from PIL import GifImagePlugin, Image, ImageDraw, ImageOps
import numpy as np
from scipy import ndimage

HERE = Path(__file__).resolve().parent
ART = HERE.parents[1] / 'public' / 'art'
SIZE = (480, 440)
RESAMPLE = Image.Resampling.LANCZOS
FRAME_MS = 50
FRAME_COUNT = 32
ALPHA_INDEX = 255

LISTEN = 'koko-listen/generated.png'
TYPE = 'koko-type/generated.png'
CARRY = 'koko-carry/generated.png'
PROPS = 'koko-listen/props-source.png'
TEACHER = 'teacher-talk/generated.png'
HANDS = 'teacher-talk/hands-source.png'
ARM = 'teacher-talk/arm-source.png'

# Crop coordinates are relative to the original generated sheet.
KOKO = {
    'body': (LISTEN, (232, 8, 740, 880)),
    'left': (LISTEN, (875, 145, 1094, 504)),
    'right': (LISTEN, (1238, 145, 1462, 504)),
    'pad': (LISTEN, (960, 540, 1192, 830)),
    'pencil': (LISTEN, (1264, 540, 1360, 830)),
    'left-type': (TYPE, (723, 100, 1040, 477)),
    'right-type': (TYPE, (1118, 100, 1436, 477)),
    'keys': (TYPE, (739, 717, 1360, 958)),
    'left-carry': (CARRY, (756, 83, 975, 447)),
    'right-carry': (CARRY, (1157, 83, 1374, 448)),
    'box': (CARRY, (678, 646, 978, 952)),
    'lens': (PROPS, (.07, .02, .43, .51)),
    'cabinet': (PROPS, (.56, .01, .94, .50)),
    'card': (PROPS, (.08, .59, .42, .93)),
    'palm': (PROPS, (.59, .53, .90, .98)),
}

TEACHER_PARTS = {
    'body': (TEACHER, (.022, .06, .275, .96)),
    'smile': (TEACHER, (.284, .055, .538, .454)),
    'thought': (TEACHER, (.284, .485, .538, .875)),
    'left': (TEACHER, (.547, .155, .745, .41)),
    'right': (TEACHER, (.780, .155, .980, .41)),
    'tablet': (TEACHER, (.565, .57, .706, .866)),
    'phone': (TEACHER, (.73, .57, .83, .866)),
    'bubble': (TEACHER, (.85, .62, .97, .81)),
    'point': (HANDS, (.01, .03, .30, .97)),
    'clap-left': (HANDS, (.30, .03, .51, .97)),
    'clap-right': (HANDS, (.51, .03, .73, .97)),
    'upper-sleeve': (ARM, (.025, .13, .49, .40)),
    'fore-sleeve': (ARM, (.51, .13, .97, .40)),
    'scan-grip': (ARM, (.10, .48, .40, .89)),
    'think-grip': (ARM, (.60, .62, .85, .86)),
    'tablet-grip': (TEACHER, (.658, .216, .744, .334)),
}

SCENES = {
    'koko-listen': ('body', 'left', 'right', 'pad', 'pencil'),
    'koko-type': ('body', 'left-type', 'right-type', 'keys'),
    'koko-carry': ('body', 'left-carry', 'right-carry', 'box'),
    'koko-inspect': ('body', 'left', 'right', 'lens'),
    'koko-file': ('body', 'left', 'right', 'cabinet', 'card'),
    'koko-wave': ('body', 'left', 'right', 'palm'),
    'teacher-talk': ('body', 'smile', 'thought', 'left', 'right', 'tablet', 'bubble'),
    'teacher-point': ('body', 'smile', 'tablet', 'tablet-grip', 'upper-sleeve',
                      'fore-sleeve', 'point', 'think-grip'),
    'teacher-scan': ('body', 'smile', 'tablet', 'tablet-grip', 'upper-sleeve',
                     'fore-sleeve', 'scan-grip', 'think-grip'),
    'teacher-think': ('body', 'smile', 'thought', 'tablet', 'tablet-grip',
                      'upper-sleeve', 'fore-sleeve', 'think-grip'),
    'teacher-clap': ('body', 'smile', 'thought', 'left', 'right', 'clap-left', 'clap-right'),
}


def extract(source, box):
    with Image.open(HERE / source) as original:
        if isinstance(box[0], float):
            box = tuple(round(value * span) for value, span in zip(box, original.size * 2))
        pixels = np.array(original.convert('RGBA').crop(box))

    if source in (PROPS, TEACHER, HANDS, ARM):
        rgb = pixels[..., :3].astype(np.int16)
        violet = np.minimum(rgb[..., 0] - rgb[..., 1], rgb[..., 2] - rgb[..., 1])
        alpha = np.clip((44 - violet) * (255 / 32), 0, 255).astype(np.uint8)
    else:
        alpha = pixels[..., 3].copy()

    # Discard detached specks and low-alpha color haze in the generated sheets.
    labels, count = ndimage.label(alpha > 100)
    if not count:
        raise ValueError(f'No opaque subject in {source} at {box}')
    sizes = np.bincount(labels.ravel())
    sizes[0] = 0
    foreground = labels == sizes.argmax()
    edge = ndimage.binary_dilation(ndimage.binary_fill_holes(foreground), iterations=2)
    pixels[..., 3] = np.where(edge & (alpha >= 12), alpha, 0)
    sprite = Image.fromarray(pixels)
    return sprite.crop(sprite.getbbox())


def build_atlas(name, directory):
    teacher = name.startswith('teacher-')
    sources = TEACHER_PARTS if teacher else KOKO
    names = SCENES[name]
    atlas = Image.new('RGBA', (832, 832))
    boxes = {}
    for index, key in enumerate(names):
        sprite = extract(*sources[key])
        if teacher and key == 'body':
            # The sheet includes resting outer sleeves. Remove those so the
            # independently posed arms can cover the resulting shoulder joins.
            width, height = sprite.size
            mask = Image.new('L', sprite.size)
            outline = [(0.24, 0), (.76, 0), (.81, .12), (.80, .375),
                       (.89, .50), (.90, 1), (.1, 1), (.11, .50),
                       (.20, .375), (.19, .12)]
            ImageDraw.Draw(mask).polygon([(round(x * width), round(y * height))
                                          for x, y in outline], fill=255)
            sprite.putalpha(Image.fromarray(np.minimum(np.asarray(mask),
                                                       np.asarray(sprite.getchannel('A')))))
        column, row = index % 3, index // 3
        sprite = ImageOps.contain(sprite, (255, 255), RESAMPLE)
        left = (column * 832 // 3) + 11
        top = (row * 832 // 3) + 11
        atlas.alpha_composite(sprite, (left, top))
        boxes[key] = (left, top, left + sprite.width, top + sprite.height)

    path = directory / 'parts.webp'
    atlas.save(path, lossless=True, method=6)
    with Image.open(path) as sheet:
        return {key: sheet.crop(box) for key, box in boxes.items()}


def layer(canvas, sprite, x, y, height, angle=0, pin=(.5, .5)):
    """Place a part with its pivot at x, y and rotate about that pivot."""
    width = max(1, round(sprite.width * height / sprite.height))
    piece = sprite.resize((width, height), RESAMPLE)
    px, py = round(pin[0] * width), round(pin[1] * height)
    if angle:
        radius = max(width, height) + 2
        rotatable = Image.new('RGBA', (2 * radius, 2 * radius))
        rotatable.alpha_composite(piece, (radius - px, radius - py))
        piece = rotatable.rotate(angle, Image.Resampling.BICUBIC)
        px, py = radius, radius
    canvas.alpha_composite(piece, (round(x) - px, round(y) - py))


def keep(sprite, area):
    """Mask off a replaceable hand or leg while preserving the sprite origin."""
    piece = Image.new('RGBA', sprite.size)
    box = tuple(round(value * span) for value, span in zip(area, sprite.size * 2))
    piece.paste(sprite.crop(box), box[:2])
    return piece


def joint(sprite, x, y, height, angle, pivot, target):
    """Return the stage position of a joint on a rotated part."""
    dx = (target[0] - pivot[0]) * height * sprite.width / sprite.height
    dy = (target[1] - pivot[1]) * height
    turn = math.radians(angle)
    return (x + dx * math.cos(turn) + dy * math.sin(turn),
            y - dx * math.sin(turn) + dy * math.cos(turn))


def smooth(value):
    value = max(0.0, min(1.0, value))
    return value * value * (3 - 2 * value)


def movement(frame):
    # The first 50 ms frame is already slightly past the start of the action.
    return smooth((frame + 1) / 22) if frame is not None else 0


def koko_pose(action, parts, frame):
    image = Image.new('RGBA', SIZE)
    phase = movement(frame)
    t = 0 if frame is None else (frame + 1) * FRAME_MS / 1000
    active = 0 if frame is None else 1 - smooth((t - 1.05) / .45)
    pulse = math.sin(t * math.tau)
    x, y = 224, 410
    if action == 'carry':
        x += -48 + 94 * phase
        y -= 9 * abs(math.sin(t * 12)) * active
    if action == 'file':
        x -= 45

    body = parts['body']
    if action == 'carry':
        for side, edge in ((-1, (0, .80, .5, 1)), (1, (.5, .80, 1, 1))):
            stride = math.sin(t * 12) * side * active
            layer(image, keep(body, edge), x + side * 36 + 13 * stride,
                  y - 60 - max(0, stride) * 10, 346, 7 * stride,
                  pin=(.5 + side * .18, .827))
        body = keep(body, (0, 0, 1, .836))
    layer(image, body, x, y, 346, pin=(.5, 1))
    shoulder_y = y - 155
    left_x, right_x = x - 56, x + 56
    if action in ('type', 'carry'):
        suffix = '-type' if action == 'type' else '-carry'
        prop = 'keys' if action == 'type' else 'box'
        if action == 'carry':
            for hand, shoulder, pivot in [('left', left_x, .50), ('right', right_x, .50)]:
                layer(image, parts[hand + suffix], shoulder, shoulder_y, 109,
                      (-12 if hand == 'left' else 12) * phase, pin=(pivot, .12))
            layer(image, parts[prop], x, y - 102 - 14 * phase, 86, 2 * pulse * active)
        else:
            layer(image, parts[prop], x, y - 89, 61, 0)
            taps = 13 * math.sin(t * math.tau * 3.45) * active
            layer(image, parts['left-type'], left_x - 7, shoulder_y, 101,
                  -10 + taps, pin=(.15, .12))
            layer(image, parts['right-type'], right_x + 6, shoulder_y, 101,
                  10 + taps, pin=(.85, .12))
        return image

    layer(image, parts['left'], left_x, shoulder_y, 109,
          -17 if action == 'listen' else -7, pin=(.73, .14))
    if action == 'listen':
        layer(image, parts['pad'], x - 34, y - 99, 92, -8)
        write = math.sin(t * 24) * active
        layer(image, parts['right'], right_x, shoulder_y, 109,
              -42 * phase + 8 * write, pin=(.27, .14))
        layer(image, parts['pencil'], x + 81 - 88 * phase + 7 * write,
              y - 104 + 20 * phase + 4 * write, 79, 160 - 31 * phase + 7 * write)
    elif action == 'inspect':
        layer(image, parts['right'], right_x, shoulder_y, 107,
              104 * phase + 7 * pulse * active, pin=(.27, .14))
        layer(image, parts['lens'], x + 86 + 18 * pulse * active,
              y - 95 - 109 * phase, 108, -11 + 16 * phase)
    elif action == 'file':
        layer(image, parts['right'], right_x, shoulder_y, 107,
              35 * phase + 6 * pulse * active, pin=(.27, .14))
        drawer_x = x + 145
        if phase < .83:
            insert = smooth(phase / .83)
            layer(image, parts['card'], x + 73 + 49 * insert, y - 135 + 24 * insert,
                  max(10, round(48 * (1 - .75 * smooth((phase - .48) / .36)))), -8)
        layer(image, parts['cabinet'], drawer_x, y - 66, 131)
    elif action == 'wave':
        wrist_angle = 112 * smooth(phase * 3) + math.sin(t * 16) * 13 * active
        arm = parts['right']
        lifting = phase > .07
        layer(image, keep(arm, (0, 0, 1, .77)) if lifting else arm, right_x,
              shoulder_y, 101, wrist_angle, pin=(.27, .14))
        if lifting:
            wrist = joint(arm, right_x, shoulder_y, 101,
                          wrist_angle, (.27, .14), (.74, .72))
            layer(image, parts['palm'], *wrist, 58, wrist_angle - 112,
                  pin=(.48, .89))
    return image


UPPER_ARM = 43
FOREARM = 42


def advance(origin, length, angle):
    direction = math.radians(angle)
    return (origin[0] + length * math.cos(direction),
            origin[1] + length * math.sin(direction))


def teacher_arm(image, parts, shoulder, upper_angle, fore_angle):
    """Keep both sleeve sections rigid and put the bend at the shared elbow."""
    elbow = advance(shoulder, UPPER_ARM, upper_angle)
    for key, pin, origin, angle, length in (
        ('upper-sleeve', .10, shoulder, upper_angle, UPPER_ARM),
        ('fore-sleeve', .15, elbow, fore_angle, FOREARM),
    ):
        sleeve = parts[key]
        width = length / (.90 - pin)
        height = round(width * sleeve.height / sleeve.width)
        layer(image, sleeve, *origin, height, -angle, pin=(pin, .5))
    return advance(elbow, FOREARM, fore_angle)


def teacher_tool_pose(image, parts, x, shoulder_y, action, phase, t, active):
    layer(image, parts['tablet'], x - 22, shoulder_y + 55, 77, 7)
    left = teacher_arm(image, parts, (x - 37, shoulder_y), 130, 15)
    layer(image, parts['tablet-grip'], *left, 21, -10, pin=(.16, .45))

    upper_end, fore_end = {'point': (29, -16), 'scan': (56, -66),
                          'think': (63, -113)}[action]
    upper = 61 + (upper_end - 61) * phase
    fore = 107 + (fore_end - 107) * phase
    if action == 'scan':
        fore += 6 * math.sin(t * 9) * active * phase
    wrist = teacher_arm(image, parts, (x + 37, shoulder_y), upper, fore)
    if phase < .18 or action == 'think':
        layer(image, parts['think-grip'], *wrist, 23, -fore,
              pin=(.12, .52))
    elif action == 'point':
        # The original pointing sprite includes a cuff. Overlap that cuff
        # with the joint so the same sleeve does not appear twice.
        layer(image, parts['point'], *wrist, 27, 3, pin=(.34, .59))
    else:
        layer(image, parts['scan-grip'], *wrist, 65, -5 + 6 * phase,
              pin=(.19, .71))
    return image


def teacher_pose(action, parts, frame):
    image = Image.new('RGBA', SIZE)
    phase = movement(frame)
    t = 0 if frame is None else (frame + 1) * FRAME_MS / 1000
    active = 0 if frame is None else 1 - smooth((t - 1.05) / .45)
    x, feet, shoulder = 215, 411, 163
    layer(image, parts['body'], x, feet, 275, pin=(.5, 1))
    thinking = action == 'think' and frame is not None
    mouth_closed = action == 'talk' and active and math.sin(t * 22) < -.22
    tilt = -13 * phase if thinking else 2 * math.sin(t * 9) * active
    layer(image, parts['thought' if thinking or mouth_closed else 'smile'],
          x, 148, 124, tilt, pin=(.5, .89))

    if action in ('point', 'scan', 'think'):
        return teacher_tool_pose(image, parts, x, shoulder, action, phase, t, active)

    left_arm, right_arm = parts['left'], parts['right']
    left_pivot, right_pivot = (.24, .11), (.77, .11)
    sleeve_left = keep(left_arm, (0, 0, .61, 1))
    sleeve_right = keep(right_arm, (.39, 0, 1, 1))

    if action == 'clap':
        closeness = (1 - math.cos(t * math.tau * 3.1)) * active / 2
        for arm, sleeve, name, side, pivot, cuff in (
            (left_arm, sleeve_left, 'clap-left', -1, left_pivot, (.58, .69)),
            (right_arm, sleeve_right, 'clap-right', 1, right_pivot, (.42, .69)),
        ):
            shoulder_x = x + side * 40
            angle = side * (30 - 49 * closeness)
            layer(image, sleeve, shoulder_x, shoulder, 93, angle, pin=pivot)
            wrist_x, wrist_y = joint(arm, shoulder_x, shoulder, 93, angle, pivot, cuff)
            layer(image, parts[name], wrist_x, wrist_y, 58,
                  -side * 8, pin=(.54, .86))
        return image

    layer(image, parts['tablet'], x - 23, shoulder + 60, 82, 7)
    layer(image, left_arm, x - 38, shoulder, 92, -45, pin=left_pivot)
    beat = 11 * math.sin(t * 12) * active
    layer(image, right_arm, x + 39, shoulder, 96,
          47 * phase + beat, pin=right_pivot)
    if phase:
        layer(image, parts['bubble'], x + 97, 103 - 14 * phase,
              round(32 + 15 * phase), -5)
    return image


def gif_frames(frames):
    # A common palette prevents color flicker. Reserve index 255 for alpha.
    strip = Image.new('RGB', (SIZE[0], SIZE[1] * 5), '#f7f1e5')
    for index, frame in enumerate(frames[::7]):
        strip.paste(frame, (0, index * SIZE[1]), frame.getchannel('A'))
    palette = strip.quantize(colors=255, method=Image.Quantize.MEDIANCUT)
    table = palette.getpalette()[:255 * 3] + [247, 241, 229]
    palette.putpalette(table)
    for frame in frames:
        colors = frame.convert('RGB').quantize(palette=palette, dither=Image.Dither.NONE)
        data = np.asarray(colors).copy()
        alpha = np.asarray(frame.getchannel('A'))
        data[(data == ALPHA_INDEX) & (alpha >= 98)] = 0
        data[alpha < 98] = ALPHA_INDEX
        indexed = Image.frombytes('P', frame.size, data.tobytes())
        indexed.putpalette(table)
        yield indexed


def build(name):
    directory = HERE / name
    parts = build_atlas(name, directory)
    render = teacher_pose if name.startswith('teacher-') else koko_pose
    action = name.split('-', 1)[1]
    frames = [render(action, parts, index) for index in range(FRAME_COUNT)]
    path = ART / f'character-{name}'
    render(action, parts, None).save(f'{path}-idle.webp', lossless=True, method=6)
    frames[-1].save(f'{path}.webp', lossless=True, method=6)
    indexed = iter(gif_frames(frames))
    first = next(indexed)
    # The usual save() coalesces identical frames and changes individual delays.
    # Write the full frames to preserve every 50 ms tick, including the settle.
    info = {'duration': FRAME_MS, 'transparency': ALPHA_INDEX, 'disposal': 2}
    header, _ = GifImagePlugin.getheader(first, info={'background': ALPHA_INDEX})
    with Path(f'{path}.gif').open('wb') as output:
        output.writelines(header)
        output.writelines(GifImagePlugin.getdata(first, **info))
        for frame in indexed:
            output.writelines(GifImagePlugin.getdata(frame, **info))
        output.write(b';')
    print(f'{name}: {FRAME_COUNT} × {FRAME_MS} ms, {SIZE[0]}×{SIZE[1]} px')


if __name__ == '__main__':
    for scene in sys.argv[1:]:
        build(scene)
