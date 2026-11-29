// Saving straight to GitHub with a personal access token (used by add.html).
// The token is kept only in this browser's storage.

const TOKEN_KEY = "foodPlanner.githubToken";

function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; }
}

function setToken(token) {
  try {
    token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

function canSaveToGitHub() {
  return !!(getToken() && githubRepo());
}

function friendlyGitHubError(status, message) {
  if (status === 401) return "GitHub didn't accept the token. It may have expired or been pasted wrong.";
  if (status === 403 || status === 404)
    return "The token can't write to this repo. Check it has access to the Food-Planner repo with Contents: Read and write.";
  if (status === 409 || status === 422) return `GitHub rejected the change (${message}). Please try again.`;
  return `GitHub error: ${message}`;
}

async function gh(path, options = {}) {
  const res = await fetch(`https://api.github.com/repos/${githubRepo()}${path}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${getToken()}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.body ? { "Content-Type": "application/json" } : {})
    }
  });
  if (!res.ok) {
    let message = String(res.status);
    try { message = (await res.json()).message || message; } catch {}
    throw new Error(friendlyGitHubError(res.status, message));
  }
  return res.json();
}

// Returns true if the token can write to the repo.
async function testGitHubConnection() {
  const repo = await gh("");
  return !!(repo.permissions && repo.permissions.push);
}

// Commit several files in ONE commit.
// files: [{ path, content }] for text, or [{ path, base64 }] for images.
async function commitFiles(files, message, branch = "main") {
  const ref = await gh(`/git/ref/heads/${branch}`);
  const parentSha = ref.object.sha;
  const parent = await gh(`/git/commits/${parentSha}`);

  const tree = [];
  for (const f of files) {
    if (f.base64) {
      const blob = await gh("/git/blobs", {
        method: "POST",
        body: JSON.stringify({ content: f.base64, encoding: "base64" })
      });
      tree.push({ path: f.path, mode: "100644", type: "blob", sha: blob.sha });
    } else {
      tree.push({ path: f.path, mode: "100644", type: "blob", content: f.content });
    }
  }

  const newTree = await gh("/git/trees", {
    method: "POST",
    body: JSON.stringify({ base_tree: parent.tree.sha, tree })
  });
  const commit = await gh("/git/commits", {
    method: "POST",
    body: JSON.stringify({ message, tree: newTree.sha, parents: [parentSha] })
  });
  await gh(`/git/refs/heads/${branch}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: commit.sha })
  });
  return commit;
}

// Resize a chosen photo and convert it to JPEG.
// Returns { base64 } for uploading (max 1600px) and { preview } (max 800px data URL) for this browser.
async function prepareImage(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That file couldn't be read as an image. Try a JPG or PNG.");
  }
  const toJpeg = (max, quality) => {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; // transparent PNGs get a white background
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  };
  const full = toJpeg(1600, 0.85);
  return { base64: full.split(",")[1], fullDataUrl: full, preview: toJpeg(800, 0.8) };
}
