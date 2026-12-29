const { Urbit } = window.UrbitHttpApi;
const api = new Urbit("");
api.ship = window.ship;

const app = document.querySelector("#app");
const nav = document.querySelector("#nav");
const icon = document.querySelector("#sindi-icon");
const favicon = document.querySelector("#favicon");
// .feeds maps a feed url to the pages loaded for it, which can hold
// items older than anything in .items. .exhaustedFeeds holds the feeds
// with no more pages to load
const state = { items: [], urls: [], feeds: new Map(), exhausted: false, exhaustedFeeds: new Set() };

// mirrors +icon-step in /lib/sindi: one ring icon per quarter hour of
// a four-hour utc cycle. the agent puts every step's icon in the
// runtime cache at init, so these requests never reach the agent
const iconUrl = () => {
  const now = new Date();
  const step = (now.getUTCHours() % 4) * 4 + Math.floor(now.getUTCMinutes() / 15);
  return `/~/scry/sindi/sindi/icon/${step}.mime`;
};
const setIcon = () => {
  const url = iconUrl();
  if (icon.getAttribute("src") === url) return;
  icon.src = url;
  favicon.href = url;
  // the tutorial names the header icon inline; keep its copy in step
  for (const copy of document.querySelectorAll(".inline-icon")) copy.src = url;
};
setIcon();

// how many items to fetch per page; matches page-size in /lib/sindi
const PAGE_SIZE = 50;

// mirrors (scot %ud number) in hoon, which puts a dot between thousands
const udKnot = (number) => String(number).replace(/\B(?=(\d{3})+$)/g, ".");

// facts and pages can overlap; keep one item per url,
// letting the incoming copy win (fresher title / read state)
const mergeItems = (incoming) => {
  const byUrl = new Map(state.items.map((item) => [item.url, item]));
  for (const item of incoming) byUrl.set(item.url, item);
  state.items = [...byUrl.values()];
};

// mirrors (scot %t link) in hoon, the path segment the agent caches
// each feed's first page under; see +feed-items-url in /lib/sindi
const feedKnot = (link) => "~~" + [...link].map((char) => {
  if (/[a-z0-9-]/.test(char)) return char;
  if (char === " ") return ".";
  if (char === ".") return "~.";
  if (char === "~") return "~~";
  return `~${char.codePointAt(0).toString(16)}.`;
}).join("");

// a feed's items: the pages loaded for it plus whatever .items holds for
// it, one per url, read if either copy says so
const feedItems = (feed) => {
  const byUrl = new Map((state.feeds.get(feed) ?? []).map((item) => [item.url, item]));
  for (const item of state.items) {
    if (item.source !== feed) continue;
    const known = byUrl.get(item.url);
    byUrl.set(item.url, known ? { ...item, read: item.read || known.read } : item);
  }
  return [...byUrl.values()];
};

// add a page to a feed's loaded items, one per url. keep local read
// marks, since a mark-read poke can beat the cache
const mergeFeedPage = (feed, page) => {
  const byUrl = new Map((state.feeds.get(feed) ?? []).map((item) => [item.url, item]));
  for (const item of page) {
    byUrl.set(item.url, { ...item, read: item.read || Boolean(byUrl.get(item.url)?.read) });
  }
  state.feeds.set(feed, [...byUrl.values()]);
};

// fetch a feed's first page; the runtime serves it from eyre's cache
async function loadFeed(feed) {
  try {
    const page = await api.scry({ app: "sindi", path: `/sindi/feed/${feedKnot(feed)}/items` });
    // a page that shares nothing with the loaded items leaves a gap
    // between them, so start over from the new page
    const urls = new Set(page.map((item) => item.url));
    if (!(state.feeds.get(feed) ?? []).some((item) => urls.has(item.url))) {
      state.feeds.delete(feed);
      state.exhaustedFeeds.delete(feed);
    }
    mergeFeedPage(feed, page);
    if (page.length < PAGE_SIZE) state.exhaustedFeeds.add(feed);
  } catch (error) {
    console.error(error);
    state.feeds.set(feed, state.feeds.get(feed) ?? []);
  }
  if (currentFeed() === feed) render();
}

const currentFeed = () => new URLSearchParams(window.location.search).get("feed");

