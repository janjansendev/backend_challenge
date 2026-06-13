import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { NETWORK, NETWORKS } from '../constants';
import {
  WALLET_ERROR_CODES,
  WALLET_STATUS,
  WALLET_STORAGE_KEY,
} from '../wallet/constants';
import { formatAccountSwitchMessage } from '../wallet/accountDetection';
import { formatNetworkSwitchMessage } from '../wallet/networkDetection';
import { useWalletBalance } from '../wallet/useWalletBalance';
import {
  attachWalletListeners,
  connectWallet,
  disconnectWallet,
  getEthereumProvider,
  getProvidersForListening,
  isMetaMaskInstalled,
  isManuallyDisconnected,
  processAccountChangeEvent,
  processNetworkSwitchEvent,
  restoreWalletConnection,
  syncWalletStateFromProvider,
} from '../wallet/walletService';
import { formatWalletAddress, mapProviderError, parseChainId } from '../wallet/walletUtils';

const SYNC_POLL_INTERVAL_MS = 1000;

const WalletContext = createContext(null);

const resolveNetworkName = (chainId) => {
  if (chainId == null) {
    return 'Unknown';
  }

  return NETWORK(chainId)?.name || `Chain ${chainId}`;
};

export const useWallet = () => {
  const context = useContext(WalletContext);

  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }

  return context;
};

