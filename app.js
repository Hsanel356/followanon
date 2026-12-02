"use strict";

const { parseFollowing, parseFollowers, scoreProfile } = window.FollowAnon;
const storageKey = "followanon.profiles.v1";
const demoProfiles = [
  { username: "demo.studio", displayName: "Studio North · Fashion Model", bio: "Fashion model · Editorial bookings", links: ["https://example.com/portfolio", "https://onlyfans.com/demo-placeholder"], followsBack: false },
  { username: "demo.exclusive", displayName: "Demo Exclusive", bio: "Exclusive content", links: ["https://onlyfans.com/demo-placeholder"], followsBack: false },
  { username: "demo.runway", displayName: "Demo Runway", bio: "Runway model · Campaigns and editorial", links: [], followsBack: true },
  { username: "demo.mountain", displayName: "Demo Mountain Club", bio: "Wanderungen und Wochenendtouren", links: [], followsBack: true },
  { username: "demo.unknown", followsBack: false },
];

const byId = (id) => document.getElementById(id);
const demoButton = byId("demo");
const fileInput = byId("files");
const search = byId("search");
const list = byId("profiles");
const dialog = byId("profile-dialog");
const editForm = byId("edit-form");

let profiles = readSavedProfiles();
let demo = null;
let currentFilter = "all";
let editing = null;

function activeProfiles() {
  return demo ?? profiles;
}

function readSavedProfiles() {
  try {
    return parseFollowing(JSON.parse(localStorage.getItem(storageKey) ?? "[]"));
  } catch {
    return [];
  }
}

function notify(message, isError = false) {
  const notice = byId("notice");
  notice.textContent = message;
  notice.hidden = !message;
  notice.classList.toggle("error", isError);
}

function saveProfiles() {
  if (demo) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(profiles));
  } catch {
    notify("Der Browser konnte die Liste nicht dauerhaft speichern. Du kannst sie als JSON sichern.", true);
  }
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function action(label, callback) {
  const button = element("button", "", label);
  button.type = "button";
  button.addEventListener("click", callback);
  return button;
}

function editProfile(profile) {
  editing = profile;
  byId("edit-account").textContent = `@${profile.username}`;
  editForm.elements.displayName.value = profile.displayName ?? "";
  editForm.elements.bio.value = profile.bio ?? "";
  editForm.elements.links.value = (profile.links ?? []).join("\n");
  dialog.showModal();
}

function renderRow(profile, { percent, signals }) {
  const row = element("li", "profile");
  const details = element("div", "");
  const handle = element("div", "handle", `@${profile.username}`);
  details.append(handle);
  if (profile.displayName) details.append(element("div", "hint profile-detail", profile.displayName));

  const followStatus = profile.followsBack === true ? "Folgt dir zurück" :
    profile.followsBack === false ? "Folgt dir nicht zurück" : "Rückfollow unbekannt";
  const description = signals.map(({ label, points }) => `${label} (+${points})`).join(" · ");
  details.append(element("p", "hint profile-detail", description || (percent === null ? "Bio und Links fehlen" : "Keine passenden Hinweise")));
  details.append(element("p", "hint profile-detail", followStatus));

  const score = element("div", percent === null ? "score unknown" : "score", percent === null ? "Ungeprüft" : `${percent} %`);
  if (percent !== null) {
    const meter = element("meter", "");
    meter.max = 100;
    meter.value = percent;
    meter.setAttribute("aria-label", `Prüfscore für ${profile.username}`);
    score.append(meter);
  }

  const actions = element("div", "actions");
  if (!demo) {
    const link = element("a", "profile-link", "Instagram-Profil");
    link.href = `https://www.instagram.com/${encodeURIComponent(profile.username)}/`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    actions.append(link);
  }
  actions.append(action("Daten bearbeiten", () => editProfile(profile)));
  const saveButton = action(profile.saved ? "Gemerkt" : "Merken", () => {
    profile.saved = !profile.saved;
    saveProfiles();
    render();
    const updatedRow = [...list.children].find((item) => item.dataset.username === profile.username);
    (updatedRow?.querySelector("[aria-pressed]") ?? document.querySelector(`[data-filter="${currentFilter}"]`)).focus();
  });
  saveButton.setAttribute("aria-pressed", String(Boolean(profile.saved)));
  actions.append(saveButton);

  row.dataset.username = profile.username;
  row.append(details, score, actions);
  return row;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const scored = activeProfiles().map((profile) => ({ profile, result: scoreProfile(profile) }));
  const unknownCount = scored.filter(({ result }) => result.percent === null).length;
  const savedCount = scored.filter(({ profile }) => profile.saved).length;
  const visible = scored.filter(({ profile, result }) => {
    if (currentFilter === "unknown" && result.percent !== null) return false;
    if (currentFilter === "saved" && !profile.saved) return false;
    return profile.username.includes(query) || (profile.displayName ?? "").toLowerCase().includes(query);
  });

  visible.sort((a, b) => (b.result.percent ?? -1) - (a.result.percent ?? -1) || a.profile.username.localeCompare(b.profile.username));
  const rows = document.createDocumentFragment();
  visible.forEach(({ profile, result }) => rows.append(renderRow(profile, result)));
  list.replaceChildren(rows);
  const empty = byId("empty");
  empty.hidden = visible.length > 0;
  empty.textContent = scored.length ? "Keine Profile für diese Auswahl." : "Starte die Demo oder importiere eine Liste.";
  byId("summary").textContent = `${demo ? "Demo · " : ""}${scored.length} Profile · ${unknownCount} ungeprüft · ${savedCount} gemerkt`;
  byId("export").disabled = scored.length === 0;
  demoButton.textContent = demo ? "Demo verlassen" : "Demo starten";
  document.querySelectorAll("[data-filter]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.filter === currentFilter));
  });
}

