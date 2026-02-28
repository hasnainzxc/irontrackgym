import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
app.use(express.json());

// Helper for relative paths in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. DATA_DIR: The "frozen" data from your repo (ready-only in Vercel)
// 2. USERS_DIR: The temporary storage (writable but ephemeral)
const REPO_DATA_DIR = path.join(process.cwd(), "data", "users");
const TMP_USERS_DIR = "/tmp/users";

// Ensure tmp directory exists
try {
  if (!fs.existsSync(TMP_USERS_DIR)) {
    fs.mkdirSync(TMP_USERS_DIR, { recursive: true });
  }
} catch (e) {
  console.error("Directory creation failed:", e);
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

// --- Storage Logic ---

const getAllUsers = () => {
  let allUsers: any[] = [];
  
  // 1. Read from Repo (dummy data/committed data)
  if (fs.existsSync(REPO_DATA_DIR)) {
    const repoFiles = fs.readdirSync(REPO_DATA_DIR).filter(f => f.endsWith('.md'));
    for (const file of repoFiles) {
      const content = fs.readFileSync(path.join(REPO_DATA_DIR, file), 'utf-8');
      allUsers = [...allUsers, ...parseMD(content)];
    }
  }

  // 2. Read from Tmp (new data added since server started)
  if (fs.existsSync(TMP_USERS_DIR)) {
    const tmpFiles = fs.readdirSync(TMP_USERS_DIR).filter(f => f.endsWith('.md'));
    for (const file of tmpFiles) {
      const content = fs.readFileSync(path.join(TMP_USERS_DIR, file), 'utf-8');
      const tmpUsers = parseMD(content);
      // Filter out duplicates if they exist (prefer tmp over repo)
      tmpUsers.forEach(tu => {
        const index = allUsers.findIndex(au => au.id === tu.id);
        if (index !== -1) allUsers[index] = tu;
        else allUsers.push(tu);
      });
    }
  }
  
  return allUsers;
};

// --- API Routes ---

app.post("/api/login", (req, res) => {
  try {
    const { username, password } = req.body;
    const adminUser = process.env.ADMIN_USERNAME || "admin";
    const adminPass = process.env.ADMIN_PASSWORD || "password123";

    if (username === adminUser.trim() && password === adminPass.trim()) {
      return res.json({ success: true, token: "fake-jwt-token" });
    }
    return res.status(401).json({ error: "Invalid credentials" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/admin/reset", (req, res) => {
  try {
    const { resetCode, newPassword } = req.body;
    const actualResetCode = process.env.RESET_CODE || "GYM1234";

    if (resetCode === actualResetCode.trim()) {
      return res.json({ success: true, message: "Code valid. Please update password in Vercel Dashboard." });
    }
    return res.status(401).json({ error: "Invalid reset code" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/admin/update", (req, res) => {
  res.json({ success: true, message: "On Vercel, please update credentials in Project Settings > Environment Variables." });
});

app.get("/api/health", (req, res) => {
  res.json({ 
    status: "ok", 
    repoDir: REPO_DATA_DIR,
    tmpDir: TMP_USERS_DIR,
    envConfigured: !!process.env.ADMIN_USERNAME
  });
});

app.get("/api/users", (req, res) => {
  try {
    res.json(getAllUsers());
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/users", (req, res) => {
  try {
    const newUser = {
      id: Date.now().toString(),
      ...req.body,
      createdAt: new Date().toISOString(),
    };
    
    const fileName = getMonthFileName(newUser.lastPaymentDate);
    const filePath = path.join(TMP_USERS_DIR, fileName);
    fs.appendFileSync(filePath, stringifyMD(newUser));
    
    res.status(201).json(newUser);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/search", (req, res) => {
  try {
    const { name, phone } = req.query;
    const users = getAllUsers();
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

app.get("/api/stats", (req, res) => {
  try {
    const users = getAllUsers();
    const now = new Date();
    
    let monthlyRevenue = 0;
    let yearlyRevenue = 0;
    let outstanding = 0;

    users.forEach((user: any) => {
      const fee = parseFloat(user.monthlyFee || 0);
      const lastPaid = new Date(user.lastPaymentDate);
      const expiry = new Date(user.subscriptionExpiry);
      
      if (expiry > now) {
        monthlyRevenue += fee;
      } else {
        outstanding += fee;
      }

      if (lastPaid.getFullYear() === now.getFullYear()) {
        yearlyRevenue += parseFloat(user.totalPaid || 0);
      }
    });

    res.json({ monthlyRevenue, yearlyRevenue, outstanding });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.all("/api/*", (req, res) => {
  res.status(404).json({ error: `Route ${req.url} not found` });
});

export default app;