export const WalletProvider = ({ children }) => {
  const [status, setStatus] = useState(WALLET_STATUS.DISCONNECTED);
  const [address, setAddress] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [error, setError] = useState(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [networkSwitch, setNetworkSwitch] = useState(null);
  const [accountSwitch, setAccountSwitch] = useState(null);

  const walletStateRef = useRef({ address: null, chainId: null });
  const onNetworkSwitchRef = useRef(null);
  const onAccountSwitchRef = useRef(null);

  useEffect(() => {
    walletStateRef.current = { address, chainId };
  }, [address, chainId]);

  const network = useMemo(() => {
    if (chainId == null) {
      return null;
    }

    return NETWORK(chainId) || { name: `Chain ${chainId}`, chainId };
  }, [chainId]);

  const {
    balanceWei,
    formattedBalance,
    nativeSymbol,
    isLoadingBalance,
    refreshBalance,
  } = useWalletBalance({
    address,
    chainId,
    network,
    status,
  });

  const refreshBalanceRef = useRef(refreshBalance);

  useEffect(() => {
    refreshBalanceRef.current = refreshBalance;
  }, [refreshBalance]);

  const clearError = useCallback(() => setError(null), []);

  const clearNetworkSwitch = useCallback(() => setNetworkSwitch(null), []);

  const clearAccountSwitch = useCallback(() => setAccountSwitch(null), []);

  const notifyNetworkSwitch = useCallback((previousChainId, nextChainId) => {
    const previous = parseChainId(previousChainId);
    const next = parseChainId(nextChainId);

    if (previous == null || next == null || previous === next) {
      return;
    }

    if (!walletStateRef.current.address) {
      return;
    }

    const payload = {
      previousChainId: previous,
      nextChainId: next,
      previousNetwork: resolveNetworkName(previous),
      nextNetwork: resolveNetworkName(next),
      message: formatNetworkSwitchMessage(previous, next, resolveNetworkName),
      detectedAt: Date.now(),
    };

    setNetworkSwitch(payload);
    onNetworkSwitchRef.current?.(payload);
  }, []);

  const notifyAccountSwitch = useCallback((previousAddress, nextAddress) => {
    if (!previousAddress || !nextAddress || previousAddress === nextAddress) {
      return;
    }

    if (!walletStateRef.current.address) {
      return;
    }

    const payload = {
      previousAddress,
      nextAddress,
      message: formatAccountSwitchMessage(previousAddress, nextAddress, formatWalletAddress),
      detectedAt: Date.now(),
    };

    setAccountSwitch(payload);
    onAccountSwitchRef.current?.(payload);
  }, []);

  const applyDisconnectedState = useCallback(() => {
    setAddress(null);
    setChainId(null);
    setStatus(WALLET_STATUS.DISCONNECTED);
    setNetworkSwitch(null);
    setAccountSwitch(null);
  }, []);

  const applyConnectedState = useCallback((state) => {
    setAddress(state.address);
    setChainId(state.chainId);
    setStatus(WALLET_STATUS.CONNECTED);
    setError(null);
  }, []);

  const applyWalletSyncResult = useCallback(
    (result) => {
      if (result.disconnected) {
        applyDisconnectedState();

        if (result.error) {
          setError(result.error);
          setStatus(WALLET_STATUS.ERROR);
        }

        return;
      }

      const next = result.state;
      const prev = walletStateRef.current;
      const prevChain = parseChainId(prev.chainId);
      const nextChain = parseChainId(next.chainId);

      if (
        prev.address &&
        prevChain != null &&
        nextChain != null &&
        prevChain !== nextChain
      ) {
        notifyNetworkSwitch(prevChain, nextChain);
      }

      if (prev.address && next.address && prev.address !== next.address) {
        notifyAccountSwitch(prev.address, next.address);
      }

      if (
        (prev.address ?? null) !== (next.address ?? null) ||
        (prevChain ?? null) !== (nextChain ?? null)
      ) {
        applyConnectedState(next);
      }
    },
    [applyConnectedState, applyDisconnectedState, notifyAccountSwitch, notifyNetworkSwitch]
  );

  const syncFromProvider = useCallback(async () => {
    if (isManuallyDisconnected()) {
      applyDisconnectedState();
      return;
    }

    const provider = getEthereumProvider();

    if (!provider) {
      return;
    }

    const result = await syncWalletStateFromProvider(provider, WALLET_STORAGE_KEY);
    applyWalletSyncResult(result);
  }, [applyDisconnectedState, applyWalletSyncResult]);

  const syncFromProviderRef = useRef(syncFromProvider);
  const applyDisconnectedStateRef = useRef(applyDisconnectedState);
  const applyConnectedStateRef = useRef(applyConnectedState);
  const notifyNetworkSwitchRef = useRef(notifyNetworkSwitch);
  const notifyAccountSwitchRef = useRef(notifyAccountSwitch);

  useEffect(() => {
    syncFromProviderRef.current = syncFromProvider;
    applyDisconnectedStateRef.current = applyDisconnectedState;
    applyConnectedStateRef.current = applyConnectedState;
    notifyNetworkSwitchRef.current = notifyNetworkSwitch;
    notifyAccountSwitchRef.current = notifyAccountSwitch;
  }, [syncFromProvider, applyDisconnectedState, applyConnectedState, notifyNetworkSwitch, notifyAccountSwitch]);

  const handleAccountsChangedEvent = useCallback(async (accounts) => {
    if (isManuallyDisconnected()) {
      applyDisconnectedStateRef.current();
      return;
    }

    const prevAddress = walletStateRef.current.address;
    const prevChainId = walletStateRef.current.chainId;

    const result = await processAccountChangeEvent(
      accounts,
      prevAddress ? { address: prevAddress, chainId: prevChainId } : null,
      WALLET_STORAGE_KEY
    );

    if (result.disconnected) {
      applyDisconnectedStateRef.current();

      if (result.error) {
        setError(result.error);
        setStatus(WALLET_STATUS.ERROR);
      }

      return;
    }

    const nextAddress = result.state?.address;

    if (prevAddress && nextAddress && prevAddress !== nextAddress) {
      notifyAccountSwitchRef.current(prevAddress, nextAddress);
    }

    if (result.state) {
      applyConnectedStateRef.current(result.state);
      refreshBalanceRef.current({
        showLoading: true,
        targetAddress: result.state.address,
      });
    }
  }, []);

  const handleChainChangedEvent = useCallback(async (chainIdFromEvent) => {
    if (isManuallyDisconnected()) {
      applyDisconnectedStateRef.current();
      return;
    }

    const prevChainId = parseChainId(walletStateRef.current.chainId);
    const currentAddress = walletStateRef.current.address;

    const result = await processNetworkSwitchEvent(
      chainIdFromEvent,
      currentAddress ? { address: currentAddress, chainId: prevChainId } : null,
      WALLET_STORAGE_KEY
    );

    const nextChainId =
      parseChainId(result.state?.chainId) ?? parseChainId(result.chainId);

    if (
      currentAddress &&
      prevChainId != null &&
      nextChainId != null &&
      prevChainId !== nextChainId
    ) {
      notifyNetworkSwitchRef.current(prevChainId, nextChainId);
    }

    if (result.state) {
      applyConnectedStateRef.current(result.state);
      refreshBalanceRef.current({
        showLoading: true,
        targetAddress: result.state.address,
      });
    } else if (nextChainId != null && currentAddress) {
      setChainId(nextChainId);
      refreshBalanceRef.current({
        showLoading: true,
        targetAddress: currentAddress,
      });
    }
  }, []);

  const refreshBalanceAfterConnect = useCallback((nextAddress) => {
    if (!nextAddress) {
      return;
    }

    // Defer until React commits connected state and MetaMask finishes the connect flow.
    window.setTimeout(() => {
      refreshBalanceRef.current({
        showLoading: true,
        targetAddress: nextAddress,
      });
    }, 100);

    [500, 1500, 3000, 6000].forEach((delayMs) => {
      window.setTimeout(() => {
        refreshBalanceRef.current({
          showLoading: false,
          targetAddress: nextAddress,
        });
      }, delayMs);
    });
  }, []);

  const connect = useCallback(async () => {
    clearError();
    clearNetworkSwitch();
    clearAccountSwitch();
    setStatus(WALLET_STATUS.CONNECTING);

    try {
      const state = await connectWallet();
      applyConnectedState(state);
      refreshBalanceAfterConnect(state.address);
      return state;
    } catch (err) {
      const walletError = mapProviderError(err);
      setError(walletError);
      setStatus(WALLET_STATUS.ERROR);
      applyDisconnectedState();
      throw walletError;
    }
  }, [applyConnectedState, applyDisconnectedState, clearAccountSwitch, clearError, clearNetworkSwitch, refreshBalanceAfterConnect]);

  const disconnect = useCallback(async () => {
    await disconnectWallet(WALLET_STORAGE_KEY);
    applyDisconnectedState();
    clearError();
  }, [applyDisconnectedState, clearError]);

  useEffect(() => {
    let isMounted = true;

    const restore = async () => {
      if (!isMetaMaskInstalled()) {
        if (isMounted) {
          setIsRestoring(false);
        }
        return;
      }

      try {
        const state = await restoreWalletConnection();

        if (isMounted && state) {
          applyConnectedState(state);
          refreshBalanceAfterConnect(state.address);
        }
      } finally {
        if (isMounted) {
          setIsRestoring(false);
        }
      }
    };

    restore();

    return () => {
      isMounted = false;
    };
  }, [applyConnectedState, refreshBalanceAfterConnect]);

  useEffect(() => {
    let cleanupListeners = null;

    const bindListeners = () => {
      const providers = getProvidersForListening();

      if (providers.length === 0) {
        return null;
      }

      return attachWalletListeners(providers, {
        onAccountsChanged: (accounts) => {
          handleAccountsChangedEvent(accounts);
        },
        onChainChanged: (chainIdFromEvent) => {
          handleChainChangedEvent(chainIdFromEvent);
        },
      });
    };

    const setup = () => {
      cleanupListeners?.();
      cleanupListeners = bindListeners();
    };

    setup();

    const onEthereumInitialized = () => {
      setup();
      syncFromProviderRef.current();
    };

    window.addEventListener('ethereum#initialized', onEthereumInitialized);

    const retryTimer = window.setInterval(() => {
      if (!getProvidersForListening().length) {
        return;
      }

      if (!cleanupListeners) {
        setup();
      }
    }, 500);

    const handleVisibilitySync = () => {
      if (document.visibilityState === 'visible') {
        syncFromProviderRef.current();
      }
    };

    window.addEventListener('focus', syncFromProviderRef.current);
    document.addEventListener('visibilitychange', handleVisibilitySync);

    return () => {
      cleanupListeners?.();
      window.removeEventListener('ethereum#initialized', onEthereumInitialized);
      window.clearInterval(retryTimer);
      window.removeEventListener('focus', syncFromProviderRef.current);
      document.removeEventListener('visibilitychange', handleVisibilitySync);
    };
  }, [handleAccountsChangedEvent, handleChainChangedEvent]);

  useEffect(() => {
    if (status !== WALLET_STATUS.CONNECTED || !address || isManuallyDisconnected()) {
      return undefined;
    }

    const pollTimer = window.setInterval(() => {
      syncFromProviderRef.current();
    }, SYNC_POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(pollTimer);
    };
  }, [status, address]);

  const value = useMemo(
    () => ({
      status,
      address,
      chainId,
      network,
      networkSwitch,
      accountSwitch,
      balanceWei,
      formattedBalance,
      nativeSymbol,
      isLoadingBalance,
      error,
      isRestoring,
      isConnected: status === WALLET_STATUS.CONNECTED && Boolean(address),
      isMetaMaskAvailable: isMetaMaskInstalled(),
      formattedAddress: address ? formatWalletAddress(address) : '',
      connect,
      disconnect,
      clearError,
      clearNetworkSwitch,
      clearAccountSwitch,
      syncFromProvider,
      refreshBalance,
      onNetworkSwitch: (callback) => {
        onNetworkSwitchRef.current = callback;
      },
      onAccountSwitch: (callback) => {
        onAccountSwitchRef.current = callback;
      },
    }),
    [
      status,
      address,
      chainId,
      network,
      networkSwitch,
      accountSwitch,
      balanceWei,
      formattedBalance,
      nativeSymbol,
      isLoadingBalance,
      error,
      isRestoring,
      connect,
      disconnect,
      clearError,
      clearNetworkSwitch,
      clearAccountSwitch,
      syncFromProvider,
      refreshBalance,
    ]
  );

  return (
    <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
  );
};

export { WALLET_ERROR_CODES, WALLET_STATUS, NETWORKS };

export default WalletContext;
