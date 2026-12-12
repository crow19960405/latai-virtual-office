const CONTROL = /\p{Cc}/gu;
const BIDI = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const MAX_DESCRIPTION = 80;

export function countGraphemes(value) {
  const segmenter = new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' });
  let count = 0;
  for (const _ of segmenter.segment(value)) count += 1;
  return count;
}

export function limitGraphemes(value, max = MAX_DESCRIPTION) {
  const segmenter = new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' });
  let out = '';
  let count = 0;
  for (const { segment } of segmenter.segment(value)) {
    if (count >= max) break;
    out += segment;
    count += 1;
  }
  return out;
}

function stripTags(value) {
  let current = value;
  let previous;
  do {
    previous = current;
    current = current.replace(/<[^>]*>/g, '');
  } while (current !== previous);
  return current.replace(/[<>]/g, '');
}

export function sanitizeDescription(input) {
  if (typeof input !== 'string') {
    throw new TypeError('description must be a string');
  }
  const stripped = stripTags(input.normalize('NFKC'))
    .replace(CONTROL, '')
    .replace(BIDI, '')
    .trim();
  return limitGraphemes(stripped, MAX_DESCRIPTION);
}

export { MAX_DESCRIPTION };
