"use strict";

const { parseFollowing, parseFollowers, scoreProfile } = window.FollowAnon;
const storageKey = "followanon.profiles.v1";
const signalsInHandle = /(?:^|[._])(?:onlyfans|fansly|fanvue|loyalfans|model|modelin|fashionmodel|fitnessmodel|glamourmodel)(?:[._\d]|$)|(?:fashionmodel|fitnessmodel|glamourmodel|onlyfans|fansly|fanvue|loyalfans)$/i;
const demoSeed = [
  { username: "demo.studio", displayName: "Studio North", bio: "Fashion model · Editorial bookings", links: ["https://onlyfans.com/demo-placeholder"], followsBack: false },
  { username: "demo.exclusive", bio: "Exclusive content", links: ["https://onlyfans.com/demo-placeholder"], followsBack: false },
  { username: "luna.fashionmodel", followsBack: false },
  { username: "demo.sunday", followsBack: false },
  { username: "demo.mountain", bio: "Wanderungen und Wochenendtouren", followsBack: true },
  { username: "demo.friends", followsBack: true },
];

const queues = {
  suggested: { title: "Mit Hinweisen", description: "Profile mit Hinweisen im Nutzernamen oder in vorhandenen Profildaten.", empty: "Keine offenen Profile mit Hinweisen. In den anderen Prüflisten findest du weitere Abos." },
  recent: { title: "Neue Abos", description: "Offene Profile, die seit einem früheren ZIP-Import hinzugekommen sind.", empty: "Keine neuen Abos zu prüfen." },
  nonmutual: { title: "Ohne Rückfollow", description: "Diese Konten folgen dir laut Export nicht zurück. Das sagt nichts darüber aus, ob jemand modelt.", empty: "Keine offenen Profile ohne Rückfollow." },
  open: { title: "Alle offenen", description: "Alle Abos, für die deine Entscheidung noch offen ist.", empty: "Alle offenen Abos sind bearbeitet. Zurückgestellte Profile findest du unter „Später“." },
  later: { title: "Später", description: "Profile, die du dir später ansehen wolltest.", empty: "Keine zurückgestellten Profile." },
  saved: { title: "Merkliste", description: "Öffne diese Profile in Instagram zum Entfolgen oder erneuten Folgen.", empty: "Du hast noch keine Profile gemerkt." },
  kept: { title: "Behalten", description: "Diese Abos hast du bereits zum Behalten markiert.", empty: "Du hast noch keine Abos zum Behalten markiert." },
};

const byId = (id) => document.getElementById(id);
const queueButtons = [...document.querySelectorAll("[data-queue]")];
const search = byId("search");
const dialog = byId("profile-dialog");
const editForm = byId("edit-form");
const mutualDialog = byId("mutual-dialog");

let profiles = readSavedProfiles();
let demo = null;
let queue = "open";
let selected = null;
let undo = null;
let editing = null;
let importing = false;

function readSavedProfiles() {
  try {
    return parseFollowing(JSON.parse(localStorage.getItem(storageKey) ?? "[]"));
  } catch {
    return [];
  }
}

function activeProfiles() {
  return demo ?? profiles;
}

function statusOf(profile) {
  return profile.status ?? (profile.saved ? "saved" : null);
}

function isOpen(profile) {
  return !statusOf(profile) && profile.inLatestExport !== false;
}

function notify(message, error = false) {
  const notice = byId("notice");
  notice.textContent = message;
  notice.hidden = !message;
  notice.classList.toggle("error", error);
}

function saveProfiles() {
  if (demo) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(profiles));
  } catch {
    notify("Der Browser konnte die Liste nicht dauerhaft speichern. Unter „Datensicherung“ kannst du sie sichern.", true);
  }
}

function element(tag, className = "", text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, className, handler) {
  const result = element("button", className, label);
  result.type = "button";
  result.addEventListener("click", handler);
  return result;
}

function addShortcut(control, key) {
  control.append(element("kbd", "", key));
  control.setAttribute("aria-keyshortcuts", key);
  control.dataset.key = key;
}

