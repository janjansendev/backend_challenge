import {
  WALLET_ERROR_CODES,
  WALLET_STORAGE_KEY,
} from './constants';
import { detectNetworkSwitch } from './networkDetection';
import { detectAccountSwitch } from './accountDetection';
import {
  WalletError,
  clearManualDisconnectFlag,
  clearPersistedWalletState,
  getEthereumProvider,
  getMetaMaskProvider,
  getProvidersForListening,
  isManuallyDisconnected,
  isMetaMaskInstalled,
  loadPersistedWalletState,
  mapProviderError,
  markWalletManuallyDisconnected,
  normalizeWalletAddress,
  parseChainId,
  persistWalletState,
  validateWalletAddress,
} from './walletUtils';

export async function fetchChainId(ethereum) {
  const chainId = await ethereum.request({ method: 'eth_chainId' });
  return parseChainId(chainId);
}

export async function fetchAccounts(ethereum, requestAccess = false) {
  const method = requestAccess ? 'eth_requestAccounts' : 'eth_accounts';
  const accounts = await ethereum.request({ method });

  if (!Array.isArray(accounts) || accounts.length === 0) {
    return [];
  }

  const address = accounts[0];

  if (!validateWalletAddress(address)) {
    throw new WalletError(WALLET_ERROR_CODES.INVALID_ADDRESS);
  }

  return [normalizeWalletAddress(address)];
}

export async function revokeWalletPermissions(ethereum) {
  if (!ethereum?.request) {
    return;
  }

  try {
    await ethereum.request({
      method: 'wallet_revokePermissions',
      params: [{ eth_accounts: {} }],
    });
  } catch {
    // MetaMask may not support this or permissions may already be revoked.
  }
}

export async function connectWallet(options = {}) {
  const {
    ethereum = getEthereumProvider(),
    storageKey = WALLET_STORAGE_KEY,
  } = options;

  if (!ethereum?.request) {
    throw new WalletError(WALLET_ERROR_CODES.NOT_INSTALLED);
  }

  try {
    clearManualDisconnectFlag();

    const accounts = await fetchAccounts(ethereum, true);

    if (accounts.length === 0) {
      throw new WalletError(WALLET_ERROR_CODES.NO_ACCOUNTS);
    }

    const chainId = await fetchChainId(ethereum);
    const state = { address: accounts[0], chainId };

    persistWalletState(storageKey, state);

    return state;
  } catch (error) {
    throw mapProviderError(error);
  }
}

export async function restoreWalletConnection(options = {}) {
  const {
    ethereum = getEthereumProvider(),
    storageKey = WALLET_STORAGE_KEY,
  } = options;

  if (!ethereum?.request) {
    clearPersistedWalletState(storageKey);
    return null;
  }

  if (isManuallyDisconnected()) {
    return null;
  }

  try {
    const accounts = await fetchAccounts(ethereum, false);

    if (accounts.length === 0) {
      clearPersistedWalletState(storageKey);
      return null;
    }

    const chainId = await fetchChainId(ethereum);
    const state = { address: accounts[0], chainId };

    persistWalletState(storageKey, state);

    return state;
  } catch {
    if (isManuallyDisconnected()) {
      return null;
    }

    return loadPersistedWalletState(storageKey);
  }
}

export async function disconnectWallet(storageKey = WALLET_STORAGE_KEY) {
  markWalletManuallyDisconnected();
  clearPersistedWalletState(storageKey);

  const provider = getMetaMaskProvider() ?? getEthereumProvider();
  await revokeWalletPermissions(provider);
}

export async function syncWalletStateFromProvider(
  ethereum,
  storageKey = WALLET_STORAGE_KEY
) {
  if (!ethereum?.request) {
    return { disconnected: true, state: null };
  }

  if (isManuallyDisconnected()) {
    return { disconnected: true, state: null };
  }

  try {
    const accounts = await fetchAccounts(ethereum, false);

    if (accounts.length === 0) {
      clearPersistedWalletState(storageKey);
      return { disconnected: true, state: null };
    }

    const chainId = await fetchChainId(ethereum);
    const state = { address: accounts[0], chainId };

    persistWalletState(storageKey, state);

    return { disconnected: false, state };
  } catch {
    return { disconnected: true, state: null };
  }
}

