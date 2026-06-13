const DEFAULT_CURRENCIES = ['btc', 'usd', 'eur', 'aud', 'chf', 'cad', 'gbp'];
const COINGECKO_MATIC_ID = 'polygon-ecosystem-token';

const normalizeSymbols = (toSymbol) => {
  if (typeof toSymbol === 'string') {
    return toSymbol
      .split(',')
      .map((symbol) => symbol.trim().toLowerCase())
      .filter(Boolean);
  }

  return DEFAULT_CURRENCIES;
};

const mapCoinGeckoResponse = (payload, symbols) => {
  const prices = payload?.[COINGECKO_MATIC_ID] || {};

  return symbols.reduce((result, symbol) => {
    const value = prices[symbol];

    if (typeof value === 'number' && Number.isFinite(value)) {
      result[symbol.toUpperCase()] = value;
    }

    return result;
  }, {});
};

export async function getEthPriceNow(toSymbol) {
  const symbols = normalizeSymbols(toSymbol);
  const vsCurrencies = symbols.join(',');

  try {
    const response = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${COINGECKO_MATIC_ID}&vs_currencies=${vsCurrencies}`
    );

    if (!response.ok) {
      throw new Error(`Price request failed with status ${response.status}`);
    }

    const payload = await response.json();
    const MATIC = mapCoinGeckoResponse(payload, symbols);

    if (!Object.keys(MATIC).length) {
      throw new Error('No MATIC price data returned');
    }

    return { MATIC };
  } catch (error) {
    console.warn('getEthPriceNow failed:', error.message);
    return { MATIC: {} };
  }
}
