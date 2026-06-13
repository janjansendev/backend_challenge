const { Token } = require("../models");
const { isAddress, getAddress } = require("ethers/lib/utils");
const { Op } = require("sequelize");

const EMPTY_NFT_ANALYTICS = {
  totalNFTs: 0,
  walletAddresses: [],
};

function normalizeWalletAddress(address) {
  if (!address || !isAddress(address)) {
    return null;
  }

  return getAddress(address);
}

function sendSuccess(res, payload) {
  return res.status(200).json({
    error: false,
    ...payload,
  });
}

function sendError(res, message) {
  return res.status(500).json({
    error: true,
    message: message || "Internal server error",
  });
}

function getErrorMessage(error) {
  return error?.message || String(error);
}

async function buildNftAnalytics(walletAddress) {
  const normalizedFilter = normalizeWalletAddress(walletAddress);
  const queryOptions = {
    attributes: ["address", "actions"],
  };

  if (normalizedFilter) {
    queryOptions.where = { address: normalizedFilter };
  }

  const tokens = await Token.findAll(queryOptions);

  if (!tokens.length) {
    return EMPTY_NFT_ANALYTICS;
  }

  const walletAddresses = [
    ...new Set(
      tokens
        .map((token) => normalizeWalletAddress(token.address))
        .filter(Boolean)
    ),
  ];

  const totalNFTs = tokens.filter((token) => {
    const action = String(token.actions || "create");
    return action.startsWith("create") && normalizeWalletAddress(token.address);
  }).length;

  return {
    totalNFTs,
    walletAddresses,
  };
}

async function removeNftRecords(nftId) {
  if (!nftId) {
    return;
  }

  await Token.destroy({
    where: {
      [Op.or]: [
        { actions: `create:${nftId}` },
        { actions: `update:${nftId}` },
      ],
    },
  });
}

module.exports = {
  list(req, res) {
    Token.findAll({})
      .then((tokens) =>
        sendSuccess(res, {
          data: tokens,
        })
      )
      .catch((error) => sendError(res, getErrorMessage(error)));
  },

  add(req, res) {
    const { name, symbol, address } = req.body;

    Token.create({
      name: name,
      symbol: symbol,
      address: address,
    })
      .then((token) =>
        sendSuccess(res, {
          data: token,
        })
      )
      .catch((error) => sendError(res, getErrorMessage(error)));
  },

  delete(req, res) {
    const { address } = req.body;

    Token.destroy({
      where: {
        address: address,
      },
    })
      .then(() =>
        sendSuccess(res, {
          message: "token has been deleted",
        })
      )
      .catch((error) => sendError(res, getErrorMessage(error)));
  },

  async nftAnalytics(req, res) {
    try {
      const normalizedAddress = normalizeWalletAddress(req.query.walletAddress);

      if (!normalizedAddress) {
        return sendError(res, "Invalid wallet address");
      }

      const data = await buildNftAnalytics(normalizedAddress);

      return sendSuccess(res, { data });
    } catch (error) {
      return sendError(res, getErrorMessage(error));
    }
  },

  async recordNft(req, res) {
    try {
      const { walletAddress, name, symbol, action, nftId } = req.body;
      const normalizedAddress = normalizeWalletAddress(walletAddress);

      if (!normalizedAddress) {
        return sendError(res, "Invalid wallet address");
      }

      if (action === "delete") {
        if (!nftId) {
          return sendError(res, "NFT id is required");
        }

        await removeNftRecords(nftId);

        const data = await buildNftAnalytics(normalizedAddress);

        return sendSuccess(res, { data });
      }

      const normalizedAction = action === "update" ? "update" : "create";

      await Token.create({
        name: name || "NFT",
        symbol: symbol || "",
        address: normalizedAddress,
        actions: `${normalizedAction}:${nftId || Date.now()}`,
      });

      const data = await buildNftAnalytics(normalizedAddress);

      return sendSuccess(res, { data });
    } catch (error) {
      return sendError(res, getErrorMessage(error));
    }
  },
};
