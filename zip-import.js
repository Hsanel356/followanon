(() => {
  "use strict";

  const endSignature = 0x06054b50;
  const directorySignature = 0x02014b50;
  const localSignature = 0x04034b50;
  const maximumEntrySize = 32 * 1024 * 1024;
  const maximumCombinedSize = 80 * 1024 * 1024;
  const invalidZip = "Die ZIP-Datei ist beschädigt oder unvollständig.";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const pathDecoder = new TextDecoder();
  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
    }
    return value;
  });

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
    return (crc ^ 0xffffffff) >>> 0;
  }

  async function readView(file, offset, length) {
    if (offset < 0 || length < 0 || offset + length > file.size) throw new Error(invalidZip);
    return new DataView(await file.slice(offset, offset + length).arrayBuffer());
  }

  async function readDirectory(file) {
    const tailOffset = Math.max(0, file.size - (22 + 65535));
    const tail = await readView(file, tailOffset, file.size - tailOffset);
    let end = tail.byteLength - 22;
    while (end >= 0) {
      if (tail.getUint32(end, true) === endSignature && tail.getUint16(end + 20, true) === tail.byteLength - end - 22) break;
      end -= 1;
    }
    if (end < 0) throw new Error(invalidZip);

    const count = tail.getUint16(end + 10, true);
    const size = tail.getUint32(end + 12, true);
    const offset = tail.getUint32(end + 16, true);
    if (tail.getUint16(end + 4, true) || tail.getUint16(end + 6, true) || tail.getUint16(end + 8, true) !== count) {
      throw new Error("Aufgeteilte ZIP-Archive werden nicht unterstützt. Wähle den einzelnen Instagram-Export für deine Verbindungen.");
    }
    if (count === 0xffff || size === 0xffffffff || offset === 0xffffffff || size > maximumEntrySize) {
      throw new Error("Dieses ZIP-Archiv ist zu groß. Exportiere bei Instagram nur „Follower und Gefolgte“.");
    }
    if (offset + size !== tailOffset + end) throw new Error(invalidZip);

    const directory = await readView(file, offset, size);
    const entries = [];
    let position = 0;

    for (let index = 0; index < count; index += 1) {
      if (position + 46 > size || directory.getUint32(position, true) !== directorySignature) throw new Error(invalidZip);
      const nameLength = directory.getUint16(position + 28, true);
      const entryEnd = position + 46 + nameLength + directory.getUint16(position + 30, true) + directory.getUint16(position + 32, true);
      if (entryEnd > size) throw new Error(invalidZip);

      const nameBytes = new Uint8Array(directory.buffer, position + 46, nameLength);
      entries.push({
        name: pathDecoder.decode(nameBytes),
        flags: directory.getUint16(position + 8, true),
        method: directory.getUint16(position + 10, true),
        checksum: directory.getUint32(position + 16, true),
        compressedSize: directory.getUint32(position + 20, true),
        size: directory.getUint32(position + 24, true),
        disk: directory.getUint16(position + 34, true),
        offset: directory.getUint32(position + 42, true)
      });
      position = entryEnd;
    }
    if (position !== size) throw new Error(invalidZip);
    return { entries, offset };
  }

  function selectLists(entries) {
    const groups = new Map();
    for (const entry of entries) {
      const path = entry.name.replaceAll("\\", "/").replace(/^(?:\.\/)+/, "");
      const segments = path.split("/");
      if (segments.some((segment) => !segment || segment === "." || segment === "..")) continue;

      const filename = segments.pop();
      const match = /^(following|followers)(?:_(\d+))?\.(json|html)$/i.exec(filename);
      if (!match || (segments.length && !/^followers[_-]and[_-]following$/i.test(segments.at(-1)))) continue;

      const folder = segments.join("/");
      const group = groups.get(folder) ?? { json: { following: [], followers: [] }, html: { following: [], followers: [] } };
      const format = match[3].toLowerCase();
      const kind = match[1].toLowerCase();
      group[format][kind].push({ ...entry, filename, part: match[2] ? Number(match[2]) : 0 });
      groups.set(folder, group);
    }

    const candidates = [...groups].flatMap(([folder, group]) => {
      if (group.json.following.length) return [{ folder, format: "json", ...group.json }];
      if (group.html.following.length) return [{ folder, format: "html", ...group.html }];
      return [];
    });
    const exportFolders = candidates.filter((candidate) => candidate.folder);
    const selected = exportFolders.length ? exportFolders : candidates;
    if (!selected.length) {
      throw new Error("Im ZIP fehlt die Gefolgt-Liste. Wähle beim Instagram-Export „Follower und Gefolgte“ aus.");
    }
    if (selected.length > 1) {
      throw new Error("Das ZIP enthält mehrere Gefolgt-Listen in verschiedenen Ordnern. Wähle einen Export für ein einzelnes Profil.");
    }

    const lists = selected[0];
    for (const parts of [lists.following, lists.followers]) {
      if (new Set(parts.map((entry) => entry.part)).size !== parts.length) {
        throw new Error("Das ZIP enthält doppelte Teile einer Instagram-Liste.");
      }
      parts.sort((first, second) => first.part - second.part);
      const firstPart = parts[0]?.part ?? 0;
      if (firstPart > 1 || parts.some((entry, index) => entry.part !== firstPart + index)) {
        throw new Error("Im ZIP fehlen Teile einer Instagram-Liste. Erstelle einen neuen vollständigen Export.");
      }
    }
    const members = [...lists.following, ...lists.followers];
    if (members.some((entry) => entry.size > maximumEntrySize || entry.compressedSize > maximumEntrySize) ||
        members.reduce((total, entry) => total + entry.size, 0) > maximumCombinedSize) {
      throw new Error("Die Instagram-Listen in diesem ZIP sind zu groß.");
    }
    return lists;
  }

  async function inflate(data, size) {
    let decompressor;
    try {
      decompressor = new DecompressionStream("deflate-raw");
    } catch {
      throw new Error("Dieser Browser kann das ZIP nicht entpacken. Öffne FollowAnon in einem aktuellen Browser und wähle dieselbe ZIP erneut aus.");
    }

    const reader = data.stream().pipeThrough(decompressor).getReader();
    const result = new Uint8Array(size);
    let offset = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (offset + value.length > size) {
          await reader.cancel();
          throw new Error(invalidZip);
        }
        result.set(value, offset);
        offset += value.length;
      }
    } catch {
      throw new Error(invalidZip);
    } finally {
      reader.releaseLock();
    }
    if (offset !== size) throw new Error(invalidZip);
    return result;
  }

  async function readEntry(file, entry, directoryOffset) {
    if ((entry.flags & 0x2041) || entry.disk || ![0, 8].includes(entry.method)) {
      throw new Error("Die Instagram-Listen im ZIP sind verschlüsselt oder verwenden eine nicht unterstützte Komprimierung.");
    }
    const header = await readView(file, entry.offset, 30);
    if (header.getUint32(0, true) !== localSignature || header.getUint16(6, true) !== entry.flags || header.getUint16(8, true) !== entry.method) {
      throw new Error(invalidZip);
    }
    const nameLength = header.getUint16(26, true);
    const start = entry.offset + 30 + nameLength + header.getUint16(28, true);
    const end = start + entry.compressedSize;
    if (end > directoryOffset || (entry.method === 0 && entry.compressedSize !== entry.size)) throw new Error(invalidZip);

    const name = pathDecoder.decode(await readView(file, entry.offset + 30, nameLength));
    if (name !== entry.name) throw new Error(invalidZip);

    const data = file.slice(start, end);
    const bytes = entry.method === 0 ? new Uint8Array(await data.arrayBuffer()) : await inflate(data, entry.size);
    if (crc32(bytes) !== entry.checksum) throw new Error(invalidZip);
    return bytes;
  }

  function readHtmlProfiles(source) {
    // Template contents remain inert, including images and other remote resources.
    const template = document.createElement("template");
    template.innerHTML = source;
    const handles = new Set();
    for (const anchor of template.content.querySelectorAll("a[href]")) {
      let url;
      try {
        url = new URL(anchor.getAttribute("href"));
      } catch {
        continue;
      }
      if (url.protocol !== "https:" || !["instagram.com", "www.instagram.com"].includes(url.hostname) || url.username || url.password || url.port) continue;
      const match = /^\/(?:_u\/)?([a-z0-9._]{1,30})\/?$/i.exec(url.pathname);
      if (match) handles.add(match[1].toLowerCase());
    }
    if (!handles.size && !/<(?:!doctype\s+html|html\b)/i.test(source)) throw new Error("Ungültiger HTML-Export");
    return [...handles];
  }

  async function readList(file, entry, directoryOffset, format) {
    const bytes = await readEntry(file, entry, directoryOffset);
    try {
      const source = decoder.decode(bytes);
      return format === "json" ? JSON.parse(source) : readHtmlProfiles(source);
    } catch {
      throw new Error(`„${entry.filename}“ konnte nicht gelesen werden. Erstelle einen neuen Instagram-Export im JSON-Format.`);
    }
  }

  function mergeFollowing(parts) {
    if (parts.length === 1) return parts[0];

    const profiles = [];
    for (const part of parts) {
      const rows = Array.isArray(part) ? part : part?.relationships_following ?? part?.following ?? part?.profiles;
      if (!Array.isArray(rows)) throw new Error("Ein Teil der Gefolgt-Liste hat ein unbekanntes Format.");
      for (const row of rows) profiles.push(row);
    }
    return profiles;
  }

  async function readInstagramExport(file) {
    const directory = await readDirectory(file);
    const lists = selectLists(directory.entries);
    const followingParts = [];
    const followers = [];
    for (const entry of lists.following) followingParts.push(await readList(file, entry, directory.offset, lists.format));
    for (const entry of lists.followers) followers.push(await readList(file, entry, directory.offset, lists.format));
    return { following: mergeFollowing(followingParts), followers };
  }

  window.FollowAnonZip = { readInstagramExport };
})();
