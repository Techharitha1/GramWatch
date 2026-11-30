export type JwtConfiguration = {
  secret: string;
  expiresInSeconds: number;
};

const minimumSecretBytes = 32;
const secondsByUnit: Record<string, number> = {
  s: 1,
  m: 60,
  h: 60 * 60,
  d: 24 * 60 * 60,
};

export function getJwtConfiguration(): JwtConfiguration | null {
  const secret = process.env.JWT_SECRET?.trim();
  const expiresIn = process.env.JWT_EXPIRES_IN?.trim();

  if (
    !secret ||
    Buffer.byteLength(secret, "utf8") < minimumSecretBytes ||
    new Set(secret).size < 8 ||
    /replace|change.?me|your.?secret|placeholder|example/i.test(secret)
  ) {
    return null;
  }

  const durationMatch = /^([1-9]\d*)([smhd])$/i.exec(expiresIn ?? "");

  if (!durationMatch) {
    return null;
  }

  const amount = Number(durationMatch[1]);
  const unit = durationMatch[2].toLowerCase();
  const expiresInSeconds = amount * secondsByUnit[unit];

  if (!Number.isSafeInteger(expiresInSeconds)) {
    return null;
  }

  return { secret, expiresInSeconds };
}
