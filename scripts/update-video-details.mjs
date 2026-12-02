// Collects what each video's player shows before it is played (title, channel name,
// channel picture, thumbnail) into _data/video_details.json, so the site can show the
// same preview without loading the player. It also copies each video's current title
// into the title column of _data/videos.csv. Run with Node 18 or later:
//
//   node scripts/update-video-details.mjs
//
// A video that cannot be looked up keeps its previous details, and the page falls back
// to the title in _data/videos.csv.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const csvPath = path.join(root, "_data", "videos.csv");
const outPath = path.join(root, "_data", "video_details.json");

const browserHeaders = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
};

function parseCsv(text) {
    const rows = [];
    let row = [], field = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
            if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
            else if (c === '"') quoted = false;
            else field += c;
        } else if (c === '"') quoted = true;
        else if (c === ",") { row.push(field); field = ""; }
        else if (c === "\n" || c === "\r") {
            if (c === "\r" && text[i + 1] === "\n") i++;
            row.push(field); rows.push(row); row = []; field = "";
        } else field += c;
    }
    if (field || row.length) { row.push(field); rows.push(row); }
    const [header, ...body] = rows.filter((r) => r.some((v) => v.trim()));
    return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] || "").trim()])));
}

// Mirrors the URL rules in _includes/video.html.
function identify(rawUrl) {
    let url;
    try { url = new URL(rawUrl.startsWith("//") ? "https:" + rawUrl : rawUrl); } catch { return null; }
    const host = url.hostname.toLowerCase();
    const parts = url.pathname.split("/").filter(Boolean);
    if (host === "youtu.be") return { provider: "youtube", id: parts[0] };
    if (["youtube.com", "www.youtube.com", "m.youtube.com", "www.youtube-nocookie.com"].includes(host)) {
        if (parts[0] === "watch") return { provider: "youtube", id: url.searchParams.get("v") };
        if (["embed", "shorts", "live"].includes(parts[0])) return { provider: "youtube", id: parts[1] };
    }
    if (["vimeo.com", "www.vimeo.com"].includes(host) && parts.length === 1) return { provider: "vimeo", id: parts[0] };
    if (host === "player.vimeo.com" && parts[0] === "video") return { provider: "vimeo", id: parts[1] };
    if (host === "player.bilibili.com") return { provider: "bilibili", id: url.searchParams.get("bvid") };
    if (host.endsWith("bilibili.com") && parts[0] === "video") return { provider: "bilibili", id: parts[1] };
    return null;
}

async function get(url, options = {}) {
    const response = await fetch(url, { headers: browserHeaders, ...options });
    if (!response.ok) throw new Error(`${response.status} for ${url}`);
    return response;
}

async function exists(url) {
    try { return (await fetch(url, { method: "HEAD" })).ok; } catch { return false; }
}

const https = (url) => (url || "").replace(/^\/\//, "https://").replace(/^http:\/\//, "https://");

async function youtube(id) {
    const info = await (await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + id)}`)).json();
    let avatar = "", subscribers = "";
    try {
        const page = await (await get(info.author_url)).text();
        const match = page.match(/<meta property="og:image" content="([^"]+)"/);
        if (match) avatar = match[1].replace(/=s\d+-/, "=s88-");
        const count = page.match(/"content":"([^"]*\bsubscribers?)"/);
        if (count) subscribers = count[1];
    } catch (error) {
        console.warn(`  no channel picture: ${error.message}`);
    }
    let thumbnail = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    for (const name of ["maxresdefault", "sddefault"]) {
        const candidate = `https://i.ytimg.com/vi/${id}/${name}.jpg`;
        if (await exists(candidate)) { thumbnail = candidate; break; }
    }
    return { title: info.title, channel: info.author_name, channel_url: info.author_url, avatar, subscribers, thumbnail };
}

async function vimeo(id) {
    const [info] = await (await get(`https://vimeo.com/api/v2/video/${id}.json`)).json();
    return {
        title: info.title,
        channel: info.user_name,
        channel_url: info.user_url,
        avatar: info.user_portrait_large || info.user_portrait_medium || "",
        thumbnail: (info.thumbnail_large || "").replace(/-d_\d+(x\d+)?/, "-d_1280"),
    };
}

// Bilibili's player writes counts from ten thousand up as, for example, 1.2万.
const bilibiliCount = (n) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, "")}万` : String(n || 0));

async function bilibili(id) {
    const page = await (await get(`https://www.bilibili.com/video/${id}/`)).text();
    const start = page.indexOf("window.__INITIAL_STATE__=");
    if (start < 0) throw new Error("video details not found on the page");
    const json = page.slice(start + "window.__INITIAL_STATE__=".length, page.indexOf(";(function", start));
    const video = JSON.parse(json).videoData;
    return {
        title: video.title,
        channel: video.owner.name,
        channel_url: `https://space.bilibili.com/${video.owner.mid}`,
        avatar: https(video.owner.face),
        thumbnail: https(video.pic),
        duration: video.duration,
        likes: bilibiliCount(video.stat.like),
        replies: bilibiliCount(video.stat.reply),
    };
}

const lookups = { youtube, vimeo, bilibili };
const previous = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, "utf8")) : {};
const details = {};
let failures = 0;

for (const row of parseCsv(fs.readFileSync(csvPath, "utf8"))) {
    const video = identify(row.url);
    if (!video || !video.id) continue;
    const key = `${video.provider}:${video.id}`;
    if (details[key]) continue;
    console.log(`${row.page} ${row.slot}: ${key}`);
    try {
        details[key] = await lookups[video.provider](video.id);
        details[key].title = details[key].title.replace(/\s+/g, " ").trim();
    } catch (error) {
        failures++;
        console.warn(`  could not look up ${key}: ${error.message}`);
        if (previous[key]) details[key] = previous[key];
    }
}

const sorted = Object.fromEntries(Object.keys(details).sort().map((key) => [key, details[key]]));
fs.writeFileSync(outPath, JSON.stringify(sorted, null, 2) + "\n");
console.log(`Wrote ${Object.keys(sorted).length} videos to ${path.relative(root, outPath)}${failures ? `, ${failures} lookups failed` : ""}.`);

// Keep the title column in step with each video's real title. Only that column of a
// row changes; rows that do not have the usual page,slot,title,url shape are left alone.
const quote = (text) => (/[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);
const csvText = fs.readFileSync(csvPath, "utf8");
const newline = csvText.includes("\r\n") ? "\r\n" : "\n";
let retitled = 0;
const lines = csvText.split(/\r?\n/).map((line, index) => {
    const match = index > 0 && line.match(/^([^,"]*),([^,"]*),("(?:[^"]|"")*"|[^"]*),((?:https?:)?\/\/[^,\s]+)$/);
    if (!match) return line;
    const video = identify(match[4]);
    const title = video && details[`${video.provider}:${video.id}`]?.title;
    const current = match[3].startsWith('"') ? match[3].slice(1, -1).replace(/""/g, '"') : match[3];
    if (!title || title === current) return line;
    retitled++;
    return [match[1], match[2], quote(title), match[4]].join(",");
});
if (retitled) {
    fs.writeFileSync(csvPath, lines.join(newline));
    console.log(`Updated ${retitled} titles in ${path.relative(root, csvPath)}.`);
}
