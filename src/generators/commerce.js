import { define, n, near } from './kit'

const cr = (x) => `₹${n(x)} crore`
export const nationalIncome = define(
  {
    id: 'national-income',
    version: 1,
    title: 'National income aggregates',
    chapters: ['12-030.national-income-and-related-aggregates'],
  },
  {
    easy(r) {
      const G = r.int(40, 99) * 100,
        d = r.int(2, 9) * 50
      return {
        q: `Gross Domestic Product at market price is ${cr(G)} and depreciation is ${cr(d)}. Find Net Domestic Product at market price.`,
        a: cr(G - d),
        wrong: near(G - d, [G + d, G, G - 2 * d], cr),
        steps: [[`Net = gross − depreciation = ${G} − ${d} = ${cr(G - d)}.`, 1]],
      }
    },
    moderate(r) {
      const G = r.int(40, 99) * 100,
        d = r.int(2, 9) * 50,
        t = r.int(3, 12) * 50
      return {
        q: `Gross Domestic Product at market price is ${cr(G)}, depreciation is ${cr(d)} and net indirect taxes are ${cr(t)}. Find Net Domestic Product at factor cost.`,
        a: cr(G - d - t),
        steps: [
          [`Net Domestic Product at market price = ${G} − ${d} = ${cr(G - d)}`, 1],
          [`At factor cost = ${G - d} − net indirect taxes ${t} = ${cr(G - d - t)}`, 1],
        ],
      }
    },
    difficult(r) {
      const G = r.int(40, 99) * 100,
        d = r.int(2, 9) * 50,
        t = r.int(8, 14) * 50,
        s = r.int(1, 5) * 50,
        f = r.pick([-1, 1]) * r.int(1, 8) * 10,
        N = G - d - (t - s) + f
      return {
        q: `Find National Income (Net National Product at factor cost) from the following. Gross Domestic Product at market price ${cr(G)}, depreciation ${cr(d)}, indirect taxes ${cr(t)}, subsidies ${cr(s)}, net factor income from abroad ${f < 0 ? '−' : ''}${cr(Math.abs(f))}.`,
        a: cr(N),
        steps: [
          [`Net indirect taxes = indirect taxes − subsidies = ${t} − ${s} = ${cr(t - s)}`, 1],
          [`Net Domestic Product at factor cost = ${G} − ${d} − ${t - s} = ${cr(G - d - t + s)}`, 1],
          [`National Income = ${G - d - t + s} ${f < 0 ? '−' : '+'} ${Math.abs(f)} = ${cr(N)}`, 1],
        ],
      }
    },
    boss(r) {
      const c = r.int(20, 60) * 100,
        g = r.int(8, 20) * 100,
        i = r.int(8, 20) * 100,
        x = r.int(2, 9) * 50,
        m = r.int(2, 9) * 50 + 25,
        d = r.int(2, 6) * 50,
        t = r.int(3, 9) * 50,
        f = r.pick([-1, 1]) * r.int(1, 8) * 10,
        G = c + g + i + x - m
      return {
        q: `Find Gross Domestic Product at market price and National Income by the expenditure method. Private final consumption expenditure ${cr(c)}, government final consumption expenditure ${cr(g)}, gross domestic capital formation ${cr(i)}, exports ${cr(x)}, imports ${cr(m)}, depreciation ${cr(d)}, net indirect taxes ${cr(t)}, net factor income from abroad ${f < 0 ? '−' : ''}${cr(Math.abs(f))}.`,
        a: `Gross Domestic Product at market price ${cr(G)}, National Income ${cr(G - d - t + f)}`,
        steps: [
          [`Net exports = ${x} − ${m} = ${n(x - m)}`, 1],
          [`Gross Domestic Product at market price = ${c} + ${g} + ${i} + (${n(x - m)}) = ${cr(G)}`, 1],
          [`Net Domestic Product at market price = ${G} − ${d} = ${cr(G - d)}`, 1],
          [`At factor cost = ${G - d} − ${t} = ${cr(G - d - t)}`, 1],
          [`National Income = ${G - d - t} ${f < 0 ? '−' : '+'} ${Math.abs(f)} = ${cr(G - d - t + f)}`, 1],
        ],
      }
    },
  },
)

