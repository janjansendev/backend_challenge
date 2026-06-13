import React, { useEffect, useRef } from 'react';
import { toast } from 'react-toastify';

import { useWallet } from '../../context/WalletContext';

/**
 * Global listener: shows toast whenever networkSwitch state updates in WalletContext.
 * Must render inside both ToastProvider and WalletProvider.
 */
const WalletNetworkNotifier = () => {
  const { networkSwitch } = useWallet();
  const lastDetectedAtRef = useRef(null);

  useEffect(() => {
    if (!networkSwitch?.detectedAt) {
      return;
    }

    if (lastDetectedAtRef.current === networkSwitch.detectedAt) {
      return;
    }

    lastDetectedAtRef.current = networkSwitch.detectedAt;

    toast.info(networkSwitch.message, {
      autoClose: 4000,
      toastId: `network-switch-${networkSwitch.detectedAt}`,
    });
  }, [networkSwitch]);

  return null;
};

export default WalletNetworkNotifier;
