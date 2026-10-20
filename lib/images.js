import { createHash } from 'node:crypto';

export const MAX_IMAGE_BYTES = 512_000;
const MAX_IMAGE_DIMENSION = 1280;
const dataUrlPrefix = 'data:image/jpeg;base64,';

export class ImageValidationError extends Error {}

// The editor re-encodes uploads as JPEG. Check the actual JPEG frame as well as
// the declared format so arbitrary files and oversized images cannot be stored.
function jpegDimensions(data) {
  if (data.length < 4 || data.readUInt16BE(0) !== 0xffd8
    || data.readUInt16BE(data.length - 2) !== 0xffd9) return null;

  let offset = 2;
  while (offset + 3 < data.length) {
    if (data[offset++] !== 0xff) return null;
    while (data[offset] === 0xff) offset += 1;
    const marker = data[offset++];
    if (marker === 0xda || marker === 0xd9) return null;
    if (offset + 2 > data.length) return null;
    const length = data.readUInt16BE(offset);
    if (length < 2 || offset + length > data.length) return null;
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (length < 8) return null;
      return { height: data.readUInt16BE(offset + 3), width: data.readUInt16BE(offset + 5) };
    }
    offset += length;
  }
  return null;
}

export function validateRecipeImage(input) {
  // Omitting the field preserves an existing image; null explicitly removes it.
  if (input === undefined || input === null) return input;
  if (typeof input !== 'string' || !input.startsWith(dataUrlPrefix)) {
    throw new ImageValidationError('Välj en giltig bild i bildväljaren.');
  }

  const encoded = input.slice(dataUrlPrefix.length);
  if (encoded.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4) {
    throw new ImageValidationError('Bilden är för stor. Välj en mindre bild.');
  }
  if (!encoded || encoded.length % 4 !== 0
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new ImageValidationError('Bilden kunde inte läsas. Välj en annan bild.');
  }

  const data = Buffer.from(encoded, 'base64');
  const dimensions = jpegDimensions(data);
  if (data.length > MAX_IMAGE_BYTES || !dimensions
    || dimensions.width < 1 || dimensions.height < 1
    || dimensions.width > MAX_IMAGE_DIMENSION || dimensions.height > MAX_IMAGE_DIMENSION) {
    throw new ImageValidationError('Bilden kunde inte läsas eller är för stor. Välj en annan bild.');
  }

  return { data, version: createHash('sha256').update(data).digest('hex') };
}
