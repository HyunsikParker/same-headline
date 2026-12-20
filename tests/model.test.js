"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const m = require("../site/model");
const build = require("../build");

test("every legal allocation appears once, with the correct exact leader", () => {
  const keys = new Set();
  assert.equal(m.cases.length, 441);
  for (const { pair: [x,y], kind } of m.cases) {
    assert.ok(!keys.has(x + ":" + y));
    keys.add(x + ":" + y);
    const r = m.analyze([x,y]);
    assert.deepEqual(r.pooled, [{ n:74, d:100 }, { n:56, d:100 }]);
    assert.deepEqual(r.first, [{ n:x, d:20 }, { n:y, d:80 }]);
    assert.deepEqual(r.returning, [{ n:74-x, d:80 }, { n:56-y, d:20 }]);
    for (const group of [r.first, r.returning]) for (const { n,d } of group) {
      assert.ok(Number.isInteger(n) && 0 <= n && n <= d);
    }
    // Independent inequalities from putting East and West over a denominator of 80.
    const first = 4*x - y, returning = (74-x) - 4*(56-y);
    const expected = !first || !returning ? "tie" :
      first * returning < 0 ? "split" : first > 0 ? "east" : "west";
    assert.equal(kind, expected);
    assert.equal(r.won, expected === "west");
  }
  for (let x=0; x<=20; x++) for (let y=36; y<=56; y++) assert.ok(keys.has(x+":"+y));
  assert.deepEqual(m.counts, { east:122, west:29, split:280, tie:10 });
});

test("ties and inputs outside the lattice never become wins", () => {
  const tie = m.analyze([10,40]);
  assert.deepEqual(tie.leads, ["Tie","Tie"]);
  assert.deepEqual(tie.first.map(m.label), ["50%","50%"]);
  assert.deepEqual(tie.returning.map(m.label), ["80%","80%"]);
  for (const pair of [[0,35],[1,57],[-1,40],[21,40],[2.5,55],[9,NaN],[],{},["2",39]]) {
    assert.throws(() => m.analyze(pair), RangeError);
  }
  for (const weight of [1.5,NaN,101,-1]) {
    assert.throws(() => m.standardize(m.initial,weight), RangeError);
  }
});

test("paired counterexamples preserve every margin", () => {
  const before = m.analyze(m.initial), after = m.analyze(m.example);
  assert.deepEqual(before.pooled, after.pooled);
  assert.deepEqual(before.first.map(m.label), ["60%","52.5%"]);
  assert.deepEqual(before.returning.map(m.label), ["77.5%","70%"]);
  assert.deepEqual(after.first.map(m.label), ["40%","47.5%"]);
  assert.deepEqual(after.returning.map(m.label), ["82.5%","90%"]);
  assert.deepEqual(m.standardize(m.example,50).map(m.label), ["61.25%","68.75%"]);
});

test("hint path length equals the shortest graph distance from every position", () => {
  const queue = m.cases.filter(c => c.kind === "west").map(c => c.pair);
  const dist = new Map(queue.map(p => [p.join(),0]));
  for (const [x,y] of queue) {
    for (const [u,v] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]) {
      const k = [u,v].join();
      if (u < 0 || u > 20 || v < 36 || v > 56 || dist.has(k)) continue;
      dist.set(k, dist.get([x,y].join()) + 1);
      queue.push([u,v]);
    }
  }
  assert.equal(dist.size,441);
  for (const {pair} of m.cases) {
    const hint = m.hintStep(pair);
    if (dist.get(pair.join()) === 0) assert.equal(hint,null);
    else {
      assert.equal(dist.get(hint.next.join()), dist.get(pair.join()) - 1);
      assert.equal(hint.next[1-hint.i], pair[1-hint.i]);
      assert.equal(Math.abs(pair[hint.i] - hint.next[hint.i]), 1);
    }
  }
});

test("all 101 shared compositions preserve West's lead in each of the 29 reversals", () => {
  for (const {pair:[x,y],kind} of m.cases) {
    for (let w=0; w<=100; w++) {
      const [a,b] = m.standardize([x,y],w);
      const p = 4*x*w + (74-x)*(100-w);
      const q = y*w + 4*(56-y)*(100-w);
      assert.equal(a.n*8000, a.d*p);
      assert.equal(b.n*8000, b.d*q);
      assert.equal(m.compare(a,b),Math.sign(p-q));
      if (kind === "west") assert.ok(p < q);
    }
  }
});

test("the baseball transfer counts at-bats, not seasons", () => {
  const [j,d] = m.seasons;
  assert.ok(m.compare(j[0],d[0]) < 0 && m.compare(j[1],d[1]) < 0);
  assert.deepEqual(m.pool(j),{ n:195,d:630 });
  assert.deepEqual(m.pool(d),{ n:149,d:551 });
  assert.ok(m.compare(m.pool(j),m.pool(d)) > 0);
  assert.equal((195/630).toFixed(3),"0.310");
  assert.equal((149/551).toFixed(3),"0.270");
});

test("the deployed page matches the source and uses no remote runtime", () => {
  const html = build();
  assert.equal(readFileSync(path.join(__dirname,"../docs/index.html"),"utf8"), html);
  assert.doesNotMatch(html, /<(script|img|iframe|video)\b[^>]*\bsrc=|@import|<link[^>]*stylesheet|\b(fetch|XMLHttpRequest|localStorage|sessionStorage|sendBeacon)\b/);
  const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g)).map(t => t[1]);
  assert.equal(scripts.length, 2);
  scripts.forEach(source => new vm.Script(source));
  const context = {};
  vm.runInNewContext(scripts[0],context);
  assert.equal(context.Headline.cases.length,441);
  assert.equal(context.Headline.analyze([8,38]).won,true);
});

test("both pilot keys describe reversals, and the library control does not", () => {
  const rows = [
    [[6,15,35,50],[25,50,12,15],-1,41,37],
    [[18,45,12,15],[5,15,33,45],1,30,38],
    [[9,20,16,20],[8,20,15,20],1,25,23]
  ];
  rows.forEach(([a,b,each,n1,n2],i) => {
    const groups = ([n,d,k,v]) => [{n,d},{n:k,d:v}];
    const u = groups(a), v = groups(b);
    assert.deepEqual(u.map((r,j) => m.compare(r,v[j])),[each,each]);
    assert.deepEqual([m.pool(u).n,m.pool(v).n],[n1,n2]);
    assert.equal(m.pool(u).d,m.pool(v).d);
    assert.equal(m.compare(m.pool(u),m.pool(v)), i === 2 ? each : -each);
  });
});

test("both student groups in the explanation have the claimed ordering", () => {
  for (const {kind,pair} of m.cases) {
    if (kind !== "west") continue;
    const { first, returning } = m.analyze(pair);
    for (let i=0;i<2;++i) assert.equal(m.compare(first[i], returning[i]), -1);
  }
});
