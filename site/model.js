/* Counts are primary. Rounded display strings never decide a comparison. */
(function (root, factory) {
  const model = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = model;
  else root.Headline = model;
})(globalThis, function () {
  "use strict";

  const rooms = [
    { name: "East", total: 74, first: 20, returning: 80 },
    { name: "West", total: 56, first: 80, returning: 20 }
  ].map(room => Object.freeze({
    ...room,
    min: Math.max(0, room.total - room.returning),
    max: Math.min(room.first, room.total)
  }));
  const initial = Object.freeze([12, 42]);
  const example = Object.freeze([8, 38]);

  function fraction(n, d) {
    if (!Number.isInteger(n) || !Number.isInteger(d) || d <= 0 || n < 0 || n > d) {
      throw new RangeError("Expected a count between zero and the group size.");
    }
    return { n, d };
  }
  const percent = r => r.n * 100 / r.d;
  const format = (value, places = 2) => Number(value.toFixed(places)) + "%";
  const label = r => format(percent(r));
  const compare = (a, b) => Math.sign(a.n * b.d - b.n * a.d);
  const leader = (a, b) => ["West", "Tie", "East"][compare(a, b) + 1];

  function analyze(pair) {
    if (!Array.isArray(pair) || pair.length !== 2) throw new RangeError("Two counts required.");
    const first = rooms.map((room, i) => fraction(pair[i], room.first));
    const returning = rooms.map((room, i) => fraction(room.total - pair[i], room.returning));
    const pooled = rooms.map(room => fraction(room.total, room.first + room.returning));
    const leads = [leader(...first), leader(...returning)];
    const kind = leads.includes("Tie") ? "tie" : leads[0] === leads[1] ? leads[0].toLowerCase() : "split";
    return { first, returning, pooled, leads, kind, won: kind === "west" };
  }

  // Use a shared first-time percentage, independent of the observed enrollment mix.
  function standardize(pair, weight) {
    if (!Number.isInteger(weight) || weight < 0 || weight > 100) throw new RangeError("Invalid share.");
    const s = analyze(pair);
    return s.first.map((a, i) => {
      const b = s.returning[i];
      return fraction(weight * a.n * b.d + (100 - weight) * b.n * a.d, 100 * a.d * b.d);
    });
  }

  const cases = [];
  const counts = { east: 0, west: 0, split: 0, tie: 0 };
  for (let y = rooms[1].max; y >= rooms[1].min; --y) {
    for (let x = rooms[0].min; x <= rooms[0].max; ++x) {
      const pair = Object.freeze([x, y]);
      const { kind } = analyze(pair);
      ++counts[kind];
      cases.push(Object.freeze({ pair, kind }));
    }
  }
  const winners = cases.filter(item => item.kind === "west").map(item => item.pair);
  const distance = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  function nearest(pair) {
    analyze(pair);
    return winners.reduce((a, b) => distance(pair, a) <= distance(pair, b) ? a : b);
  }
  function hintStep(pair) {
    const dest = nearest(pair);
    if (distance(dest, pair) === 0) return null;
    const i = Math.abs(dest[0] - pair[0]) >= Math.abs(dest[1] - pair[1]) ? 0 : 1;
    const direction = Math.sign(dest[i] - pair[i]);
    const next = pair.slice();
    next[i] += direction;
    return { next, i, direction };
  }

  function pool(rows) {
    return fraction(rows.reduce((s, r) => s + r.n, 0), rows.reduce((s, r) => s + r.d, 0));
  }
  const seasons = [
    [fraction(12, 48), fraction(183, 582)],
    [fraction(104, 411), fraction(45, 140)]
  ];
  return Object.freeze({
    rooms: Object.freeze(rooms), initial, example, analyze, standardize, compare, leader, label,
    percent, format, nearest, hintStep, cases: Object.freeze(cases), counts: Object.freeze(counts),
    pool, seasons
  });
});
