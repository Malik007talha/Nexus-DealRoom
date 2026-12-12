import { ApiError } from './ApiError.js';

const PREFIX = 'data:image/png;base64,';
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_BYTES = 300 * 1024;
const MIN = { width: 50, height: 20 };
const MAX = { width: 2000, height: 1000 };

const invalid = (msg = 'The signature image is not valid') => ApiError.badRequest(msg);

/**
 * Accepts only a plain, non-interlaced PNG data URL of a sensible size, and checks the real
 * file header rather than trusting the declared type.
 */
export function parsePngDataUrl(dataUrl) {
  if (!dataUrl.startsWith(PREFIX)) throw invalid('The signature must be a PNG image');
  const base64 = dataUrl.slice(PREFIX.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) throw invalid();

  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length > MAX_BYTES) throw invalid('The signature image is too large');
  if (buffer.length < 33 || !buffer.subarray(0, 8).equals(PNG_MAGIC) || buffer.subarray(12, 16).toString('ascii') !== 'IHDR') {
    throw invalid();
  }

  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  if (width < MIN.width || height < MIN.height) throw invalid('The signature image is too small');
  if (width > MAX.width || height > MAX.height) throw invalid('The signature image is too large');
  if (buffer[28] !== 0) throw invalid('Interlaced images are not supported');

  return { buffer, width, height };
}