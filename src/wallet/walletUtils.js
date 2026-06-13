import { getAddress, isAddress } from 'ethers/lib/utils';

import {
  WALLET_ERROR_CODES,
  WALLET_ERROR_MESSAGES,
  WALLET_DISCONNECTED_KEY,
  EIP1193_USER_REJECTED,
} from './constants';

export class WalletError extends Error {
  constructor(code, message) {
    super(message || WALLET_ERROR_MESSAGES[code] || WALLET_ERROR_MESSAGES.UNKNOWN);
    this.name = 'WalletError';
    this.code = code;
  }
}

export function getMetaMaskProvider() {
  if (typeof window === 'undefined') {
    return null;
  }

  const { ethereum } = window;

  if (!ethereum) {
    return null;
  }

  if (ethereum.isMetaMask) {
    return ethereum;
  }

  if (Array.isArray(ethereum.providers)) {
    const metaMaskProvider = ethereum.providers.find((provider) => provider.isMetaMask);
    if (metaMaskProvider) {
      return metaMaskProvider;
    }
  }

  return null;
}

export function getProvidersForListening() {
  if (typeof window === 'undefined') {
    return [];
  }

  const providers = [];
  const seen = new Set();

  const addProvider = (provider) => {
    if (provider && typeof provider.request === 'function' && !seen.has(provider)) {
      seen.add(provider);
      providers.push(provider);
    }
  };

  const metaMask = getMetaMaskProvider();
  addProvider(metaMask);
  addProvider(window.ethereum);

  if (Array.isArray(window.ethereum?.providers)) {
    window.ethereum.providers.forEach(addProvider);
  }

  return providers;
}

export function getEthereumProvider() {
  return getMetaMaskProvider() ?? (typeof window !== 'undefined' ? window.ethereum : null) ?? null;
}

export function isMetaMaskInstalled() {
  return Boolean(getMetaMaskProvider() ?? getEthereumProvider()?.request);
}

export function markWalletManuallyDisconnected() {
  window.sessionStorage.setItem(WALLET_DISCONNECTED_KEY, 'true');
}

export function clearManualDisconnectFlag() {
  window.sessionStorage.removeItem(WALLET_DISCONNECTED_KEY);
}

export function isManuallyDisconnected() {
  return window.sessionStorage.getItem(WALLET_DISCONNECTED_KEY) === 'true';
}

export function validateWalletAddress(address) {
  return isAddress(address);
}

export function normalizeWalletAddress(address) {
  if (!validateWalletAddress(address)) {
    throw new WalletError(WALLET_ERROR_CODES.INVALID_ADDRESS);
  }
  return getAddress(address);
}

export function formatWalletAddress(address, short = true) {
  if (!address) {
    return '';
  }

  const normalized = normalizeWalletAddress(address);

  if (!short) {
    return normalized;
  }

  return `${normalized.slice(0, 6)}...${normalized.slice(-4)}`;
}

export function parseChainId(chainId) {
  if (typeof chainId === 'number') {
    return Number.isNaN(chainId) ? null : chainId;
  }

  if (typeof chainId === 'string') {
    const parsed = parseInt(chainId, chainId.startsWith('0x') ? 16 : 10);
    return Number.isNaN(parsed) ? null : parsed;
  }

  return null;
}

export function mapProviderError(error) {
  if (error instanceof WalletError) {
    return error;
  }

  const code = error?.code ?? error?.data?.originalError?.code;

  if (code === EIP1193_USER_REJECTED || code === 'ACTION_REJECTED') {
    return new WalletError(WALLET_ERROR_CODES.USER_REJECTED);
  }

  return new WalletError(
    WALLET_ERROR_CODES.UNKNOWN,
    error?.message || WALLET_ERROR_MESSAGES[WALLET_ERROR_CODES.UNKNOWN]
  );
}

export function loadPersistedWalletState(storageKey) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);

    if (!parsed?.address || !validateWalletAddress(parsed.address)) {
      return null;
    }

    return {
      address: getAddress(parsed.address),
      chainId: parsed.chainId ?? null,
    };
  } catch {
    return null;
  }
}

export function persistWalletState(storageKey, state) {
  if (!state?.address) {
    window.localStorage.removeItem(storageKey);
    return;
  }

  window.localStorage.setItem(
    storageKey,
    JSON.stringify({
      address: state.address,
      chainId: state.chainId ?? null,
    })
  );
}

export function clearPersistedWalletState(storageKey) {
  window.localStorage.removeItem(storageKey);
}
