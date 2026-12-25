import { SPRITES } from '../theme/diorama/sprites';

/** The goods pictures as loaded images, for the signs drawn on the board. */
export const ResIcons: Record<string, HTMLImageElement> = {};

export async function loadResIcons() {
  await Promise.all(
    ['brick', 'lumber', 'wool', 'grain', 'ore', 'fish'].map(
      (r) =>
        new Promise<void>((done) => {
          const img = new Image();
          img.onload = img.onerror = () => done();
          img.src = SPRITES[r];
          ResIcons[r] = img;
        }),
    ),
  );
}
