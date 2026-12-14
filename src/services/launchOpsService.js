import api from "../api/axiosInstance";

// Batch 2 admin tools: support inbox (A16), Discover boosts (B4), Dream review (B23),
// child safety (A8), owner daily view (B25), Buy & Sell rules (B22).
export const launchOpsService = {
  supportTickets: (params = {}) => api.get("/admin/support-tickets", { params }),
  supportTicket: (id) => api.get(`/admin/support-tickets/${id}`),
  replySupportTicket: (id, payload) => api.post(`/admin/support-tickets/${id}/reply`, payload),
  setSupportTicketStatus: (id, status) => api.post(`/admin/support-tickets/${id}/status`, { status }),
  boosts: (params = {}) => api.get("/admin/discover-boosts", { params }),
  searchBoostTargets: (type, q) => api.get("/admin/discover-boosts/search", { params: { type, q } }),
  createBoost: (payload) => api.post("/admin/discover-boosts", payload),
  endBoost: (id, reason) => api.post(`/admin/discover-boosts/${id}/end`, { reason }),
  dreams: (params = {}) => api.get("/admin/dreams/review", { params }),
  reviewDream: (id, payload) => api.post(`/admin/dreams/${id}/review`, payload),
  markChildSafety: (model, id, note) => api.post(`/admin/child-safety/${model}/${id}`, { note }),
  childSafetyCases: (params = {}) => api.get("/admin/child-safety", { params }),
  updateChildSafetyAuthority: (id, payload) => api.post(`/admin/child-safety/cases/${id}/authority`, payload),
  ownerView: () => api.get("/admin/owner-view"),
  buySellRules: () => api.get("/admin/buy-sell-rules"),
  saveBuySellRules: (payload) => api.put("/admin/buy-sell-rules", payload),
};

// User side (Settings → Report a problem)
export const supportService = {
  myTickets: () => api.get("/support/tickets"),
  create: (payload) => api.post("/support/tickets", payload),
  reply: (id, text) => api.post(`/support/tickets/${id}/messages`, { text }),
};
