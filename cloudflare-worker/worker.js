// =========================================================================
// RishtaSetu — Free GitHub Backend Bridge (Cloudflare Worker)
// =========================================================================
// This server-side worker safely stores your GITHUB_TOKEN as an encrypted
// Cloudflare secret so visitors can submit profiles to GitHub WITHOUT
// exposing your token in frontend HTML/JavaScript!
//
// Required Environment Variables (Cloudflare -> Settings -> Variables):
//   GITHUB_TOKEN   = Fine-grained PAT (Contents: Read & Write on your repo)
//   GITHUB_REPO    = "kl733993-cmyk/rishtasetu"
//   GITHUB_BRANCH  = "main"
//   GITHUB_PATH    = "data/profiles.json"
//   ALLOWED_ORIGIN = "https://kl733993-cmyk.github.io"  (or "*" for testing)
// =========================================================================

function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json; charset=utf-8"
  };
}

function b64EncodeUnicode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64DecodeUnicode(b64) {
  const bin = atob(b64.replace(/\s/g, ""));
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function readProfilesFile(env) {
  const branch = env.GITHUB_BRANCH || "main";
  const path = env.GITHUB_PATH || "data/profiles.json";
  const url = `https://api.github.com/repos/${env.GITHUB_REPO}/contents/${path}?ref=${branch}`;
  const res = await fetch(url, {
    headers: {
      "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
      "Accept": "application/vnd.github+json",
      "User-Agent": "RishtaSetu-Worker/1.0"
    }
  });
  if (!res.ok) throw new Error(`GitHub GET failed (${res.status})`);
  const data = await res.json();
  const json = JSON.parse(b64DecodeUnicode(data.content));
  return { sha: data.sha, data: json };
}

function sanitizeProfile(body, nextNum) {
  const clean = (v, max = 160) => String(v || "").trim().slice(0, max);
  const age = Number(body.age);
  if (!clean(body.name, 80) || !Number.isFinite(age) || age < 18 || age > 80) {
    throw new Error("Valid name and age (18–80) are required.");
  }
  const photo = typeof body.photo === "string" && body.photo.startsWith("data:image/jpeg;base64,") && body.photo.length < 180000
    ? body.photo
    : "";
  return {
    id: `RS-${nextNum}`,
    name: clean(body.name, 80),
    gender: body.gender === "Male" ? "Male" : "Female",
    age,
    height: clean(body.height, 20) || "5'5\"",
    religion: clean(body.religion, 40) || "Other",
    motherTongue: clean(body.motherTongue, 40) || "Other",
    maritalStatus: clean(body.maritalStatus, 40) || "Never Married",
    city: clean(body.city, 80),
    education: clean(body.education, 100),
    profession: clean(body.profession, 100),
    income: clean(body.income, 50) || "Not shared",
    familyType: clean(body.familyType, 40) || "Nuclear Family",
    about: clean(body.about, 500),
    preferences: clean(body.preferences, 400),
    photo,
    verified: false,
    featured: true,
    accent: body.gender === "Male" ? "#1f4e5f" : "#8b263e",
    createdAt: new Date().toISOString().slice(0, 10)
  };
}

export default {
  async fetch(request, env) {
    const headers = corsHeaders(env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });

    try {
      const url = new URL(request.url);

      // GET /profiles -> Live public list from GitHub data/profiles.json
      if (request.method === "GET" && (url.pathname === "/profiles" || url.pathname === "/")) {
        const { data } = await readProfilesFile(env);
        return new Response(JSON.stringify(data), { status: 200, headers });
      }

      // POST /profiles -> Validate & commit a new user profile to GitHub
      if (request.method === "POST" && url.pathname === "/profiles") {
        const body = await request.json();
        const { sha, data } = await readProfilesFile(env);
        const list = Array.isArray(data.profiles) ? data.profiles : [];
        const newProfile = sanitizeProfile(body, 1001 + list.length);
        list.unshift(newProfile);

        const updated = {
          brand: data.brand || "RishtaSetu",
          updatedAt: new Date().toISOString(),
          profiles: list
        };

        const path = env.GITHUB_PATH || "data/profiles.json";
        const branch = env.GITHUB_BRANCH || "main";
        const putRes = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/contents/${path}`, {
          method: "PUT",
          headers: {
            "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
            "Accept": "application/vnd.github+json",
            "Content-Type": "application/json",
            "User-Agent": "RishtaSetu-Worker/1.0"
          },
          body: JSON.stringify({
            message: `Add profile ${newProfile.id} (${newProfile.name})`,
            content: b64EncodeUnicode(JSON.stringify(updated, null, 2)),
            sha,
            branch
          })
        });
        if (!putRes.ok) throw new Error(`GitHub PUT failed (${putRes.status})`);

        return new Response(JSON.stringify({ ok: true, profile: newProfile, total: list.length }), { status: 201, headers });
      }

      return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), { status: 400, headers });
    }
  }
};
