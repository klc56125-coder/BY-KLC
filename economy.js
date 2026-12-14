const BASE_PRICES = {
  bugday: 45, pamuk: 80, kereste: 140, demir: 190, silikon: 420,
  un: 125, ekmek: 260, kumas: 240, gomlek: 620, mobilya: 980,
  celik: 540, elektronik: 2150, oto_parca: 1750
};

function tickGlobalMarket(currentMarket) {
  const updated = { ...currentMarket };
  for (const [id, base] of Object.entries(BASE_PRICES)) {
    const prev = updated[id]?.price || base;
    const noise = 0.96 + Math.random() * 0.08;
    const meanRev = 1 + ((base - prev) / base) * 0.12;
    const nextPrice = Math.max(Math.round(base * 0.55), Math.min(Math.round(base * 1.85), Math.round(prev * noise * meanRev)));
    updated[id] = {
      price: nextPrice,
      demand: Math.max(60, Math.min(140, Math.round(100 + (nextPrice / base - 1) * 40)))
    };
  }
  return updated;
}

module.exports = { BASE_PRICES, tickGlobalMarket };
