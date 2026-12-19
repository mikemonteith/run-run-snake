// Sprites cropped from the hand drawing (see tools/extract_sprites.py).
// `anchor` is the pixel in the image that sits on the tile centre, and `fit` is the
// width in image pixels that should span one tile.
export const SPRITES = {
  snakeHead: { src: 'assets/snake-head.png', anchor: { x: 68, y: 151 }, fit: 118 }, // drawn facing up
  mouse: { src: 'assets/mouse.png', anchor: { x: 150, y: 190 }, fit: 230 },        // drawn facing left
};

export async function loadSprites() {
  await Promise.all(Object.values(SPRITES).map((s) => new Promise((resolve, reject) => {
    s.img = new Image();
    s.img.onload = resolve;
    s.img.onerror = () => reject(new Error(`Could not load ${s.src}`));
    s.img.src = s.src;
  })));
  return SPRITES;
}
