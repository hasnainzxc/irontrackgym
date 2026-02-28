import express from "express";

const app = express();
app.use(express.json());

// Clean up the repo name
let GITHUB_REPO = process.env.GITHUB_REPO || "";
if (GITHUB_REPO.includes("github.com/")) {
  GITHUB_REPO = GITHUB_REPO.split("github.com/")[1].replace(/\/$/, "");
}

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const BRANCH = "main";

async function githubRequest(endpoint: string, method = "GET", body?: any) {
  if (!GITHUB_REPO || !GITHUB_TOKEN) {
    throw new Error("Missing GITHUB_REPO or GITHUB_TOKEN.");
  }

  const separator = endpoint.includes('?') ? '&' : '?';
  const url = `https://api.github.com/repos/${GITHUB_REPO}/contents/${endpoint}${method === "GET" ? separator + "t=" + Date.now() : ""}`;
  
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: "application/vnd.github.v3+json",
      "Content-Type": "application/json",
      "User-Agent": "Vercel-Serverless-Function"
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
  const date = dateStr ? new Date(dateStr) : new Date();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[date.getMonth()]}-${date.getFullYear()}.md`;
};

// --- Helper: Fetch All Users ---
async function fetchAllUsers() {
  const response = await githubRequest("data/users");
  if (response.status === 404) return [];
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
  return allUsers;
}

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

app.get("/api/users", async (req, res) => {
  try {
    const users = await fetchAllUsers();
    res.json(users);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create/Update/Delete User Helper
async function syncUsersToGithub(users: any[], message: string, retryCount = 0): Promise<void> {
  // Re-group by month
  const grouped: { [key: string]: any[] } = {};
  users.forEach(u => {
    const fileName = `data/users/${getMonthFileName(u.lastPaymentDate)}`;
    if (!grouped[fileName]) grouped[fileName] = [];
    grouped[fileName].push(u);
  });

  for (const [fileName, monthUsers] of Object.entries(grouped)) {
    const content = monthUsers.map(u => stringifyMD(u)).join('\n');
    const base64Content = Buffer.from(content).toString('base64');

    // Get current SHA
    const checkRes = await githubRequest(fileName);
    let sha: string | undefined;
    if (checkRes.status === 200) {
      const fileData = await checkRes.json();
      sha = fileData.sha;
    }

    const putRes = await githubRequest(fileName, "PUT", {
      message,
      content: base64Content,
      sha,
      branch: BRANCH
    });

    if (putRes.status === 409 && retryCount < 3) {
      await new Promise(r => setTimeout(r, 1000));
      const latestUsers = await fetchAllUsers();
      // Need to re-apply the change to latest data if we were updating
      // For simplicity in this app, we'll just retry the whole sync
      return syncUsersToGithub(users, message, retryCount + 1);
    }
    
    if (!putRes.ok) {
      const err = await putRes.json();
      throw new Error(`Sync failed: ${err.message}`);
    }
  }
}

app.post("/api/users", async (req, res) => {
  try {
    const users = await fetchAllUsers();
    const newUser = {
      id: Date.now().toString(),
      ...req.body,
      createdAt: new Date().toISOString(),
    };
    users.push(newUser);
    await syncUsersToGithub(users, `Add user: ${newUser.name}`);
    res.status(201).json(newUser);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/users/:id", async (req, res) => {
  try {
    const users = await fetchAllUsers();
    const index = users.findIndex(u => u.id === req.params.id);
    if (index !== -1) {
      users[index] = { ...users[index], ...req.body, updatedAt: new Date().toISOString() };
      await syncUsersToGithub(users, `Update user: ${users[index].name}`);
      res.json(users[index]);
    } else {
      res.status(404).json({ error: "User not found" });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/users/:id", async (req, res) => {
  try {
    let users = await fetchAllUsers();
    const userToDelete = users.find(u => u.id === req.params.id);
    if (userToDelete) {
      // Logic for deletion in GitHub: We have to overwrite the file without that user
      // If a file becomes empty, GitHub doesn't like empty files via content API easily, 
      // but we'll just filter it out from the list.
      users = users.filter(u => u.id !== req.params.id);
      
      // If the file for that user's month is now empty, we'd ideally delete the file.
      // But for now, we'll just sync the remaining users.
      await syncUsersToGithub(users, `Delete user: ${userToDelete.name}`);
      res.status(204).send();
    } else {
      res.status(404).json({ error: "User not found" });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/search", async (req, res) => {
  try {
    const { name, phone } = req.query;
    const users = await fetchAllUsers();
    const user = users.find((u: any) => 
      u.name?.toLowerCase() === (name as string)?.toLowerCase() && 
      u.phone === phone
    );
    if (user) return res.json(user);
    res.status(404).json({ error: "User not found" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/stats", async (req, res) => {
  try {
    const users = await fetchAllUsers();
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
