import express from "express";
import path from "path";

const app = express();
app.use(express.json());

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GITHUB_REPO = process.env.GITHUB_REPO; // e.g., "hasnainzxc/irontrackgym"
const BRANCH = "main";

// Helper to interact with GitHub API
async function githubRequest(endpoint: string, method = "GET", body?: any) {
  const url = `https://api.github.com/repos/${GITHUB_REPO}/contents/${endpoint}`;
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: "application/vnd.github.v3+json",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok && response.status !== 404) {
    const error = await response.json();
    throw new Error(`GitHub API Error: ${error.message}`);
  }
  return response;
}

// Helper to parse the .md files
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

// --- API Routes ---

app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  const adminUser = process.env.ADMIN_USERNAME || "admin";
  const adminPass = process.env.ADMIN_PASSWORD || "password123";
  if (username === adminUser.trim() && password === adminPass.trim()) {
    return res.json({ success: true, token: "fake-jwt-token" });
  }
  return res.status(401).json({ error: "Invalid credentials" });
});

app.get("/api/users", async (req, res) => {
  try {
    const response = await githubRequest("data/users");
    if (response.status === 404) return res.json([]);
    
    const files = await response.json();
    let allUsers: any[] = [];

    for (const file of files) {
      if (file.name.endsWith(".md")) {
        const fileRes = await fetch(file.download_url);
        const content = await fileRes.text();
        allUsers = [...allUsers, ...parseMD(content)];
      }
    }
    res.json(allUsers);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/users", async (req, res) => {
  try {
    const newUser = {
      id: Date.now().toString(),
      ...req.body,
      createdAt: new Date().toISOString(),
    };

    const fileName = `data/users/${getMonthFileName(newUser.lastPaymentDate)}`;
    
    // 1. Check if file exists to get its SHA (required for updates)
    const checkRes = await githubRequest(fileName);
    let sha: string | undefined;
    let existingContent = "";

    if (checkRes.status === 200) {
      const fileData = await checkRes.json();
      sha = fileData.sha;
      existingContent = Buffer.from(fileData.content, 'base64').toString('utf-8');
    }

    // 2. Append new user to content
    const updatedContent = existingContent + "\n" + stringifyMD(newUser);
    const base64Content = Buffer.from(updatedContent).toString('base64');

    // 3. Push to GitHub
    await githubRequest(fileName, "PUT", {
      message: `Add user: ${newUser.name}`,
      content: base64Content,
      sha,
      branch: BRANCH
    });

    res.status(201).json(newUser);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/search", async (req, res) => {
  try {
    const { name, phone } = req.query;
    const response = await githubRequest("data/users");
    if (response.status === 404) return res.status(404).json({ error: "No users" });
    
    const files = await response.json();
    for (const file of files) {
      const fileRes = await fetch(file.download_url);
      const content = await fileRes.text();
      const users = parseMD(content);
      const user = users.find((u: any) => 
        u.name?.toLowerCase() === (name as string)?.toLowerCase() && 
        u.phone === phone
      );
      if (user) return res.json(user);
    }
    res.status(404).json({ error: "User not found" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/stats", async (req, res) => {
  try {
    const usersRes = await fetch(`${req.protocol}://${req.get('host')}/api/users`);
    const users = await usersRes.json();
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

export default app;