function groupProfiles() {
  const groups = { suggested: [], recent: [], nonmutual: [], open: [], later: [], saved: [], kept: [] };
  for (const profile of activeProfiles()) {
    const score = scoreProfile(profile);
    const handleHint = signalsInHandle.test(profile.username);
    const item = { profile, score, handleHint };
    if (isOpen(profile)) {
      groups.open.push(item);
      if (profile.isNew) groups.recent.push(item);
      if (profile.followsBack === false) groups.nonmutual.push(item);
      if (handleHint || score.percent > 0) groups.suggested.push(item);
    }
    const status = statusOf(profile);
    if (status) groups[status].push(item);
  }
  return groups;
}

function defaultQueue(groups) {
  return ["recent", "suggested", "nonmutual", "open"].find((name) => groups[name].length) ?? "open";
}

function chooseQueue(name) {
  queue = name;
  selected = null;
  search.value = "";
  render();
}

function startReview() {
  undo = null;
  chooseQueue(defaultQueue(groupProfiles()));
}

function backupDecision(profile) {
  return { profile, status: profile.status, saved: profile.saved };
}

function decide(items, status) {
  undo = { decisions: items.map(backupDecision), queue, selected };
  for (const profile of items) {
    profile.status = status;
    profile.saved = status === "saved";
  }
  selected = null;
  saveProfiles();
  render(true);
}

function openEditor(profile) {
  editing = profile;
  byId("edit-account").textContent = "@" + profile.username;
  editForm.elements.displayName.value = profile.displayName ?? "";
  editForm.elements.bio.value = profile.bio ?? "";
  editForm.elements.links.value = (profile.links ?? []).join("\n");
  dialog.showModal();
}

function renderProfile({ profile, score, handleHint }) {
  const card = element("article", "profile-card");
  const heading = element("div", "profile-top");
  const identity = element("div");
  const name = element("h3", "", "@" + profile.username);
  name.tabIndex = -1;
  identity.append(name);
  if (profile.displayName) identity.append(element("p", "muted", profile.displayName));

  const scoreBadge = element("div", "profile-score", score.percent === null ? "Ohne Prüfscore" : score.percent + " %");
  if (score.percent !== null) {
    scoreBadge.append(element("small", "", "Prüfscore"));
    scoreBadge.title = "Übereinstimmung mit den Regeln, keine Wahrscheinlichkeit";
  }
  heading.append(identity, scoreBadge);

  const info = element("div", "profile-info");
  if (handleHint) info.append(element("p", "", "Hinweis im Nutzernamen"));
  if (score.signals.length) {
    const explanation = score.signals.map(({ label, points }) => label + " (+" + points + ")").join(" · ");
    info.append(element("p", "muted", explanation));
  } else if (score.percent === null) {
    info.append(element("p", "muted", "Der Export enthält für dieses Profil keine Bio oder Profil-Links."));
  }
  const followStatus = profile.followsBack === true ? "Folgt dir zurück" : profile.followsBack === false ? "Folgt dir nicht zurück" : "Rückfollow unbekannt";
  info.append(element("p", "muted", followStatus));

  const controls = element("div", "profile-actions");
  if (!demo) {
    const link = element("a", "button primary", "Profil öffnen");
    link.href = "https://www.instagram.com/" + encodeURIComponent(profile.username) + "/";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    addShortcut(link, "1");
    controls.append(link);
  }

  if (queue === "saved" || queue === "kept") {
    const label = queue === "saved" ? "Von der Merkliste nehmen" : "Erneut prüfen";
    const restore = button(label, "secondary", () => decide([profile], undefined));
    addShortcut(restore, "3");
    controls.append(restore);
  } else {
    const keep = button("Behalten", "secondary", () => decide([profile], "kept"));
    const save = button("Merken", demo ? "primary" : "secondary", () => decide([profile], "saved"));
    addShortcut(keep, "2");
    addShortcut(save, "3");
    controls.append(keep, save);
    if (queue !== "later") {
      const later = button("Später", "quiet", () => decide([profile], "later"));
      addShortcut(later, "4");
      controls.append(later);
    }
  }

  controls.append(button("Profildaten", "quiet", () => openEditor(profile)));
  card.append(heading, info, controls);
  return card;
}

