# The people's workshop

Makes the family (and next the Men in Black) ahead of time: each is sculpted, painted and saved to `public/people/<id>.bin` and `<id>.webp`.
The game only loads them (`src/render/people.js`); nothing here runs in it. Without the files, the old figure (`render/familyLooks.js`) stands in.

## Making one

    python3 -m venv venv && . venv/bin/activate
    pip install numpy scipy scikit-image trimesh xatlas fast-simplification opencv-python-headless pillow
    python ellen.py              # about 35 s, into public/people/
    python ellen.py some/folder  # or somewhere else, to look at first
    ONLY=head,hair python ellen.py some/folder  # some of the pieces, quicker

## What's here

- `kit.py`: the sculpting (smooth shapes blended together), the skeleton and which bone moves what, painting and shading, saving.
- `head.py`: a head from a picture. The front of the face is the shape measured in the concept art (`faces.json`); the skin is the art's own,
  with its light evened out so the game's light can do the work. `lit` says which side the art is lit from; `age` draws the lines of the years.
- `parts.py`: hands, shoes, buttons, seams, and `build()`.
- `ellen.py`: her measurements, colours, clothes. A new person is a file like this one.
- `faces.json`: 478 points on each face in `docs/concept-art/<id>-2.jpg` (measured once with MediaPipe's face mesh).

## A new person

1. Copy `ellen.py`, change the head's settings and the clothes, and build.
2. Add the id to `PEOPLE` in `src/render/people.js`. `tests/people.test.js` then checks the file, the skeleton and the poses.
3. Look at them sitting, kneeling, walking and lying down: cloth that crosses the hips needs its weights right (`SEAT` and `skirt_weights` in `ellen.py`).
