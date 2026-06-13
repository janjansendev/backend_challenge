import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { WALLET_STATUS } from './constants';
import {
  fetchWalletBalance,
  formatNativeBalance,
  getNativeCurrencySymbol,
} from './walletBalance';
import { getEthereumProvider } from './walletService';

const BALANCE_POLL_MS = 5000;
const BALANCE_FETCH_TIMEOUT_MS = 15000;
const CONNECT_BOOTSTRAP_DELAYS_MS = [500, 1500, 3000, 6000];

async function fetchBalanceWithTimeout(ethereum, address) {
  return Promise.race([
    fetchWalletBalance(ethereum, address),
    new Promise((_, reject) => {
      window.setTimeout(() => reject(new Error('Balance fetch timeout')), BALANCE_FETCH_TIMEOUT_MS);
    }),
  ]);
}

export function useWalletBalance({ address, chainId, network, status }) {
  const [balanceWei, setBalanceWei] = useState(null);
  const [isLoadingBalance, setIsLoadingBalance] = useState(false);
  const addressRef = useRef(address);
  const sessionRef = useRef(0);

  addressRef.current = address;

  const isConnected = status === WALLET_STATUS.CONNECTED && Boolean(address);

  const nativeSymbol = useMemo(
    () => getNativeCurrencySymbol(chainId, network),
    [chainId, network]
  );

  const formattedBalance = useMemo(
    () => (balanceWei != null ? formatNativeBalance(balanceWei) : null),
    [balanceWei]
  );

  const loadBalance = useCallback(async ({ showLoading = false, targetAddress } = {}) => {
    const session = sessionRef.current;
    const resolvedAddress = targetAddress ?? addressRef.current;

    if (!resolvedAddress) {
      return false;
    }

    if (showLoading) {
      setIsLoadingBalance(true);
    }

    const ethereum = getEthereumProvider();

    if (!ethereum) {
      if (showLoading && session === sessionRef.current) {
        setIsLoadingBalance(false);
      }
      return false;
    }

    try {
      const wei = await fetchBalanceWithTimeout(ethereum, resolvedAddress);

      if (session !== sessionRef.current) {
        return false;
      }

      if (addressRef.current !== resolvedAddress) {
        if (showLoading) {
          setIsLoadingBalance(false);
        }
        return false;
      }

      if (wei == null) {
        if (showLoading) {
          setIsLoadingBalance(false);
        }
        return false;
      }

      setBalanceWei(wei);
      setIsLoadingBalance(false);
      return true;
    } catch {
      if (session === sessionRef.current && showLoading) {
        setIsLoadingBalance(false);
      }
      return false;
    }
  }, []);

  useEffect(() => {
    if (!isConnected || !address) {
      sessionRef.current += 1;
      setBalanceWei(null);
      setIsLoadingBalance(false);
      return undefined;
    }

    sessionRef.current += 1;
    let cancelled = false;
    const timers = [];

    const fetchBalance = (showLoading = false) => {
      if (cancelled) {
        return;
      }

      loadBalance({ showLoading, targetAddress: address });
    };

    fetchBalance(true);

    CONNECT_BOOTSTRAP_DELAYS_MS.forEach((delayMs) => {
      timers.push(window.setTimeout(() => fetchBalance(false), delayMs));
    });

    const pollTimer = window.setInterval(() => fetchBalance(false), BALANCE_POLL_MS);

    const onFocus = () => fetchBalance(false);
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      sessionRef.current += 1;
      setIsLoadingBalance(false);
      window.clearInterval(pollTimer);
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener('focus', onFocus);
    };
  }, [address, chainId, isConnected, loadBalance]);

  return {
    balanceWei,
    formattedBalance,
    nativeSymbol,
    isLoadingBalance,
    refreshBalance: loadBalance,
  };
}