function compareProfiles(a, b) {
  return (b.score.percent ?? 0) - (a.score.percent ?? 0) ||
    Number(b.handleHint) - Number(a.handleHint) ||
    Number(b.profile.followsBack === false) - Number(a.profile.followsBack === false) ||
    a.profile.username.localeCompare(b.profile.username);
}

function render(focusProfile = false) {
  const all = activeProfiles();
  byId("workspace").hidden = !all.length;
  byId("demo").textContent = demo ? "Demo verlassen" : "Demo ausprobieren";
  if (!all.length) return;

  const groups = groupProfiles();
  for (const control of queueButtons) {
    const name = control.dataset.queue;
    control.hidden = name === "recent" && !groups.recent.length && queue !== name;
    control.setAttribute("aria-pressed", String(name === queue));
    control.querySelector("span").textContent = groups[name].length;
  }

  const following = all.filter((profile) => profile.inLatestExport !== false);
  const completed = following.filter((profile) => ["kept", "saved"].includes(statusOf(profile))).length;
  byId("progress-label").textContent = completed + " von " + following.length + " Abos entschieden";
  byId("progress").max = following.length || 1;
  byId("progress").value = completed;
  const keepCount = groups.open.filter(({ profile }) => profile.followsBack === true).length;
  byId("keep-mutual").textContent = keepCount + " Rückfollows behalten";
  byId("keep-mutual").hidden = !keepCount;
  byId("undo").disabled = !undo;
  byId("queue-title").textContent = queues[queue].title;
  byId("queue-description").textContent = queues[queue].description;

  const query = search.value.trim().replace(/^@/, "").toLowerCase();
  const visible = groups[queue].filter(({ profile }) =>
    profile.username.includes(query) || (profile.displayName ?? "").toLowerCase().includes(query)
  ).sort(compareProfiles);

  const current = visible.find(({ profile }) => profile.username === selected) ?? visible[0];
  selected = current?.profile.username ?? null;
  const active = byId("active-profile");
  active.replaceChildren(current ? renderProfile(current) : element("p", "empty", query ? "Keine Treffer für diese Suche." : queues[queue].empty));

  const upcoming = visible.filter(({ profile }) => profile.username !== selected).slice(0, 5);
  byId("upcoming").hidden = !upcoming.length;
  byId("profiles").replaceChildren(...upcoming.map(({ profile, score, handleHint }) => {
    const row = element("li");
    const control = button("@" + profile.username, "", () => {
      selected = profile.username;
      render(true);
    });
    const label = score.percent !== null ? score.percent + " %" : handleHint ? "Namenshinweis" : "";
    if (label) control.append(element("span", "muted", label));
    row.append(control);
    return row;
  }));

  if (focusProfile) (active.querySelector("h3") ?? byId("queue-title")).focus({ preventScroll: true });
}

function applyArchive(following, followers) {
  const incoming = parseFollowing(following);
  const followerNames = new Set(followers.flatMap(parseFollowers));
  const previous = new Map(profiles.map((profile) => [profile.username, profile]));
  const hasPreviousExport = profiles.some((profile) => profile.inLatestExport !== false);
  profiles = incoming.map((profile) => {
    const prior = previous.get(profile.username);
    previous.delete(profile.username);
    return {
      ...prior,
      ...profile,
      inLatestExport: true,
      followsBack: followers.length ? followerNames.has(profile.username) : undefined,
      isNew: hasPreviousExport && (!prior || prior.inLatestExport === false || prior.isNew === true),
    };
  });

  for (const profile of previous.values()) {
    if (statusOf(profile) === "saved") profiles.push({ ...profile, inLatestExport: false, followsBack: undefined });
  }

  demo = null;
  const suffix = followers.length ? " Rückfollows wurden abgeglichen." : " Keine Follower-Liste im Export gefunden.";
  const count = incoming.length === 1 ? "1 Abo" : incoming.length + " Abos";
  notify(count + " importiert." + suffix);
  saveProfiles();
  startReview();
  if (profiles.length) byId("queue-title").focus();
}

async function importArchive(file) {
  if (!file || importing) return;
  importing = true;
  byId("import").disabled = true;
  notify("ZIP wird gelesen …");
  try {
    const { following, followers } = await window.FollowAnonZip.readInstagramExport(file);
    applyArchive(following, followers);
  } catch (error) {
    notify("Import fehlgeschlagen. " + error.message, true);
  } finally {
    importing = false;
    byId("import").disabled = false;
  }
}

