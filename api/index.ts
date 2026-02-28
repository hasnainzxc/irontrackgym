import express from "express";

const app = express();
app.use(express.json());

// Clean up the repo name
let GITHUB_REPO = (process.env.GITHUB_REPO || "").trim();
if (GITHUB_REPO.includes("github.com/")) {
  GITHUB_REPO = GITHUB_REPO.split("github.com/")[1].replace(/\/$/, "");
}

const GITHUB_TOKEN = (process.env.GITHUB_TOKEN || "").trim();
const BRANCH = "main";

async function githubRequest(endpoint: string, method = "GET", body?: any) {
  if (!GITHUB_REPO || !GITHUB_TOKEN) {
    throw new Error("Missing GITHUB_REPO or GITHUB_TOKEN.");
  }

  const separator = endpoint.includes('?') ? '&' : '?';
  const url = `https://api.github.com/repos/${GITHUB_REPO}/contents/${endpoint}${method === "GET" ? separator + "cache_bust=" + Date.now() : ""}`;
  
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: "application/vnd.github.v3+json",
      "Content-Type": "application/json",
      "User-Agent": "Vercel-Gym-Manager"
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  return response;
}

const parseMD = (content: string) => {
  const users: any[] = [];
  const blocks = content.split(/---/).filter(b => b.trim().length > 0);
  for (const block of blocks) {
    const lines = block.trim().split('\n');
    const data: any = {};
    let hasData = false;
    lines.forEach(line => {
      const colonIndex = line.indexOf(':');
      if (colonIndex !== -1) {
        const key = line.substring(0, colonIndex).trim();
        const value = line.substring(colonIndex + 1).trim();
        if (key) {
          data[key] = value;
          hasData = true;
        }
      }
    });
    if (hasData) users.push(data);
  }
  return users;
};

const stringifyMD = (data: any) => {
  let md = '---\n';
  for (const [key, value] of Object.entries(data)) {
    md += `${key}: ${value}\n`;
  }
  md += '---\n';
  return md;
};

const getMonthFileName = (dateStr?: string) => {
  const date = (dateStr && !isNaN(Date.parse(dateStr))) ? new Date(dateStr) : new Date();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[date.getMonth()]}-${date.getFullYear()}.md`;
};

// --- API Routes ---

app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  const adminUser = (process.env.ADMIN_USERNAME || "admin").trim();
  const adminPass = (process.env.ADMIN_PASSWORD || "password123").trim();
  if (username === adminUser && password === adminPass) {
    return res.json({ success: true, token: "fake-jwt-token" });
  }
  return res.status(401).json({ error: "Invalid credentials" });
});

// GET /api/users: Fetches everything
app.get("/api/users", async (req, res) => {
  try {
    const response = await githubRequest("data/users");
    if (response.status === 404) return res.json([]);
    if (!response.ok) throw new Error(`GitHub GET failed: ${response.status}`);
    
    const files = await response.json();
    let allUsers: any[] = [];

    for (const file of files) {
      if (file.name.endsWith(".md") && file.type === "file") {
        const fileRes = await fetch(file.download_url + "?t=" + Date.now());
        const content = await fileRes.text();
        allUsers = [...allUsers, ...parseMD(content)];
      }
    }
    res.json(allUsers);
  } catch (error: any) {
    console.error("GET Users Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Surgical Update Helper
async function updateFileSurgically(fileName: string, modifyFn: (users: any[]) => any[], retryCount = 0): Promise<any> {
  const fullPath = `data/users/${fileName}`;
  const checkRes = await githubRequest(fullPath);
  
  let sha: string | undefined;
  let currentUsers: any[] = [];

  if (checkRes.status === 200) {
    const fileData = await checkRes.json();
    sha = fileData.sha;
    const content = Buffer.from(fileData.content, 'base64').toString('utf-8');
    currentUsers = parseMD(content);
  }

  const updatedUsers = modifyFn(currentUsers);
  const updatedContent = updatedUsers.map(u => stringifyMD(u)).join('\n');
  const base64Content = Buffer.from(updatedContent).toString('base64');

  const putRes = await githubRequest(fullPath, "PUT", {
    message: `Surgical update to ${fileName}`,
    content: base64Content,
    sha,
    branch: BRANCH
  });

  if (putRes.status === 409 && retryCount < 3) {
    await new Promise(r => setTimeout(r, 1000));
    return updateFileSurgically(fileName, modifyFn, retryCount + 1);
  }

  if (!putRes.ok) {
    const err = await putRes.json();
    throw new Error(`GitHub PUT failed: ${err.message}`);
  }

  return updatedUsers;
}

app.post("/api/users", async (req, res) => {
  try {
    const newUser = {
      id: Date.now().toString(),
      ...req.body,
      createdAt: new Date().toISOString(),
    };
    const fileName = getMonthFileName(newUser.lastPaymentDate);
    await updateFileSurgically(fileName, (users) => [...users, newUser]);
    res.status(201).json(newUser);
  } catch (error: any) {
    console.error("POST User Error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/users/:id", async (req, res) => {
  try {
    const updatedData = req.body;
    const fileName = getMonthFileName(updatedData.lastPaymentDate);
    const result = await updateFileSurgically(fileName, (users) => {
      const index = users.findIndex(u => u.id === req.params.id);
      if (index === -1) throw new Error("User not found in this month's file");
      users[index] = { ...users[index], ...updatedData, updatedAt: new Date().toISOString() };
      return users;
    });
    res.json(result.find((u: any) => u.id === req.params.id));
  } catch (error: any) {
    console.error("PUT User Error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/users/:id", async (req, res) => {
  try {
    // Note: To delete, we unfortunately have to find which file they are in first
    // Or just try the current month and then all files if not found.
    const users = await (await fetch(`${req.protocol}://${req.get('host')}/api/users`)).json();
    const user = users.find((u: any) => u.id === req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });

    const fileName = getMonthFileName(user.lastPaymentDate);
    await updateFileSurgically(fileName, (fileUsers) => fileUsers.filter(u => u.id !== req.params.id));
    res.status(204).send();
  } catch (error: any) {
    console.error("DELETE User Error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/stats", async (req, res) => {
  try {
    const response = await fetch(`${req.protocol}://${req.get('host')}/api/users`);
    const users = await response.json();
    const now = new Date();
    let monthlyRevenue = 0, yearlyRevenue = 0, outstanding = 0;

    users.forEach((user: any) => {
      const fee = parseFloat(user.monthlyFee || 0);
      const lastPaid = new Date(user.lastPaymentDate);
      const expiry = new Date(user.subscriptionExpiry);
      if (expiry > now) monthlyRevenue += fee;
      else outstanding += fee;
      if (lastPaid.getFullYear() === now.getFullYear()) yearlyRevenue += parseFloat(user.totalPaid || 0);
    });

    res.json({ monthlyRevenue, yearlyRevenue, outstanding });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", repo: GITHUB_REPO, tokenSet: !!GITHUB_TOKEN, time: new Date().toISOString() });
});

export default app;
