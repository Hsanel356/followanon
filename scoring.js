(() => {
  "use strict";

  const usernamePattern = /^[a-z0-9._]{1,30}$/i;
  const subscriptionHosts = new Set(["onlyfans.com", "fansly.com", "fanvue.com", "loyalfans.com"]);
  const portfolioHosts = new Set(["models.com", "modelmanagement.com", "modelmayhem.com", "fashionmodeldirectory.com"]);

  function getWebUrl(value) {
    if (typeof value !== "string" || !value.trim()) return null;

    try {
      const input = value.trim();
      const url = new URL(input.includes("://") ? input : `https://${input}`);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url : null;
    } catch {
      return null;
    }
  }

  function getUsername(value) {
    if (typeof value !== "string") return null;

    const handle = value.trim().replace(/^@/, "");
    if (usernamePattern.test(handle)) return handle.toLowerCase();

    const url = getWebUrl(value);
    if (url?.hostname !== "instagram.com" && url?.hostname !== "www.instagram.com") return null;

    let segments = url.pathname.split("/").filter(Boolean);
    if (segments[0] === "_u") segments = segments.slice(1);
    return segments.length === 1 && usernamePattern.test(segments[0]) ? segments[0].toLowerCase() : null;
  }

  function getRows(data, keys, label) {
    if (Array.isArray(data)) return data;

    for (const key of keys) {
      if (Array.isArray(data?.[key])) return data[key];
    }
    throw new Error(`Die Datei enthält keine erkennbare ${label}.`);
  }

  function parseProfile(row) {
    if (typeof row === "string") {
      const username = getUsername(row);
      return username ? { username } : null;
    }
    if (!row || typeof row !== "object") return null;

    const nativeData = row.string_list_data?.[0];
    const username = getUsername(row.username) ?? getUsername(nativeData?.value) ??
      getUsername(nativeData?.href) ?? getUsername(row.title);
    if (!username) return null;

    const profile = { username };
    const bio = row.bio ?? row.biography;
    const displayName = row.displayName ?? row.full_name;
    const website = row.website ?? row.external_url;

    if (typeof bio === "string") profile.bio = bio.trim();
    if (typeof displayName === "string") profile.displayName = displayName.trim();
    if (Array.isArray(row.links) || typeof website === "string") {
      const links = Array.isArray(row.links) ? [...row.links] : [];
      if (typeof website === "string") links.push(website);
      profile.links = [...new Set(links.map((link) => getWebUrl(link)?.href).filter(Boolean))];
    }
    if (typeof row.followsBack === "boolean") profile.followsBack = row.followsBack;
    if (typeof row.saved === "boolean") profile.saved = row.saved;
    if (["kept", "later", "saved"].includes(row.status)) profile.status = row.status;
    if (typeof row.inLatestExport === "boolean") profile.inLatestExport = row.inLatestExport;
    if (typeof row.isNew === "boolean") profile.isNew = row.isNew;

    return profile;
  }

  function parseFollowing(data) {
    const rows = getRows(data, ["relationships_following", "following", "profiles"], "Gefolgt-Liste");
    const profiles = new Map();

    for (const row of rows) {
      const profile = parseProfile(row);
      if (!profile) continue;

      const previous = profiles.get(profile.username);
      if (previous?.links && profile.links) {
        profile.links = [...new Set([...previous.links, ...profile.links])];
      }
      profiles.set(profile.username, { ...previous, ...profile });
    }

    if (rows.length && !profiles.size) throw new Error("Die Gefolgt-Liste enthält keine gültigen Instagram-Nutzernamen.");
    return [...profiles.values()];
  }

  function parseFollowers(data) {
    const rows = getRows(data, ["relationships_followers", "followers"], "Follower-Liste");
    const usernames = new Set(rows.map((row) => parseProfile(row)?.username).filter(Boolean));

    if (rows.length && !usernames.size) throw new Error("Die Follower-Liste enthält keine gültigen Instagram-Nutzernamen.");
    return [...usernames];
  }

  function scoreProfile(profile) {
    const hasProfileData = typeof profile.bio === "string" || Boolean(profile.displayName?.trim()) || Array.isArray(profile.links);
    if (!hasProfileData) return { percent: null, signals: [], hasProfileData };

    const description = `${profile.displayName ?? ""}\n${profile.bio ?? ""}`;
    const bioLinks = profile.bio?.match(/https?:\/\/[^\s<>]+/gi) ?? [];
    const hosts = [...(profile.links ?? []), ...bioLinks]
      .map((link) => getWebUrl(link)?.hostname.replace(/^www\./, ""));
    const signals = [];

    if (hosts.some((host) => subscriptionHosts.has(host))) {
      signals.push({ label: "Direkter Link zu einer Abo-Plattform", points: 50 });
    } else if (/\b(?:onlyfans|fansly|fanvue|loyalfans)\b/i.test(description)) {
      signals.push({ label: "Abo-Plattform im Namen oder in der Bio", points: 25 });
    } else if (/\b(?:exclusive content|subscriber[- ]only|exklusive inhalte)\b/i.test(description)) {
      signals.push({ label: "Hinweis auf exklusive Inhalte", points: 10 });
    }

    const isModel = /\b(?:(?:fashion|runway|fitness|glamour|commercial|editorial|freelance|insta(?:gram)?)\s+model|model(?:in)?\b(?=\s*(?:$|[|\n•·]))|modelagentur)\b/i.test(description);
    if (isModel) signals.push({ label: "Model-Bezeichnung im Namen oder in der Bio", points: 30 });

    if (hosts.some((host) => portfolioHosts.has(host))) {
      signals.push({ label: "Link zu einem Model-Portfolio", points: 25 });
    }

    const workTerms = description.match(/\b(?:bookings?|editorial|runway|casting|comp[ -]card|kampagnen|shootings?)\b/gi) ?? [];
    const uniqueWorkTerms = new Set(workTerms.map((term) => term.toLowerCase()));
    if (uniqueWorkTerms.size >= 2 && (!isModel || [...uniqueWorkTerms].some((term) => !["editorial", "runway"].includes(term)))) {
      signals.push({ label: "Mehrere Hinweise auf Shootings oder Buchungen", points: 15 });
    }

    if (signals.length && profile.followsBack === false) {
      signals.push({ label: "Folgt dir laut Export nicht zurück", points: 5 });
    }

    const percent = Math.min(100, signals.reduce((total, signal) => total + signal.points, 0));
    return { percent, signals, hasProfileData };
  }

  window.FollowAnon = { parseFollowing, parseFollowers, scoreProfile };
})();
