import assert from 'node:assert/strict';
import test from 'node:test';
import { ImageValidationError, MAX_IMAGE_BYTES, validateRecipeImage } from '../lib/images.js';
import { imageDataUrl, jpeg, replacementDataUrl } from './helpers/recipe-image.js';

test('validates JPEG bytes and produces stable versions for image cache invalidation', () => {
  const image = validateRecipeImage(imageDataUrl);
  assert.deepEqual(image.data, jpeg);
  assert.equal(validateRecipeImage(imageDataUrl).version, image.version);
  assert.notEqual(validateRecipeImage(replacementDataUrl).version, image.version);
  assert.equal(validateRecipeImage(undefined), undefined);
  assert.equal(validateRecipeImage(null), null);
});

test('rejects arbitrary files, malformed encodings, oversized payloads, and huge dimensions', () => {
  const tooWide = Buffer.from(jpeg);
  const frame = tooWide.indexOf(Buffer.from([0xff, 0xc0]));
  tooWide.writeUInt16BE(50_000, frame + 7);
  const invalidImages = [
    {}, [], 123, '',
    'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    'data:image/jpeg;base64,aGVsbG8=',
    'data:image/jpeg;base64,!!!!',
    `data:image/jpeg;base64,${jpeg.subarray(0, -2).toString('base64')}`,
    `data:image/jpeg;base64,${tooWide.toString('base64')}`,
    `data:image/jpeg;base64,${Buffer.alloc(MAX_IMAGE_BYTES + 1).toString('base64')}`,
  ];
  for (const image of invalidImages) {
    assert.throws(() => validateRecipeImage(image), ImageValidationError);
  }
});