function resetView() {
  currentFilter = "all";
  search.value = "";
}

function isFollowersFile(name, data) {
  return /^followers(?:_\d+)?\.json$/i.test(name) ||
    Array.isArray(data?.relationships_followers) ||
    (Array.isArray(data?.followers) && !Array.isArray(data?.profiles) && !Array.isArray(data?.following));
}

async function importFiles(files) {
  const incoming = new Map();
  const followers = new Set();
  let hasFollowers = false;
  let hasFollowing = false;

  for (const file of files) {
    const data = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
    if (isFollowersFile(file.name, data) || Array.isArray(data?.followers)) {
      const handles = parseFollowers(data);
      handles.forEach((handle) => followers.add(handle));
      hasFollowers = true;
    }
    if (!isFollowersFile(file.name, data)) {
      const batch = parseFollowing(data);
      batch.forEach((profile) => incoming.set(profile.username, { ...incoming.get(profile.username), ...profile }));
      hasFollowing = true;
    }
  }

  if (!hasFollowing && !profiles.length) throw new Error("Wähle auch deine Following-Datei aus.");
  if (hasFollowing && !incoming.size) throw new Error("In der Following-Datei wurden keine Konten gefunden.");

  const previous = new Map(profiles.map((profile) => [profile.username, profile]));
  const next = hasFollowing ? [...incoming.values()].map((profile) => ({ ...previous.get(profile.username), ...profile })) : profiles;
  if (hasFollowing) {
    previous.forEach((profile, username) => {
      if (profile.saved && !incoming.has(username)) next.push(profile);
    });
  }
  profiles = hasFollowers ? next.map((profile) => ({ ...profile, followsBack: followers.has(profile.username) })) : next;
  demo = null;
  resetView();
  notify(`${profiles.length} Profile in deiner Liste.`);
  saveProfiles();
  render();
}

demoButton.addEventListener("click", () => {
  demo = demo ? null : structuredClone(demoProfiles);
  resetView();
  notify(demo ? "Die Demo verwendet fiktive Profile." : "");
  render();
});

byId("import").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const files = [...fileInput.files];
  if (!files.length) return;
  fileInput.value = "";
  byId("import").disabled = true;
  try {
    await importFiles(files);
  } catch (error) {
    const message = error instanceof SyntaxError ? "Mindestens eine Datei enthält ungültiges JSON." : error.message;
    notify(`Import fehlgeschlagen. ${message}`, true);
  } finally {
    byId("import").disabled = false;
  }
});

document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;
    render();
  });
});
search.addEventListener("input", render);

editForm.addEventListener("submit", (event) => {
  if (event.submitter?.value !== "save" || !editing) return;
  event.preventDefault();
  const username = editing.username;
  editing.displayName = editForm.elements.displayName.value.trim();
  editing.bio = editForm.elements.bio.value.trim();
  editing.links = editForm.elements.links.value.split(/\r?\n/).map((link) => link.trim()).filter(Boolean);
  dialog.close();
  notify(`@${username} wurde ausgewertet.`);
  saveProfiles();
  render();
  const updatedRow = [...list.children].find((item) => item.dataset.username === username);
  (updatedRow?.querySelector(".actions button") ?? document.querySelector(`[data-filter="${currentFilter}"]`)).focus();
});
dialog.addEventListener("close", () => { editing = null; });

byId("export").addEventListener("click", () => {
  const data = { profiles: activeProfiles().map((profile) => ({ ...profile, score: scoreProfile(profile) })) };
  const file = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = element("a", "");
  link.href = url;
  link.download = demo ? "followanon-demo.json" : "followanon.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

render();
