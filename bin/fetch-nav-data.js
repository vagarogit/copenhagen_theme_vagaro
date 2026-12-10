#!/usr/bin/env node
// Refresh the static Zendesk navigation snapshot with yarn fetch-nav-data.
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

// SVGs and aliases from the marketing app’s menu-icon registry.
const { aliases, icons } = require("./menu-icons.json");

const endpoint = process.env.PAYLOAD_GRAPHQL_URL ||
  "https://propages-atejfgcedghufzfv.a01.azurefd.net/api/graphql";

const query = `
  fragment MenuItem on NavigationMenuItem {
    id name link externalLink iconComponentKey svgName showInHomeTabs flagAsNew ignoreThisLocale
    iconImage { id url }
  }
  query SupportNavigation {
    navigationMenu: NavigationMenu(locale: en) {
      beautyItems { ...MenuItem }
      wellnessItems { ...MenuItem }
      fitnessItems { ...MenuItem }
      featureItems { ...MenuItem description }
    }
    trending: BlogPosts(locale: en, limit: 1, sort: "-publishedAt", where: {
      postType: { equals: Learn }, category: { in: [Beauty] },
      publishedAt: { exists: true }, _status: { equals: published }
    }) {
      docs { id title slug publishedAt coverImage { id url } }
    }
    pro: Updates(limit: 2, sort: "-date,-createdAt", where: {
      type: { equals: pro }, _status: { equals: published }
    }) {
      docs { id title slug publishedAt: date coverImage { id url } }
    }
  }
`;

function media(image) {
  return image?.url ? { id: image.id, url: new URL(image.url, endpoint).href } : null;
}

function menuItem({ externalLink, ignoreThisLocale, iconComponentKey, svgName, ...item }) {
  const key = (iconComponentKey || svgName || "").replace(/Icon$/, "")
    .replace(/([A-Z])/g, "-$1").toLowerCase().replace(/^-/, "");
  const svg = icons[key] || icons[aliases[(svgName || iconComponentKey || "").toLowerCase()]];
  const uploaded = media(item.iconImage);
  const iconImage = uploaded || (svg ? {
    url: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
  } : null);
  return { ...item, link: externalLink || item.link, iconImage };
}

async function main() {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Payload returned HTTP ${response.status}`);
  const { data, errors } = await response.json();
  if (errors?.length) throw new Error(errors.map((error) => error.message).join("\n"));

  const navigationMenu = {};
  for (const group of ["beautyItems", "wellnessItems", "fitnessItems", "featureItems"]) {
    navigationMenu[group] = data.navigationMenu[group]
      .filter((item) => !item.ignoreThisLocale)
      .map(menuItem);
  }
  if (!Object.values(navigationMenu).some((items) => items.length)) {
    throw new Error("Payload returned an empty navigation menu");
  }
  const posts = (items) => items.map((post) => ({ ...post, coverImage: media(post.coverImage) }));
  const snapshot = {
    fetchedAt: new Date().toISOString(),
    navigationMenu,
    resourcesNavPosts: { trendingPosts: posts(data.trending.docs), proPosts: posts(data.pro.docs) },
  };
  const destination = path.join(__dirname, "..", "assets", "navdata.json");
  const temporary = `${destination}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporary, JSON.stringify(snapshot, null, 2) + "\n");
    await fs.rename(temporary, destination);
  } finally {
    await fs.rm(temporary, { force: true });
  }
  console.log(`Updated ${destination}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
