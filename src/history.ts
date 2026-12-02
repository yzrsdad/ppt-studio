const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const identified = (a) =>
  Array.isArray(a) &&
  a.every((x) => x && typeof x === "object" && typeof x.id === "string");
// Reverse the user's transaction against the latest document, preserving unrelated generator writes.
export function restoreDelta(live, from, to) {
  if (same(from, to)) return live;
  if (same(live, from)) return structuredClone(to);
  if (identified(from) && identified(to) && identified(live)) {
    const target = new Map(to.map((x) => [x.id, x])),
      base = new Map(from.map((x) => [x.id, x]));
    const result = live
      .filter((x) => !(base.has(x.id) && !target.has(x.id)))
      .map((x) =>
        target.has(x.id) && base.has(x.id)
          ? restoreDelta(x, base.get(x.id), target.get(x.id))
          : x,
      );
    for (let i = 0; i < to.length; i++) {
      const x = to[i];
      if (!base.has(x.id) && !result.some((v) => v.id === x.id)) {
        const next = result.findIndex((v) =>
          to.slice(i + 1).some((y) => y.id === v.id),
        );
        result.splice(next < 0 ? result.length : next, 0, structuredClone(x));
      }
    }
    const existing = from.filter((x) => target.has(x.id)).map((x) => x.id);
    if (
      !same(
        existing,
        to.filter((x) => base.has(x.id)).map((x) => x.id),
      )
    ) {
      const order = to
        .map((x) => result.find((y) => y.id === x.id))
        .filter(Boolean);
      let j = 0;
      return result.map((x) => (target.has(x.id) ? order[j++] : x));
    }
    return result;
  }
  if (
    [live, from, to].every(
      (x) => x && typeof x === "object" && !Array.isArray(x),
    )
  ) {
    const result = { ...live };
    for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
      if (!(key in to)) {
        if (same(result[key], from[key])) delete result[key];
      } else result[key] = restoreDelta(result[key], from[key], to[key]);
    }
    return result;
  }
  return live;
}