const onFeedsPage = () => window.location.pathname.replace(/\/$/, "") === "/apps/sindi/feeds";

// mark the nav's "Feeds" link as current on the feeds page; style.css
// colors it by this attribute
const feedsLink = nav.querySelector('a[href="/apps/sindi/feeds"]');
const setNav = () => {
  if (onFeedsPage()) feedsLink.setAttribute("aria-current", "page");
  else feedsLink.removeAttribute("aria-current");
};
setNav();

const mobile = /android|iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && /macintosh/i.test(navigator.userAgent));

const esc = (value) => String(value ?? "").replace(/[&<>'"]/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
})[char]);

const hostname = (url) => {
  try { return new URL(url).hostname.replace(/^www\./, ""); }
  catch { return url; }
};

// label each feed by hostname; when two feeds share a hostname,
// extend both labels with path segments until they differ
const sourceLabels = (urls) => {
  const parsed = urls.map((url) => {
    try {
      const target = new URL(url);
      return {
        url,
        host: target.hostname.replace(/^www\./, ""),
        segments: target.pathname.split("/").filter(Boolean),
      };
    } catch {
      return { url, host: url, segments: [] };
    }
  });
  const groups = new Map();
  for (const feed of parsed) {
    if (!groups.has(feed.host)) groups.set(feed.host, []);
    groups.get(feed.host).push(feed);
  }
  const labels = new Map();
  for (const [host, group] of groups) {
    if (group.length === 1) {
      labels.set(group[0].url, host);
      continue;
    }
    const max = Math.max(...group.map((feed) => feed.segments.length));
    let depth = 0;
    let names;
    do {
      depth++;
      names = group.map((feed) => [feed.host, ...feed.segments.slice(0, depth)].join("/"));
    } while (new Set(names).size < group.length && depth < max);
    group.forEach((feed, index) => labels.set(feed.url, names[index]));
  }
  return labels;
};

// aggregator feeds whose items link offsite; label these items by the
// item's own hostname, then a bullet and the aggregator's name. items that
// link back to the aggregator itself get the usual source label
const aggregators = new Map([
  ["https://news.ycombinator.com", "Hacker News"],
]);

// offsite items that show part of their path after the hostname. each
// site lists patterns for an item's pathname; the first to match adds
// its capture groups to the label as path segments
const xPaths = [
  // a post, labelled by its author: /numonym/status/123 -> x.com/numonym
  /^\/([^/]+)\/status\/\d+\/?$/,
];

// first segments that github keeps for its own pages, so /topics/rust and
// /marketplace/mcp aren't repos. drawn from github's sitemap and robots.txt
// and the github-reserved-names package
const githubPages = [
  "about", "account", "advisories", "agents", "apps", "codespaces",
  "collections", "contact", "copilot", "customer-stories", "dashboard",
  "discussions", "education", "enterprise", "enterprises", "events",
  "explore", "features", "gist", "git-guides", "issues", "join", "login",
  "marketplace", "mcp", "mobile", "models", "new", "newsroom",
  "notifications", "open-source", "organizations", "orgs", "partners",
  "pricing", "projects", "pulls", "readme", "resources", "search",
  "security", "sessions", "settings", "site", "social-impact", "solutions",
  "spark", "sponsors", "stars", "team", "topics", "trending",
  "trust-center", "user-attachments", "users", "why-github",
];

const githubPaths = [
  // a repo: /urbit/urbit -> github.com/urbit/urbit. owners are up to 39
  // letters, digits and hyphens; repo names also allow dots and underscores
  new RegExp(`^/(?!(?:${githubPages.join("|")})/)([a-z\\d][a-z\\d-]{0,38})/([\\w.-]{1,100})/?$`, "i"),
];

const sitePaths = new Map([
  ["x.com", xPaths],
  ["github.com", githubPaths],
]);