const rs = (x) => `₹${n(x)}`
export const ratios = define(
  { id: 'accounting-ratios', version: 1, title: 'Accounting ratios', chapters: ['12-055.accounting-ratios'] },
  {
    easy(r) {
      const L = r.int(4, 20) * 10000,
        k = r.pick([1.2, 1.5, 1.8, 2, 2.2, 2.5, 3]),
        u = (x) => `${n(x)} : 1`
      return {
        q: `Current assets are ${rs(L * k)} and current liabilities are ${rs(L)}. Find the current ratio.`,
        a: u(k),
        wrong: near(k, [k - 1, k + 1, k * 2], u),
        steps: [[`Current ratio = current assets ÷ current liabilities = ${n(L * k)} ÷ ${L} = ${n(k)} : 1.`, 1]],
      }
    },
    moderate(r) {
      const L = r.int(4, 20) * 10000,
        k = r.pick([0.8, 1, 1.2, 1.25, 1.5]),
        inv = r.int(4, 15) * 5000,
        pre = r.int(1, 5) * 1000,
        A = L * k + inv + pre
      return {
        q: `Current assets are ${rs(A)}, which include inventory of ${rs(inv)} and prepaid expenses of ${rs(pre)}. Current liabilities are ${rs(L)}. Find the quick ratio.`,
        a: `${n(k)} : 1`,
        steps: [
          [`Quick assets = ${n(A)} − ${inv} − ${pre} = ${rs(L * k)}`, 1],
          [`Quick ratio = ${n(L * k)} ÷ ${L} = ${n(k)} : 1`, 1],
        ],
      }
    },
    difficult(r) {
      const avg = r.int(4, 12) * 10000,
        gap = r.int(1, 3) * 5000,
        t = r.int(3, 8),
        cost = avg * t,
        [pc, up] = r.pick([
          [20, 1.25],
          [50, 2],
          [60, 2.5],
        ]),
        S = cost * up
      return {
        q: `Revenue from operations is ${rs(S)} and the gross profit is ${pc}% of it. The opening inventory is ${rs(avg - gap)} and the closing inventory is ${rs(avg + gap)}. Find the inventory turnover ratio.`,
        a: `${t} times`,
        steps: [
          [`Cost of revenue from operations = ${n(S)} − ${pc}% of ${n(S)} = ${rs(cost)}`, 1],
          [`Average inventory = (${n(avg - gap)} + ${n(avg + gap)}) ÷ 2 = ${rs(avg)}`, 1],
          [`Inventory turnover ratio = ${n(cost)} ÷ ${n(avg)} = ${t} times`, 1],
        ],
      }
    },
    boss(r) {
      const cap = r.int(4, 12) * 50000,
        res = r.int(1, 6) * 25000,
        debt = r.int(2, 10) * 50000,
        cl = r.int(1, 6) * 25000,
        E = cap + res,
        T = E + debt + cl,
        f = (x) => x.toFixed(2)
      return {
        q: `From the following, find the debt to equity ratio, the total assets to debt ratio and the proprietary ratio, each to two decimal places. Share capital ${rs(cap)}, reserves and surplus ${rs(res)}, long-term borrowings ${rs(debt)}, current liabilities ${rs(cl)}. The company has no other liabilities.`,
        a: `Debt to equity ${f(debt / E)} : 1, total assets to debt ${f(T / debt)} : 1, proprietary ratio ${f(E / T)} : 1`,
        steps: [
          [`Shareholders’ funds = ${cap} + ${res} = ${rs(E)}`, 1],
          [`Total assets = total of equity and liabilities = ${E} + ${debt} + ${cl} = ${rs(T)}`, 1],
          [`Debt to equity = ${debt} ÷ ${E} = ${f(debt / E)} : 1`, 1],
          [`Total assets to debt = ${T} ÷ ${debt} = ${f(T / debt)} : 1`, 1],
          [`Proprietary ratio = ${E} ÷ ${T} = ${f(E / T)} : 1`, 1],
        ],
      }
    },
  },
)

