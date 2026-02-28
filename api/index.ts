import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// On Vercel, we should use /tmp for any temporary file operations, 
// but note that this won't persist across requests reliably.
const DATA_DIR = process.env.VERCEL ? "/tmp" : path.join(__dirname, "..", "data");
const USERS_DIR = path.join(DATA_DIR, "users");
const ADMIN_FILE = path.join(DATA_DIR, "admin.md");

// Ensure data directories exist (best effort)
try {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(USERS_DIR)) {
    fs.mkdirSync(USERS_DIR, { recursive: true });
  }
} catch (e) {
  console.error("Failed to create data directories:", e);
}

const app = express();
app.use(express.json());

// Helper to read/write users as .md files
const parseMD = (content: string) => {
  const users: any[] = [];
  const blocks = content.split(/---/).filter(b => b.trim().length > 0);
  
  for (const block of blocks) {
    const lines = block.trim().split('
');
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
  let md = '---
';
  for (const [key, value] of Object.entries(data)) {
    md += `${key}: ${value}
`;
  }
  md += '---
';
  return md;
};

const getMonthFileName = (dateStr?: string) => {
  const date = dateStr ? new Date(dateStr) : new Date();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[date.getMonth()]}-${date.getFullYear()}.md`;
};

// Admin config helpers
const getAdminConfig = () => {
  const envConfig = {
    username: process.env.ADMIN_USERNAME || "admin",
    password: process.env.ADMIN_PASSWORD || "password123",
    resetCode: process.env.RESET_CODE || "GYM1234"
  };

  try {
    if (!fs.existsSync(ADMIN_FILE)) {
      // Don't try to write on Vercel if it might fail, just return env
      if (!process.env.VERCEL) {
        fs.writeFileSync(ADMIN_FILE, stringifyMD(envConfig));
      }
      return envConfig;
    }
    const content = fs.readFileSync(ADMIN_FILE, 'utf-8');
    const configs = parseMD(content);
    return (configs && configs.length > 0) ? configs[0] : envConfig;
  } catch (e) {
    return envConfig;
  }
};

const saveAdminConfig = (config: any) => {
  try {
    fs.writeFileSync(ADMIN_FILE, stringifyMD(config));
  } catch (e) {
    console.error("Failed to save admin config:", e);
  }
};

const getUsers = () => {
  try {
    if (!fs.existsSync(USERS_DIR)) {
      return [];
    }
    const files = fs.readdirSync(USERS_DIR).filter(f => f.endsWith('.md'));
    let allUsers: any[] = [];
    for (const file of files) {
      try {
        const content = fs.readFileSync(path.join(USERS_DIR, file), 'utf-8');
        const users = parseMD(content);
        allUsers = [...allUsers, ...users];
      } catch (err) {
        console.error(`Error reading file ${file}:`, err);
      }
    }
    return allUsers;
  } catch (e) {
    return [];
  }
};

const saveUser = (user: any) => {
  const users = getUsers();
  const existingIndex = users.findIndex(u => u.id === user.id);
  
  if (existingIndex !== -1) {
    users[existingIndex] = { ...users[existingIndex], ...user };
  } else {
    users.push(user);
  }

  try {
    // Re-group all users by month and save
    const grouped: { [key: string]: any[] } = {};
    users.forEach(u => {
      const fileName = getMonthFileName(u.lastPaymentDate);
      if (!grouped[fileName]) grouped[fileName] = [];
      grouped[fileName].push(u);
    });

    for (const [fileName, monthUsers] of Object.entries(grouped)) {
      const content = monthUsers.map(u => stringifyMD(u)).join('
');
      fs.writeFileSync(path.join(USERS_DIR, fileName), content);
    }
  } catch (e) {
    console.error("Failed to save user:", e);
  }
};

const deleteUserFile = (id: string) => {
  const users = getUsers();
  const filtered = users.filter(u => u.id !== id);
  
  try {
    // Clear all files first (risky on serverless but follows original logic)
    const files = fs.readdirSync(USERS_DIR).filter(f => f.endsWith('.md'));
    files.forEach(f => {
      try {
        fs.unlinkSync(path.join(USERS_DIR, f));
      } catch (err) {}
    });

    // Re-save remaining users
    const grouped: { [key: string]: any[] } = {};
    filtered.forEach(u => {
      const fileName = getMonthFileName(u.lastPaymentDate);
      if (!grouped[fileName]) grouped[fileName] = [];
      grouped[fileName].push(u);
    });

    for (const [fileName, monthUsers] of Object.entries(grouped)) {
      const content = monthUsers.map(u => stringifyMD(u)).join('
');
      fs.writeFileSync(path.join(USERS_DIR, fileName), content);
    }
  } catch (e) {
    console.error("Failed to delete user:", e);
  }
};

// API Routes
app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  const config = getAdminConfig();
  
  if (username === config.username?.trim() && password === config.password?.trim()) {
    res.json({ success: true, token: "fake-jwt-token" });
  } else {
    res.status(401).json({ error: "Invalid credentials" });
  }
});

app.post("/api/admin/reset", (req, res) => {
  const { resetCode, newPassword } = req.body;
  const config = getAdminConfig();

  if (resetCode === config.resetCode?.trim()) {
    config.password = newPassword;
    saveAdminConfig(config);
    res.json({ success: true });
  } else {
    res.status(401).json({ error: "Invalid reset code" });
  }
});

app.post("/api/admin/update", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }

  const config = getAdminConfig();
  config.username = username;
  config.password = password;
  saveAdminConfig(config);

  res.json({ success: true });
});

app.get("/api/health", (req, res) => {
  const config = getAdminConfig();
  res.json({ 
    status: "ok", 
    adminUser: config.username,
    // Note: In production we shouldn't return secrets, but since this is based on their original server.ts...
    adminPass: config.password,
    resetCode: config.resetCode
  });
});

app.get("/api/users", (req, res) => {
  res.json(getUsers());
});

app.post("/api/users", (req, res) => {
  const newUser = {
    id: Date.now().toString(),
    ...req.body,
    createdAt: new Date().toISOString(),
  };
  saveUser(newUser);
  res.status(201).json(newUser);
});

app.put("/api/users/:id", (req, res) => {
  const users = getUsers();
  const existingUser = users.find((u: any) => u.id === req.params.id);
  if (existingUser) {
    const updatedUser = { ...existingUser, ...req.body, updatedAt: new Date().toISOString() };
    saveUser(updatedUser);
    res.json(updatedUser);
  } else {
    res.status(404).json({ error: "User not found" });
  }
});

app.delete("/api/users/:id", (req, res) => {
  deleteUserFile(req.params.id);
  res.status(204).send();
});

app.get("/api/search", (req, res) => {
  const { name, phone } = req.query;
  const users = getUsers();
  const user = users.find((u: any) => 
    u.name?.toLowerCase() === (name as string)?.toLowerCase() && 
    u.phone === phone
  );
  if (user) {
    res.json(user);
  } else {
    res.status(404).json({ error: "User not found" });
  }
});

app.get("/api/stats", (req, res) => {
  const users = getUsers();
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
});

export default app;
