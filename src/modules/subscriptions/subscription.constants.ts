export const planLimits = {
  STARTER: { maxProducts: 20, analytics: "basic", customStorefront: false, discounts: "limited", staffMembers: 1 },
  GROWTH: { maxProducts: Infinity, analytics: "advanced", customStorefront: true, discounts: true, staffMembers: 3 },
  BUSINESS: { maxProducts: Infinity, analytics: "advanced", customStorefront: true, discounts: true, staffMembers: Infinity }
};