export const depreciation = define(
  {
    id: 'depreciation',
    version: 1,
    title: 'Depreciation',
    chapters: ['11-055.depreciation-provisions-and-reserves'],
  },
  {
    easy(r) {
      const y = r.pick([4, 5, 8, 10]),
        d = r.int(4, 30) * 1000,
        s = r.int(1, 9) * 1000,
        c = d * y + s
      return {
        q: `A machine costs ${rs(c)}. Its scrap value after ${y} years will be ${rs(s)}. Find the yearly depreciation by the straight line method.`,
        a: rs(d),
        wrong: near(d, [c / y, (c + s) / y, d + s], rs),
        steps: [[`Depreciation = (cost − scrap value) ÷ life = (${c} − ${s}) ÷ ${y} = ${rs(d)}.`, 1]],
      }
    },
    moderate(r) {
      const c = r.int(5, 40) * 10000,
        i = r.int(1, 8) * 1000,
        p = r.pick([5, 10, 15, 20]),
        y = r.int(2, 4),
        T = c + i,
        d = (T * p) / 100
      return {
        q: `A machine is bought for ${rs(c)} and ${rs(i)} is spent on installing it. Depreciation is ${p}% a year by the straight line method. Find its book value after ${y} years.`,
        a: rs(T - d * y),
        steps: [
          [`Cost = ${c} + ${i} = ${rs(T)}, so yearly depreciation = ${p}% of ${T} = ${rs(d)}`, 1],
          [`Book value = ${T} − ${y} × ${n(d)} = ${rs(T - d * y)}`, 1],
        ],
      }
    },
    difficult(r) {
      const c = r.int(5, 40) * 10000,
        p = r.pick([10, 20]),
        a = c * (1 - p / 100),
        b = a * (1 - p / 100),
        d = b * (1 - p / 100)
      return {
        q: `A machine is bought for ${rs(c)}. Depreciation is ${p}% a year by the written down value method. Find its book value after 3 years.`,
        a: rs(d),
        steps: [
          [`After year 1: ${c} − ${n(c - a)} = ${rs(a)}`, 1],
          [`After year 2: ${n(a)} − ${n(a - b)} = ${rs(b)}`, 1],
          [`After year 3: ${n(b)} − ${n(b - d)} = ${rs(d)}`, 1],
        ],
      }
    },
    boss(r) {
      const c = r.int(5, 40) * 10000,
        p = r.pick([10, 20]),
        a = c * (1 - p / 100),
        b = a * (1 - p / 100),
        d = b * (1 - p / 100),
        gain = r.pick([-1, 1]) * r.int(1, 12) * 500,
        S = d + gain
      return {
        q: `A machine bought on 1 April for ${rs(c)} is depreciated at ${p}% a year by the written down value method. The books are closed on 31 March. After exactly 3 years it is sold for ${rs(S)}. Find the book value on the date of sale, and the profit or loss on the sale.`,
        a: `Book value ${rs(d)}, ${gain > 0 ? 'profit' : 'loss'} ${rs(Math.abs(gain))}`,
        steps: [
          [`Depreciation for year 1 = ${rs(c - a)}, book value ${rs(a)}`, 1],
          [`Depreciation for year 2 = ${rs(a - b)}, book value ${rs(b)}`, 1],
          [`Depreciation for year 3 = ${rs(b - d)}, book value ${rs(d)}`, 1],
          [`Compare the selling price ${rs(S)} with the book value ${rs(d)}`, 1],
          [`${gain > 0 ? 'Profit' : 'Loss'} = ${rs(Math.abs(gain))}`, 1],
        ],
      }
    },
  },
)
