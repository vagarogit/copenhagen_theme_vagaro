const featureOrder = {
  "RUN YOUR BUSINESS": [
    "calendar",
    "eprescribe",
    "reports",
    "soap-notes",
    "business-ai",
    "forms",
    "payroll",
    "employee-management-software",
    "white-glove-service",
  ],
  "GROW YOUR BUSINESS": [
    "marketplace",
    "online-store",
    "memberships",
    "inventory",
    "vagaro-capital",
    "vera-fill-my-books",
  ],
  "SIMPLIFY PAYMENTS": ["pos-hardware", "pay-later", "invoices", "card-processing"],
  "ELEVATE CLIENT EXPERIENCE": [
    "online-booking",
    "customer-tracking",
    "business-messenger",
    "notifications",
    "live-stream-classes",
    "vagaro-pro-app",
  ],
  "BUILD YOUR BRAND": [
    "booking-website-builder",
    "marketing",
    "email-marketing-software",
    "text-marketing-software",
    "design-services",
    "branded-app",
  ],
};

export function groupFeatures(features) {
  const itemsByLink = new Map(features.map((item) => [item.link, item]));
  const categories = Object.entries(featureOrder).map(([title, links]) => {
    const items = links.map((link) => itemsByLink.get(link)).filter(Boolean);
    links.forEach((link) => itemsByLink.delete(link));
    return [title, items];
  });

  // The live Features menu omits Rent Collection.
  itemsByLink.delete("automatic-rent-fees");
  categories[categories.length - 1][1].push(...itemsByLink.values());
  return categories;
}
