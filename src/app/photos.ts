import { localDate } from '../core/dates.ts';
import { photoPath, type Photo } from '../core/sync.ts';

/** A photo picked on the phone: a preview to show, and a smaller copy to upload, as base64. */
export interface NewPhoto { url: string; base64: string }

/** The most photos one meal or message can have. */
export const MAX_PHOTOS = 6;

/** Picked photos, ready to save with a log: their files, and the `photos` field that lists them. */
export function photoFiles(photos: NewPhoto[], date = localDate()): { files: Photo[]; fields: { photos?: string[] } } {
  const files = photos.map((p) => ({ path: photoPath(date), base64: p.base64 }));
  return { files, fields: files.length ? { photos: files.map((f) => f.path) } : {} };
}
