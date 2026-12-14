import api from "../api/axiosInstance";

export const adminFinancialService = {
  getMonetizationPolicy: () => api.get("/admin/monetization-policy"),
  updateMonetizationPolicy: (payload) => api.put("/admin/monetization-policy", payload),
  listUserWallets: (params = {}) => api.get("/admin/wallets", { params }),
  getPlatformRevenue: () => api.get("/admin/platform-revenue"),
  getExchangeRate: () => api.get("/admin/exchange-rate"),
  updateExchangeRate: (payload) => api.put("/admin/exchange-rate", payload),
  getCoinTaxRate: () => api.get("/admin/coin-tax-rate"),
  getCoinPacks: () => api.get("/admin/coin-packs"), // B11
  updateCoinTaxRate: (payload) => api.put("/admin/coin-tax-rate", payload),
  getCreatorReferralSettings: () => api.get("/admin/creator-referral-settings"),
  updateCreatorReferralSettings: (payload) => api.put("/admin/creator-referral-settings", payload),
  getCreatorReferralOperations: (params = {}) => api.get("/admin/creator-referrals", { params }),
  getDirectAccessEscrow: (params = {}) => api.get("/admin/direct-access-escrow", { params }),
  getMoneyOverview: (params = {}) => api.get("/admin/money-overview", { params }),
  exportMoneyOverview: (params = {}) => api.get("/admin/money-overview/export", { params, responseType: "blob" }),
  listPayouts: (params = {}) => api.get("/admin/payouts", { params }),
  updatePayoutStatus: (id, payload) => api.patch(`/admin/payouts/${id}/status`, payload),
  activateWallet: (userId, payload) => api.post(`/admin/wallets/${userId}/activate-ledger`, payload),
  creditStars: (userId, payload) => api.post(`/admin/wallets/${userId}/credit-stars`, payload),
};