export async function handleAccountsChanged(
  accounts,
  storageKey = WALLET_STORAGE_KEY,
  ethereum = null,
  previousState = null
) {
  if (isManuallyDisconnected()) {
    return { disconnected: true, state: null, accountSwitch: detectAccountSwitch(null, null) };
  }

  if (!Array.isArray(accounts) || accounts.length === 0) {
    clearPersistedWalletState(storageKey);
    return { disconnected: true, state: null, accountSwitch: detectAccountSwitch(null, null) };
  }

  const address = accounts[0];

  if (!validateWalletAddress(address)) {
    clearPersistedWalletState(storageKey);
    return {
      disconnected: true,
      state: null,
      error: new WalletError(WALLET_ERROR_CODES.INVALID_ADDRESS),
      accountSwitch: detectAccountSwitch(null, null),
    };
  }

  const normalized = normalizeWalletAddress(address);
  const accountSwitch = detectAccountSwitch(previousState?.address ?? null, normalized);
  let chainId = null;

  if (ethereum?.request) {
    try {
      chainId = await fetchChainId(ethereum);
    } catch {
      chainId = loadPersistedWalletState(storageKey)?.chainId ?? null;
    }
  } else {
    chainId = loadPersistedWalletState(storageKey)?.chainId ?? null;
  }

  const state = { address: normalized, chainId };

  persistWalletState(storageKey, state);

  return { disconnected: false, state, accountSwitch };
}

export async function processAccountChangeEvent(
  accounts,
  currentState,
  storageKey = WALLET_STORAGE_KEY,
  ethereum = getEthereumProvider()
) {
  return handleAccountsChanged(accounts, storageKey, ethereum, currentState);
}

export async function handleChainChanged(
  chainId,
  currentState,
  storageKey = WALLET_STORAGE_KEY,
  ethereum = null
) {
  let parsedChainId = parseChainId(chainId);

  if (parsedChainId == null && ethereum?.request) {
    try {
      parsedChainId = await fetchChainId(ethereum);
    } catch {
      parsedChainId = null;
    }
  }

  const previousChainId = currentState?.chainId ?? null;
  const networkSwitch = detectNetworkSwitch(previousChainId, parsedChainId);

  if (!currentState?.address || isManuallyDisconnected()) {
    return {
      state: null,
      chainId: parsedChainId,
      networkSwitch,
    };
  }

  const state = {
    address: currentState.address,
    chainId: parsedChainId,
  };

  persistWalletState(storageKey, state);

  return { state, chainId: parsedChainId, networkSwitch };
}

export async function processNetworkSwitchEvent(
  chainIdFromEvent,
  currentState,
  storageKey = WALLET_STORAGE_KEY,
  ethereum = getEthereumProvider()
) {
  return handleChainChanged(chainIdFromEvent, currentState, storageKey, ethereum);
}

function subscribeProviderEvent(provider, event, handler) {
  if (typeof provider.on === 'function') {
    provider.on(event, handler);
    return;
  }

  if (typeof provider.addListener === 'function') {
    provider.addListener(event, handler);
  }
}

function unsubscribeProviderEvent(provider, event, handler) {
  if (typeof provider.removeListener === 'function') {
    provider.removeListener(event, handler);
    return;
  }

  if (typeof provider.removeEventListener === 'function') {
    provider.removeEventListener(event, handler);
  }
}

export function attachWalletListeners(ethereumOrProviders, handlers) {
  const providers = Array.isArray(ethereumOrProviders)
    ? ethereumOrProviders
    : [ethereumOrProviders].filter(Boolean);

  if (providers.length === 0) {
    return () => {};
  }

  const onAccountsChanged = (accounts) => {
    handlers.onAccountsChanged?.(accounts);
  };

  const onChainChanged = (chainId) => {
    handlers.onChainChanged?.(chainId);
  };

  providers.forEach((provider) => {
    subscribeProviderEvent(provider, 'accountsChanged', onAccountsChanged);
    subscribeProviderEvent(provider, 'chainChanged', onChainChanged);
  });

  return () => {
    providers.forEach((provider) => {
      unsubscribeProviderEvent(provider, 'accountsChanged', onAccountsChanged);
      unsubscribeProviderEvent(provider, 'chainChanged', onChainChanged);
    });
  };
}

export {
  isMetaMaskInstalled,
  getEthereumProvider,
  getMetaMaskProvider,
  getProvidersForListening,
  validateWalletAddress,
  isManuallyDisconnected,
  clearManualDisconnectFlag,
};

export { detectNetworkSwitch, isNetworkSwitch, formatNetworkSwitchMessage } from './networkDetection';
export { detectAccountSwitch, isAccountSwitch, formatAccountSwitchMessage } from './accountDetection';
