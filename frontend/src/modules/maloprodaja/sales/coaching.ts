import type { SalesPeer, SalesWorker } from '../../../services/retailSalesResultsService';

export type TipTone = 'gap' | 'next' | 'good';

export interface SalesTip {
  tone: TipTone;
  title: string;
  body: string;
}

const km = (v: number) =>
  Number(v || 0).toLocaleString('bs-BA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const n0 = (v: number) => Number(v || 0).toLocaleString('bs-BA', { maximumFractionDigits: 0 });
const n2 = (v: number) =>
  Number(v || 0).toLocaleString('bs-BA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (ratio: number) =>
  `${(ratio * 100).toLocaleString('bs-BA', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

export function averagePeers(rows: SalesWorker[]): SalesPeer | null {
  if (rows.length === 0) return null;
  const n = rows.length;
  const sum = (pick: (r: SalesWorker) => number) => rows.reduce((a, r) => a + pick(r), 0);
  const rated = rows.filter((r) => r.achievement != null);
  return {
    count: n,
    achievement: rated.length ? rated.reduce((a, r) => a + (r.achievement ?? 0), 0) / rated.length : 0,
    par_kom: sum((r) => r.par_kom) / n,
    upt: sum((r) => r.upt) / n,
    avg_receipt: sum((r) => r.avg_receipt) / n,
    receipts: sum((r) => r.receipts) / n,
    turnover_net: sum((r) => r.turnover_net) / n,
  };
}

export function comparisonFor(row: SalesWorker, workers: SalesWorker[]) {
  if (row.comparison) return row.comparison;
  const position = workers.filter((w) => w.position_group === row.position_group && w.id !== row.id);
  const store = workers.filter((w) => w.store_name === row.store_name && w.id !== row.id);
  return {
    position: averagePeers(position),
    store: store.length > 0 ? averagePeers(store) : null,
  };
}

export function buildTips(row: SalesWorker, workers: SalesWorker[] = []): SalesTip[] {
  const tips: SalesTip[] = [];
  const role = row.position_label.toLocaleLowerCase('bs-BA');
  const { position, store } = comparisonFor(row, workers);

  const ratio = row.achievement ?? 0;
  if (row.plan_net <= 0 || row.achievement == null) {
    tips.push({
      tone: 'next',
      title: 'Plan nije unesen',
      body: 'Za ovog radnika nema individualnog neto plana, pa se ostvarenje ne može ocijeniti. Ostale kategorije i dalje pokazuju kvalitet prodaje.',
    });
  } else if (ratio >= 1) {
    const over = row.turnover_net - row.plan_net;
    tips.push({
      tone: 'good',
      title: 'Plan je ispunjen',
      body: `Ostvarenje je ${pct(ratio)}. Neto promet ${km(row.turnover_net)} KM je ${km(over)} KM iznad plana od ${km(row.plan_net)} KM.`,
    });
  } else if (ratio >= 0.9) {
    const gap = row.plan_net - row.turnover_net;
    tips.push({
      tone: 'next',
      title: 'Plan je blizu',
      body: `Ostvarenje je ${pct(ratio)}. Do individualnog plana nedostaje ${km(gap)} KM neto prometa.`,
    });
  } else {
    const gap = row.plan_net - row.turnover_net;
    tips.push({
      tone: 'gap',
      title: 'Plan nije ispunjen',
      body: `Ostvarenje je ${pct(ratio)}. Nedostaje ${km(gap)} KM neto prometa. To je glavni prostor za napredak u ovom mjesecu.`,
    });
  }

  const opportunities: { weight: number; tip: SalesTip }[] = [];
  const planMissed = row.plan_net > 0 && row.achievement != null && row.achievement < 1;

  if (position && position.count >= 5) {
    if (row.upt > 0 && row.upt < position.upt * 0.98 && row.receipts > 0) {
      const extraUnits = (position.upt - row.upt) * row.receipts;
      const units = row.pairs + row.pieces;
      const extraKm = units > 0 ? extraUnits * (row.turnover_net / units) : 0;
      opportunities.push({
        weight: (position.upt - row.upt) / position.upt,
        tip: {
          tone: planMissed ? 'gap' : 'next',
          title: 'Više artikala po računu',
          body: `UPT je ${n2(row.upt)}, a prosjek za ${role} je ${n2(position.upt)}. Na svakom računu ponudite još jedan artikal (sredstvo za njegu, čarape ili drugi komad). Uz isti broj računa to je oko ${n0(extraUnits)} artikala${extraKm > 20 ? `, približno ${km(extraKm)} KM neto` : ''}.`,
        },
      });
    }

    if (row.par_kom > 0 && row.par_kom < position.par_kom * 0.98) {
      opportunities.push({
        weight: (position.par_kom - row.par_kom) / position.par_kom,
        tip: {
          tone: planMissed ? 'gap' : 'next',
          title: 'Više pari u odnosu na komade',
          body: `PAR/KOM je ${n2(row.par_kom)} (${n0(row.pairs)} pari i ${n0(row.pieces)} komada), a prosjek za ${role} je ${n2(position.par_kom)}. Kupcu koji uzme jedan komad ponudite i par — viši odnos pari i komada diže vrijednost prodaje.`,
        },
      });
    }

    if (row.avg_receipt > 0 && row.avg_receipt < position.avg_receipt * 0.97 && row.receipts > 0) {
      const extra = (position.avg_receipt - row.avg_receipt) * row.receipts;
      opportunities.push({
        weight: (position.avg_receipt - row.avg_receipt) / position.avg_receipt,
        tip: {
          tone: planMissed ? 'gap' : 'next',
          title: 'Veći prosječan račun',
          body: `Prosječan račun je ${km(row.avg_receipt)} KM, a prosjek za ${role} je ${km(position.avg_receipt)} KM. Skuplji par i dodatak na postojećem broju kupaca donose oko ${km(extra)} KM neto.`,
        },
      });
    }
  }

  if (planMissed && store && store.count >= 2 && row.receipts < store.receipts * 0.85) {
    opportunities.push({
      weight: (store.receipts - row.receipts) / store.receipts,
      tip: {
        tone: 'next',
        title: 'Više razgovora u radnji',
        body: `U prodavnici ${row.store_name} kolege imaju prosječno ${n0(store.receipts)} računa, a ovdje je ${n0(row.receipts)}. Više otvorenih razgovora i pristupa kupcima diže broj računa bez čekanja većeg prometa po komadu.`,
      },
    });
  }

  opportunities
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3)
    .forEach((o) => tips.push(o.tip));

  if (tips.length === 1 && tips[0].tone === 'good') {
    tips.push({
      tone: 'good',
      title: 'Kvalitet prodaje prati plan',
      body: `UPT, PAR/KOM i prosječan račun su na nivou ili iznad prosjeka za ${role}. Sljedeći korak je zadržati ritam i dodatnu prodaju na svakom računu.`,
    });
  }

  return tips;
}