byId("demo").addEventListener("click", () => {
  demo = demo ? null : structuredClone(demoSeed);
  notify(demo ? "Die Demo zeigt fiktive Profile." : "");
  startReview();
  if (demo) byId("queue-title").focus();
});

const fileInput = byId("files");
byId("import").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  const [file] = fileInput.files;
  fileInput.value = "";
  importArchive(file);
});

const dropZone = byId("drop-zone");
dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("dragging");
});
dropZone.addEventListener("dragleave", (event) => {
  if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove("dragging");
});
dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("dragging");
  const files = event.dataTransfer.files;
  if (files.length > 1) {
    notify("Bitte importiere jeweils eine Instagram-ZIP.", true);
    return;
  }
  importArchive(files[0]);
});

for (const control of queueButtons) {
  control.addEventListener("click", () => chooseQueue(control.dataset.queue));
}
search.addEventListener("input", () => {
  selected = null;
  render();
});
byId("undo").addEventListener("click", () => {
  if (!undo) return;
  for (const { profile, status, saved } of undo.decisions) {
    profile.status = status;
    profile.saved = saved;
  }
  queue = undo.queue;
  selected = undo.selected;
  undo = null;
  saveProfiles();
  render(true);
});

function openReciprocalProfiles() {
  return activeProfiles().filter((profile) => isOpen(profile) && profile.followsBack === true);
}

byId("keep-mutual").addEventListener("click", () => {
  const count = openReciprocalProfiles().length;
  byId("mutual-message").textContent = "FollowAnon markiert " + count + " offene Abos als behalten und nimmt sie aus der Prüfliste. Deine Instagram-Abos bleiben dabei bestehen.";
  mutualDialog.showModal();
});
byId("mutual-form").addEventListener("submit", (event) => {
  if (event.submitter?.value !== "save") return;
  event.preventDefault();
  mutualDialog.close();
  decide(openReciprocalProfiles(), "kept");
});

editForm.addEventListener("submit", (event) => {
  if (event.submitter?.value !== "save" || !editing) return;
  event.preventDefault();
  editing.displayName = editForm.elements.displayName.value.trim();
  editing.bio = editForm.elements.bio.value.trim();
  editing.links = editForm.elements.links.value.split(/\r?\n/).map((link) => link.trim()).filter(Boolean);
  dialog.close();
  saveProfiles();
  render(true);
});
dialog.addEventListener("close", () => { editing = null; });

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      dialog.open || mutualDialog.open || (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]"))) return;
  if (!["1", "2", "3", "4"].includes(event.key)) return;
  const control = byId("active-profile").querySelector('[data-key="' + event.key + '"]');
  if (control) {
    event.preventDefault();
    control.click();
  }
});

byId("export").addEventListener("click", () => {
  const data = { profiles: activeProfiles().map((profile) => ({ ...profile, score: scoreProfile(profile) })) };
  const file = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = element("a");
  link.href = url;
  link.download = demo ? "followanon-demo.json" : "followanon.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

const restoreInput = byId("restore-file");
byId("restore").addEventListener("click", () => restoreInput.click());
restoreInput.addEventListener("change", async () => {
  const [file] = restoreInput.files;
  restoreInput.value = "";
  if (!file) return;
  try {
    const data = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
    if (!Array.isArray(data?.profiles)) throw new Error("Wähle eine FollowAnon-Sicherung aus.");
    const merged = new Map(profiles.map((profile) => [profile.username, profile]));
    for (const profile of parseFollowing(data)) {
      const existing = merged.get(profile.username);
      const next = { ...existing, ...profile };
      if (profile.saved === false && !profile.status && statusOf(existing ?? {}) === "saved") delete next.status;
      merged.set(profile.username, next);
    }
    profiles = [...merged.values()];
    demo = null;
    notify("JSON-Sicherung geladen.");
    saveProfiles();
    startReview();
    if (profiles.length) byId("queue-title").focus();
  } catch (error) {
    notify("Sicherung konnte nicht geladen werden. " + error.message, true);
  }
});

startReview();
