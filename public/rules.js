export function tokenize(value) {
  return value.toLocaleLowerCase('it-IT').normalize('NFD')
    .replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) ?? [];
}

function findMatches(tokens, boundary, phrase) {
  let count = 0;
  const first = Math.max(0, boundary - phrase.length + 1);
  for (let index = first; index <= tokens.length - phrase.length; index += 1) {
    if (phrase.every((word, offset) => word === tokens[index + offset])) count += 1;
  }
  return count;
}

const holdTime = 200;

export function createMatcher(rules) {
  const entries = rules.map((rule) => ({
    rule,
    phrase: tokenize(rule.phrase),
    observed: [],
    announced: 0,
  })).filter((entry) => entry.phrase.length);
  const tailLength = Math.max(0, ...entries.map((entry) => entry.phrase.length - 1));
  let tail = [];
  let previousText;
  let tokens;

  return (text, { final, now = performance.now() }) => {
    const changed = text !== previousText;
    if (changed) tokens = tail.concat(tokenize(text));
    previousText = text;
    const hits = [];
    for (const entry of entries) {
      if (changed) entry.count = findMatches(tokens, tail.length, entry.phrase);
      const { count } = entry;
      if (entry.observed.length > count) entry.observed.length = count;
      while (entry.observed.length < count) entry.observed.push(now);

      const confirmed = final ? count : entry.observed.filter((seen) => now - seen >= holdTime).length;
      if (confirmed > entry.announced) {
        hits.push({ rule: entry.rule, count: confirmed - entry.announced });
        entry.announced = confirmed;
      }

      if (final) {
        entry.observed = [];
        entry.announced = 0;
      }
    }

    if (final) {
      tail = tailLength ? tokens.slice(-tailLength) : [];
      previousText = undefined;
    }
    return hits;
  };
}
