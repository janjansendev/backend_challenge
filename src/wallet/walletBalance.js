import { Web3Provider } from '@ethersproject/providers';
import { formatEther } from '@ethersproject/units';

import { normalizeWalletAddress } from './walletUtils';

const NATIVE_SYMBOL_BY_CHAIN_ID = {
  56: 'BNB',
  97: 'BNB',
  137: 'MATIC',
  80001: 'MATIC',
  43114: 'AVAX',
  43113: 'AVAX',
};

const sleep = (ms) => new Promise((resolve) => {
  window.setTimeout(resolve, ms);
});

export function getNativeCurrencySymbol(chainId, network = null) {
  if (network?.nativeCurrency?.symbol) {
    return network.nativeCurrency.symbol;
  }

  const parsedChainId = chainId == null ? null : Number(chainId);

  if (parsedChainId != null && NATIVE_SYMBOL_BY_CHAIN_ID[parsedChainId]) {
    return NATIVE_SYMBOL_BY_CHAIN_ID[parsedChainId];
  }

  return 'ETH';
}

export async function fetchWalletBalance(ethereum, address, maxAttempts = 5) {
  if (!ethereum?.request || !address) {
    return null;
  }

  const normalizedAddress = normalizeWalletAddress(address);
  const provider = new Web3Provider(ethereum, 'any');

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const balance = await provider.getBalance(normalizedAddress);

      if (balance != null) {
        return balance;
      }
    } catch {
      // MetaMask may reject balance reads briefly right after connect.
    }

    if (attempt < maxAttempts - 1) {
      await sleep(300 * (attempt + 1));
    }
  }

  return null;
}

export function formatNativeBalance(balanceWei, maxDecimals = 4) {
  if (balanceWei == null) {
    return null;
  }

  const ether = formatEther(balanceWei);
  const numeric = Number(ether);

  if (!Number.isFinite(numeric)) {
    return null;
  }

  if (numeric === 0) {
    return '0';
  }

  if (numeric > 0 && numeric < 10 ** -maxDecimals) {
    return `< ${(10 ** -maxDecimals).toFixed(maxDecimals)}`;
  }

  const fixed = numeric.toFixed(maxDecimals);
  const trimmed = fixed.replace(/\.?0+$/, '');

  return trimmed || '0';
}
