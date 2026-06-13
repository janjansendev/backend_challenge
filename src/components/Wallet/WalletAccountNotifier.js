import React, { useEffect, useRef } from 'react';
import { toast } from 'react-toastify';

import { useWallet } from '../../context/WalletContext';

/**
 * Global listener: shows toast whenever accountSwitch state updates in WalletContext.
 * Must render inside both ToastProvider and WalletProvider.
 */
const WalletAccountNotifier = () => {
  const { accountSwitch } = useWallet();
  const lastDetectedAtRef = useRef(null);

  useEffect(() => {
    if (!accountSwitch?.detectedAt) {
      return;
    }

    if (lastDetectedAtRef.current === accountSwitch.detectedAt) {
      return;
    }

    lastDetectedAtRef.current = accountSwitch.detectedAt;

    toast.info(accountSwitch.message, {
      autoClose: 4000,
      toastId: `account-switch-${accountSwitch.detectedAt}`,
    });
  }, [accountSwitch]);

  return null;
};

export default WalletAccountNotifier;
