export function fontRuns(text, marks = []) {
  const cuts = [
    ...new Set([
      0,
      text.length,
      ...marks
        .flatMap((m) => [m.a, m.b])
        .filter((n) => n > 0 && n < text.length),
    ]),
  ].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((a, i) => ({
    text: text.slice(a, cuts[i + 1]),
    style: Object.assign(
      {},
      ...marks.filter((m) => m.a <= a && m.b > a).map((m) => m.style),
    ),
  }));
}
export function cssStyle(s) {
  return {
    fontWeight: s.bold === undefined ? undefined : s.bold ? "bold" : "normal",
    fontStyle:
      s.italic === undefined ? undefined : s.italic ? "italic" : "normal",
    textDecoration:
      [s.underline ? "underline" : "", s.strike ? "line-through" : ""]
        .filter(Boolean)
        .join(" ") || undefined,
    backgroundColor: s.highlight ? "#" + s.highlight : undefined,
    verticalAlign: s.superscript ? "super" : s.subscript ? "sub" : undefined,
    color: s.color ? "#" + s.color : undefined,
    fontFamily: s.fontFace,
    fontSize: s.fontSize ? s.fontSize / 9.6 + "cqw" : undefined,
  };
}

export function retainTextMarks(before, after, marks) {
  if (!marks.length || before === after) return marks;
  let start = 0;
  while (
    start < Math.min(before.length, after.length) &&
    before[start] === after[start]
  )
    start++;
  let oldEnd = before.length;
  let newEnd = after.length;
  while (
    oldEnd > start &&
    newEnd > start &&
    before[oldEnd - 1] === after[newEnd - 1]
  ) {
    oldEnd--;
    newEnd--;
  }
  const delta = newEnd - oldEnd;
  return marks.flatMap((mark) => {
    if (mark.a === 0 && mark.b === before.length)
      return [{ ...mark, b: after.length }];
    if (mark.b <= start) return [mark];
    if (mark.a >= oldEnd)
      return [{ ...mark, a: mark.a + delta, b: mark.b + delta }];
    const a = Math.min(mark.a, start);
    const b = mark.b > oldEnd ? mark.b + delta : Math.min(mark.b, start);
    return a < b ? [{ ...mark, a, b }] : [];
  });
}