// twitter.com redirects to the same path on x.com; link there directly
const twitterOrigin = /^https?:\/\/(?:(?:www|mobile)\.)?twitter\.com(?=[/?#]|$)/i;
const isTwitterUrl = (url) => twitterOrigin.test(url);
const normalizeTwitterUrl = (url) => url.replace(twitterOrigin, "https://x.com");

// the path an item's label shows after its hostname, or "" for none
const sitePath = (url) => {
  let target;
  try { target = new URL(url); }
  catch { return ""; }
  for (const pattern of sitePaths.get(target.hostname.replace(/^www\./, "")) ?? []) {
    const match = target.pathname.match(pattern);
    if (match) return match.slice(1).map((segment) => `/${segment}`).join("");
  }
  return "";
};

const displayUrl = (url) => String(url).replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
const sourceUrl = (url) => {
  try { const parsed = new URL(url); return `${parsed.protocol}//${parsed.hostname}`; }
  catch { return url; }
};

async function poke(json) {
  try {
    await api.poke({ app: "sindi", mark: "sindi-action", json });
  } catch (error) {
    console.error(error);
    throw error;
  }
}

function renderItems(items = state.items, more = !state.exhausted) {
  if (!items.length) {
    const host = esc(window.location.hostname.replace(/^www\./, ""));

    // macos: dock
    // ios / ipados: homescreen
    // windows / linux: taskbar
    const shelf = mobile ? "homescreen" : /mac/i.test(navigator.userAgent) ? "dock" : "taskbar";

    app.innerHTML = `<article><ul id="news" class="empty">
      <li><span>This is Sindi, an RSS headline aggregator</span> <em>${host}</em></li>
      <li><span>It refreshes every fifteen minutes, if at all</span> <em>${host}</em></li>
      <li><span>Click “Feeds” to add feeds</span> <em>${host}</em></li>
      <li><span>Click the <img class="inline-icon" src="${esc(icon.getAttribute("src"))}" alt=""> icon to see headlines</span> <em>${host}</em></li>
      <li><span>Save it to your ${shelf} and check in later</span> <em>${host}</em></li>
    </ul></article>`;
    return;
  }

  const labels = sourceLabels(state.urls);
  const sorted = [...items].sort((a, b) => Number(b.published) - Number(a.published));
  let day = "";
  const rows = sorted.map((item) => {
    const date = new Date(Number(item.published) * 1000);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    let heading = "";
    if (key !== day) {
      day = key;
      const today = new Date();
      const sameDay = key === `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
      const sameYear = date.getFullYear() === today.getFullYear();
      const label = date.toLocaleDateString(undefined, {
        day: "numeric", month: "long", ...(sameYear ? {} : { year: "numeric" }),
      });
      heading = `<h3>${sameDay ? "Today, " : ""}${esc(label)}</h3>`;
    }
    const aggregator = aggregators.get(sourceUrl(item.source));
    const offsite = aggregator && hostname(item.url) !== hostname(item.source);
    // for display and href only; mark-read needs the url the agent stores
    const url = offsite && isTwitterUrl(item.url) ? normalizeTwitterUrl(item.url) : item.url;
    const path = offsite ? sitePath(url) : "";
    const origin = offsite ? sourceUrl(url) + path : sourceUrl(item.source);
    // labels are all lowercase, paths included; hrefs keep their case
    const label = offsite
      ? `${esc((hostname(url) + path).toLowerCase())} <small>•</small> ${esc(aggregator.toLowerCase())}`
      : esc((labels.get(item.source) ?? hostname(item.source)).toLowerCase());
    return `<li>${heading}<a class="item-link${item.read ? " read" : ""}" href="${esc(url)}"
      target="_blank" rel="noopener noreferrer" data-mark-read="${esc(item.url)}">
      <span>${esc(item.title)}</span></a>${mobile ? "<br>" : " "}<a class="source" href="${esc(origin)}" target="_blank"
      rel="noopener noreferrer" data-mark-read="${esc(item.url)}"><em>${label}</em></a></li>`;
  }).join("");
  const loader = more ? `<li><a id="load-more" class="item-link" href="#">
    <span><strong>Load more${loadingMore ? "..." : ""}</strong></span></a></li>` : "";
  app.innerHTML = `<article><ul id="news">${rows}${loader}</ul></article>`;
}

// feed urls in the order the feeds page lists them
function sortedUrls() {
  return [...state.urls]
    .sort((a, b) => displayUrl(a).localeCompare(displayUrl(b), undefined, { sensitivity: "base" }));
}

function renderFeeds() {
  const urls = sortedUrls();
  const feeds = urls.map((url) => `<li><a data-feed="${esc(url)}" href="/apps/sindi?feed=${encodeURIComponent(url)}"><span>${esc(displayUrl(url))}</span></a>
    <button class="remove" type="button" data-remove="${esc(url)}"> remove</button></li>`).join("");
  const exp = urls.length ? `<li><a id="export-links" href="#"><span><strong>Export links</strong></span></a></li>` : "";
  app.innerHTML = `<div><section id="add-feed"><form id="add-feed-form">
    <button type="submit">Add </button><input name="urls" type="text" placeholder="links" autocomplete="url">
    </form></section><section id="feeds-section"><ul id="feeds">${feeds}${exp}</ul></section></div>`;
}

function render() {
  if (onFeedsPage()) return renderFeeds();
  const feed = currentFeed();
  if (!feed) return renderItems();
  const items = feedItems(feed);
  // until the first page arrives, show nothing rather than the tutorial
  if (!items.length && !state.feeds.has(feed)) {
    app.innerHTML = "";
    return;
  }
  if (!items.length) return renderEmptyFeed(feed);
  renderItems(items, state.feeds.has(feed) && !state.exhaustedFeeds.has(feed));
}

// a feed with nothing to show yet gets its own short note
function renderEmptyFeed(feed) {
  const label = esc((sourceLabels(state.urls).get(feed) ?? hostname(feed)).toLowerCase());
  app.innerHTML = `<article><ul id="news" class="empty">
    <li><span>This feed has no headlines yet</span> <em>${label}</em></li>
    <li><span>Sindi checks it every fifteen minutes</span> <em>${label}</em></li>
    <li><span>Click the <img class="inline-icon" src="${esc(icon.getAttribute("src"))}" alt=""> icon to see all headlines</span> <em>${label}</em></li>
  </ul></article>`;
}

nav.addEventListener("click", (event) => {
  const link = event.target.closest("a[href]");
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = new URL(link.href, window.location.href);
  const route = target.pathname.replace(/\/$/, "");
  if (target.origin !== window.location.origin || (route !== "/apps/sindi" && route !== "/apps/sindi/feeds")) return;
  event.preventDefault();
  if (target.pathname + target.search !== window.location.pathname + window.location.search) {
    history.pushState({}, "", target.pathname + target.search);
  }
  navigate();
  window.scrollTo({ top: 0, behavior: "auto" });
});

// render the page, then refresh the feed's first page if it shows one
function navigate() {
  setNav();
  render();
  const feed = currentFeed();
  if (feed) loadFeed(feed);
}

window.addEventListener("popstate", navigate);

app.addEventListener("submit", async (event) => {
  if (event.target.id !== "add-feed-form") return;
  event.preventDefault();
  const links = new FormData(event.target).get("urls").trim().split(/\s+/).filter(Boolean);
  if (!links.length) return;
  await poke({ "add-feeds": { links } });
  const known = new Set(state.urls);
  state.urls = [...state.urls, ...links.filter((link) => !known.has(link))];
  event.target.reset();
  render();
});

app.addEventListener("click", async (event) => {
  const remove = event.target.closest("[data-remove]");
  if (remove) {
    const link = remove.dataset.remove;
    await poke({ "del-feed": { link } });
    state.urls = state.urls.filter((url) => url !== link);
    state.items = state.items.filter((item) => item.source !== link);
    state.feeds.delete(link);
    state.exhaustedFeeds.delete(link);
    render();
    return;
  }
  const feed = event.target.closest("[data-feed]");
  if (feed) {
    event.preventDefault();
    const target = `/apps/sindi?feed=${encodeURIComponent(feed.dataset.feed)}`;
    if (target !== window.location.pathname + window.location.search) history.pushState({}, "", target);
    navigate();
    window.scrollTo({ top: 0, behavior: "auto" });
    return;
  }
  const more = event.target.closest("#load-more");
  if (more) {
    event.preventDefault();
    loadMore();
    return;
  }
  const exportLinks = event.target.closest("#export-links");
  if (exportLinks) {
    event.preventDefault();
    await copyText(sortedUrls().join("\n"));
    const label = exportLinks.querySelector("strong");
    label.textContent = "Copied links";
    setTimeout(() => { label.textContent = "Export links"; }, 1000);
    return;
  }
  const read = event.target.closest("[data-mark-read]");
  if (read) {
    const link = read.dataset.markRead;
    const previousItems = state.items;
    const previousFeeds = state.feeds;
    const mark = (items) => items.map((item) => item.url === link ? { ...item, read: true } : item);
    state.items = mark(state.items);
    state.feeds = new Map([...state.feeds].map(([feed, items]) => [feed, mark(items)]));
    render();
    poke({ "mark-read": { link } }).catch(() => {
      state.items = previousItems;
      state.feeds = previousFeeds;
      render();
    });
  }
});

// the clipboard api needs a secure context; ships served over plain http
// fall back to a hidden textarea
async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const area = document.createElement("textarea");
  area.value = text;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  document.execCommand("copy");
  area.remove();
}

// renderItems() reads .loadingMore to show "Loading..." while a page loads
let loadingMore = false;

// load the next page of the feed on screen, or of all headlines
async function loadMore() {
  const feed = currentFeed();
  if (loadingMore || (feed ? state.exhaustedFeeds.has(feed) : state.exhausted)) return;
  loadingMore = true;
  const label = document.querySelector("#load-more strong");
  if (label) label.textContent = "Loading...";
  try {
    const offset = udKnot(feed ? feedItems(feed).length : state.items.length);
    const page = await api.scry({
      app: "sindi",
      path: `/sindi${feed ? `/feed/${feedKnot(feed)}` : ""}/items/${offset}/${PAGE_SIZE}`,
    });
    if (!feed) {
      if (page.length < PAGE_SIZE) state.exhausted = true;
      mergeItems(page);
    } else if (state.feeds.has(feed)) {
      // a feed dropped while this page loaded starts over on its next visit
      if (page.length < PAGE_SIZE) state.exhaustedFeeds.add(feed);
      mergeFeedPage(feed, page);
    }
    render();
  } catch (error) {
    console.error(error);
  } finally {
    loadingMore = false;
    const label = document.querySelector("#load-more strong");
    if (label) label.textContent = "Load more";
  }
}

function subscribeLive(path, event) {
  const retry = () => window.setTimeout(() => subscribeLive(path, event), 500);
  api.subscribe({ app: "sindi", path, event, err: retry, quit: retry });
}

async function start() {
  try {
    [state.items, state.urls] = await Promise.all([
      api.scry({ app: "sindi", path: `/sindi/items/0/${PAGE_SIZE}` }),
      api.scry({ app: "sindi", path: "/sindi/urls" }),
    ]);
    state.exhausted = state.items.length < PAGE_SIZE;
    navigate();

    // coalesce update bursts (e.g. a pwa waking from the background)
    // into one flush: debounce with backoff, so every event within a
    // burst lands in the same repaint instead of trickling in
    const flushBase = 150;
    const flushMax = 2000;
    let flushDelay = flushBase;
    let flushTimer = null;
    let iconStale = false;
    const flush = () => {
      flushTimer = null;
      flushDelay = flushBase;
      if (iconStale) {
        iconStale = false;
        setIcon();
      }
      render();
    };
    const scheduleFlush = () => {
      if (flushTimer !== null) {
        window.clearTimeout(flushTimer);
        flushDelay = Math.min(flushDelay * 2, flushMax);
      }
      flushTimer = window.setTimeout(flush, flushDelay);
    };
    // the agent recaches feed pages whenever it sends this fact, so
    // drop ours and refetch the one on screen
    subscribeLive("/x/sindi/items", (items) => {
      mergeItems(items);
      const feed = currentFeed();
      const shown = state.feeds.get(feed);
      state.feeds = new Map(shown ? [[feed, shown]] : []);
      if (feed) loadFeed(feed);
      scheduleFlush();
    });
    subscribeLive("/x/sindi/urls", (urls) => { state.urls = urls; scheduleFlush(); });
    subscribeLive("/x/sindi/icon", () => { iconStale = true; scheduleFlush(); });
  } catch (error) {
    console.error(error);
    app.innerHTML = '<section class="error"><h2>Could not load Sindi</h2><p>Refresh the page to try again.</p></section>';
  }
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("/apps/sindi/sw.js");
start();
