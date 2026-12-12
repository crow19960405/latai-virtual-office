import crypto from 'node:crypto';

export function safeEqual(leftValue, rightValue) {
  const left = Buffer.from(String(leftValue), 'utf8');
  const right = Buffer.from(String(rightValue), 'utf8');
  if (left.length !== right.length) {
    crypto.timingSafeEqual(left, left);
    return false;
  }
  return crypto.timingSafeEqual(left, right);
}
