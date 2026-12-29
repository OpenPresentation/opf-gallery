"""Puts the filmed frames of an object on the light and the dark background and joins them into its two clips.
   python compose.py <object> <folder>"""
import os, shutil, subprocess, sys
from multiprocessing import Pool
import cv2
import numpy as np
from PIL import Image

WORK = os.environ.get("MOTION_WORK", "/tmp/opf-motion")
GROUNDS = {"light": "#F8F5EF", "dark": "#1B3948"}  # light1 and dark2 of the color scheme Studio
# object: (id of the clip, frames, runs back again, frames to rest at the start, frames to rest when open)
OBJECTS = {
    "motor": ("electric-motor", 106, True, 20, 45), "battery": ("battery-pack", 106, True, 20, 45),
    "turbine": ("wind-turbine", 120, False, 0, 0), "robot": ("robot-arm", 126, True, 20, 20),
    "chip": ("computer-chip", 106, True, 20, 45), "solar": ("solar-panel", 106, True, 20, 45),
    "phone": ("phone", 106, True, 20, 45), "building": ("office-building", 106, True, 20, 45),
    "truck": ("delivery-truck", 106, True, 20, 45), "globe": ("globe", 240, False, 0, 0),
}
W, H = 1600, 900


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


# The shadow fades out before it reaches the edge of the picture, so the clip has no visible border on a slide.
Y, X = np.linspace(0, 1, H)[:, None], np.linspace(0, 1, W)[None]
FADE = (smooth((1 - Y) / .22) * smooth(Y / .1) * smooth(X / .1) * smooth((1 - X) / .1)).astype("f4")


def compose(job):
    folder, index = job
    frame = np.asarray(Image.open(f"{folder}/f/{index:04d}.png")).astype("f4")
    alpha = frame[..., 3] / 255
    color = frame[..., :3] * alpha[..., None]
    # Thin glass and shadow over the empty ground come out grainy: smooth them, away from the solid parts.
    loose = (1 - cv2.dilate((alpha > .8).astype("u1"), np.ones((3, 3), np.uint8))).astype("f4")
    blur = lambda layer: cv2.GaussianBlur(layer, (0, 0), 2.2)
    weight = np.maximum(blur(loose), 1e-3)
    alpha = alpha * (1 - loose) + blur(alpha * loose) / weight * loose
    soft = np.stack([blur(color[..., c] * loose) for c in range(3)], -1) / weight[..., None]
    color = color * (1 - loose[..., None]) + soft * loose[..., None]
    # Black is shadow and fades out; everything else is the object and stays.
    solid = smooth((color.max(-1) / np.maximum(alpha, 1e-3) - 6) / 22)
    cover = np.clip((alpha - .035) / .965, 0, 1) * FADE * (1 - solid) + alpha * solid
    color = color / np.maximum(alpha, 1e-3)[..., None] * cover[..., None]
    for ground, value in GROUNDS.items():
        base = np.array([int(value[i:i + 2], 16) for i in (1, 3, 5)], "f4")
        picture = (color + base * (1 - cover[..., None]) + .5).clip(0, 255).astype("u1")
        Image.fromarray(picture).save(f"{folder}/{ground}/{index:04d}.png", compress_level=1)


if __name__ == "__main__":
    name, out = sys.argv[1:3]
    clip, frames, back, rest_start, rest_open = OBJECTS[name]
    folder = f"{WORK}/{name}"
    for ground in GROUNDS:
        os.makedirs(f"{folder}/{ground}", exist_ok=True)
    os.makedirs(out, exist_ok=True)
    with Pool(4) as pool:
        pool.map(compose, [(folder, index) for index in range(frames)])
    if back:
        order = [*range(frames), *[frames - 1] * rest_open, *range(frames - 2, -1, -1), *[0] * rest_start]
    else:
        order = [*range(frames)] * (2 if frames < 200 else 1)
    for ground in GROUNDS:
        # One numbered link per frame: ffmpeg reads its own "concat" list at 25 frames a second and then repeats every sixth one.
        sequence = f"{folder}/{ground}-sequence"
        shutil.rmtree(sequence, ignore_errors=True)
        os.makedirs(sequence)
        for position, index in enumerate(order):
            os.symlink(f"{folder}/{ground}/{index:04d}.png", f"{sequence}/{position:04d}.png")
        scale = "scale=1920:1080:flags=lanczos"
        run = lambda *args: subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *args], check=True)
        run("-framerate", "30", "-i", f"{sequence}/%04d.png", "-vf", f"{scale}:out_color_matrix=bt709:out_range=tv,format=yuv420p",
            "-c:v", "libx264", "-crf", "16", "-preset", "slow", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
            "-movflags", "+faststart", f"{out}/{clip}-{ground}.mp4")
        run("-i", f"{folder}/{ground}/{frames - 1 if back else 0:04d}.png", "-vf", scale, f"{out}/{clip}-{ground}.png")
