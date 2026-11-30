'use strict';

const GA = (() => {
  const L = 8;
  const base = {
    n: 64, g: 60, k: 2, m: 2, pc: 80, pm: 10,
    a: -4, b: 0, seed: 6405
  };

  function validate(p) {
    const limits = {
      n: [3, 1000], g: [0, 1000], k: [1, L - 1],
      m: [1, L], seed: [0, 4294967295]
    };
    for (const [key, [lo, hi]] of Object.entries(limits)) {
      const v = p[key];
      if (!Number.isInteger(v) || v < lo || v > hi)
        throw Error(key + ' должно быть целым от ' + lo + ' до ' + hi);
    }
    for (const key of ['pc', 'pm']) {
      if (!(p[key] >= 0 && p[key] <= 100 && Number.isFinite(p[key])))
        throw Error('Вероятность должна лежать в пределах 0–100 %.');
    }
    if (!(Number.isFinite(p.a) && Number.isFinite(p.b) && p.a < p.b))
      throw Error('Нужны две конечные границы, левая меньше правой.');
    if (p.a < -4 || p.b > 0)
      throw Error('Границы должны удовлетворять −4 ≤ a < b ≤ 0.');
    const upper = p.b === 0 ? p.a * Number.EPSILON : p.b;
    if (!Number.isFinite(1 / upper))
      throw Error('Граница слишком близка к нулю для вычисления 1/x.');
  }

  // Линейный конгруэнтный генератор по модулю 2^32.
  function generator(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function value(x) { return 1 / x; }
  function exact(p) { return p.a; }

  function decode(genes, mode, p) {
    const radix = mode === 'A' ? 10 : 2;
    const scale = mode === 'A' ? 9 : 1;
    let sum = 0, max = 0;
    for (const gene of genes) {
      sum = sum * radix + gene;
      max = max * radix + scale;
    }
    // При b = 0 правый конец исключён из области определения.
    if (p.b === 0) {
      const u = sum / (mode === 'A' ? max + 1 : max);
      return p.a * (1 - u);
    }
    const u = sum / max;
    return Math.max(p.a, Math.min(p.b, (1 - u) * p.a + u * p.b));
  }

  function evaluate(genes, mode, p) {
    const x = decode(genes, mode, p);
    return {genes, x, fitness: value(x)};
  }

  // Три разных участника. Выбор родителей независимый.
  function tournament(pop, random) {
    const ids = new Set();
    while (ids.size < 3) ids.add(Math.floor(random() * pop.length));
    let best;
    for (const i of ids)
      if (!best || pop[i].fitness > best.fitness) best = pop[i];
    return best.genes;
  }

  function reproduce(pop, mode, p, random) {
    const a = tournament(pop, random), b = tournament(pop, random);
    let children = [a.slice(), b.slice()];
    if (random() < p.pc / 100) {
      children = [a.slice(0, p.k).concat(b.slice(p.k)),
                  b.slice(0, p.k).concat(a.slice(p.k))];
    }
    for (const genes of children) {
      if (random() < p.pm / 100) {
        const i = p.m - 1;
        if (mode === 'A')
          genes[i] = (genes[i] + 1 + Math.floor(9 * random())) % 10;
        else genes[i] = random();
      }
    }
    return children;
  }

  function solve(mode, p) {
    validate(p);
    if (!['A', 'B'].includes(mode)) throw Error('Неизвестное кодирование.');
    const random = generator(p.seed);
    function newGene() {
      const u = random();
      return mode === 'A' ? Math.floor(10 * u) : u;
    }
    let pop = Array.from({length: p.n}, () =>
      evaluate(Array.from({length: L}, newGene), mode, p));
    const history = [];
    for (let t = 0; t <= p.g; t++) {
      const best = pop.reduce((a, b) => a.fitness >= b.fitness ? a : b);
      history.push(best.fitness);
      if (t === p.g) {
        const xStar = exact(p);
        return {...best, y: value(best.x), xStar,
                error: Math.abs(best.x - xStar), history};
      }
      const next = [best];
      while (next.length < p.n) {
        for (const genes of reproduce(pop, mode, p, random)) {
          if (next.length === p.n) break;
          next.push(evaluate(genes, mode, p));
        }
      }
      pop = next;
    }
  }

  // Каждый опыт 2–7 меняет один параметр контрольного опыта.
  const changes = [{}, {n: 20}, {g: 2}, {pc: 0},
                   {pm: 0}, {k: 5}, {m: 1}];
  function series() {
    return changes.map(change => {
      const p = {...base, ...change};
      return {p, A: solve('A', p), B: solve('B', p)};
    });
  }
  return {base, solve, series};
})();
if (typeof module !== 'undefined') module.exports = GA;
