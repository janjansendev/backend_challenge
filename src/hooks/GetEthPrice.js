import { useEffect, useState } from 'react';

import { getEthPriceNow } from '../helpers/getCryptoPrice';

export const useCurrentEthPrice = () => {
  const [priceData, setPriceData] = useState(null);

  useEffect(() => {
    let isMounted = true;

    getEthPriceNow()
      .then((data) => {
        if (isMounted) {
          setPriceData(data);
        }
      })
      .catch(() => {
        if (isMounted) {
          setPriceData({ MATIC: {} });
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return priceData;
};
