import crypto from 'crypto';

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const ephemeralSecret = crypto.randomBytes(32);

function getSessionSecret(): Buffer {
  const configured = process.env['SESSION_SECRET'];
  if (configured && configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  return ephemeralSecret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export interface SessionTokenPayload {
  sub: string;
  email: string;
  role: string;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionTokenPayload, 'exp'>): string {
  const fullPayload: SessionTokenPayload = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionTokenPayload;
    if (!decoded.sub || !decoded.email || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

const MAX_AVATAR_BYTES = 260 * 1024;
const AVATAR_DATA_URL_RE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;

export function validateAvatarDataUrl(input: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (input === null || input === '') {
    return { ok: true, value: '' };
  }
  if (typeof input !== 'string') {
    return { ok: false, error: 'Profile picture must be an image file.' };
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: true, value: '' };
  }
  const match = AVATAR_DATA_URL_RE.exec(trimmed);
  if (!match) {
    return {
      ok: false,
      error: 'Only PNG, JPEG, or WebP profile pictures are supported.',
    };
  }
  const mimeSubtype = match[1];
  const base64Payload = match[2];
  if (base64Payload.length > Math.ceil((MAX_AVATAR_BYTES * 4) / 3) + 16) {
    return {
      ok: false,
      error: 'Profile picture is too large. Please choose a smaller image.',
    };
  }

  let bytes: Buffer;
  try {
    bytes = Buffer.from(base64Payload, 'base64');
  } catch {
    return { ok: false, error: 'Could not read the uploaded image.' };
  }

  if (bytes.length < 12 || bytes.length > MAX_AVATAR_BYTES) {
    return { ok: false, error: 'Profile picture size is invalid.' };
  }

  const isPng =
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isWebp =
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP';

  const matchesMime =
    (mimeSubtype === 'png' && isPng) ||
    (mimeSubtype === 'jpeg' && isJpeg) ||
    (mimeSubtype === 'webp' && isWebp);

  if (!matchesMime) {
    return {
      ok: false,
      error: 'The uploaded file content does not match a valid image.',
    };
  }

  return { ok: true, value: `data:image/${mimeSubtype};base64,${bytes.toString('base64')}` };
}

