import express from "express";
import { createServer as createViteServer } from "vite";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, "data");
const USERS_DIR = path.join(DATA_DIR, "users");
const ADMIN_FILE = path.join(DATA_DIR, "admin.md");

// Supabase setup
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const isSupabaseConfigured = SUPABASE_URL && SUPABASE_ANON_KEY;

console.log("Supabase config:", { SUPABASE_URL: SUPABASE_URL ? "set" : "not set", SUPABASE_ANON_KEY: SUPABASE_ANON_KEY ? "set" : "not set", isSupabaseConfigured });

let supabase: any = null;
if (isSupabaseConfigured) {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// Ensure data directories exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR);
}
if (!fs.existsSync(USERS_DIR)) {
  fs.mkdirSync(USERS_DIR);
}

const app = express();
app.use(express.json());

const PORT = 3000;

// Helper to read/write users as .md files
const parseMD = (content: string) => {
  const users: any[] = [];
  // Split by "---" and filter out empty blocks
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

// Admin config helpers
const getAdminConfig = () => {
  if (!fs.existsSync(ADMIN_FILE)) {
    const defaultConfig = {
      username: process.env.ADMIN_USERNAME || "",
      password: process.env.ADMIN_PASSWORD || "",
      resetCode: process.env.RESET_CODE || ""
    };
    fs.writeFileSync(ADMIN_FILE, stringifyMD(defaultConfig));
    return defaultConfig;
  }
  const content = fs.readFileSync(ADMIN_FILE, 'utf-8');
  const configs = parseMD(content);
  return (configs && configs.length > 0) ? configs[0] : { username: "", password: "", resetCode: "" };
};

const getAllAdminConfigs = () => {
  if (!fs.existsSync(ADMIN_FILE)) {
    return [{
      username: process.env.ADMIN_USERNAME || "",
      password: process.env.ADMIN_PASSWORD || "",
      resetCode: process.env.RESET_CODE || ""
    }];
  }
  const content = fs.readFileSync(ADMIN_FILE, 'utf-8');
  const configs = parseMD(content);
  return configs.length > 0 ? configs : [{ username: "", password: "", resetCode: "" }];
};

const saveAdminConfig = (config: any) => {
  fs.writeFileSync(ADMIN_FILE, stringifyMD(config));
};

const getUsers = () => {
  if (!fs.existsSync(USERS_DIR)) {
    fs.mkdirSync(USERS_DIR, { recursive: true });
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
};

const saveUser = (user: any) => {
  const users = getUsers();
  const existingIndex = users.findIndex(u => u.id === user.id);
  
  if (existingIndex !== -1) {
    users[existingIndex] = { ...users[existingIndex], ...user };
  } else {
    users.push(user);
  }

  // Ensure directory exists
  if (!fs.existsSync(USERS_DIR)) {
    fs.mkdirSync(USERS_DIR, { recursive: true });
  }

  // Clear existing files to re-group
  const files = fs.readdirSync(USERS_DIR).filter(f => f.endsWith('.md'));
  files.forEach(f => {
    try {
      fs.unlinkSync(path.join(USERS_DIR, f));
    } catch (err) {
      console.error(`Error deleting file ${f}:`, err);
    }
  });

  // Re-group all users by month and save
  const grouped: { [key: string]: any[] } = {};
  users.forEach(u => {
    const fileName = getMonthFileName(u.lastPaymentDate);
    if (!grouped[fileName]) grouped[fileName] = [];
    grouped[fileName].push(u);
  });

  for (const [fileName, monthUsers] of Object.entries(grouped)) {
    const content = monthUsers.map(u => stringifyMD(u)).join('\n');
    fs.writeFileSync(path.join(USERS_DIR, fileName), content);
    console.log(`Saved ${monthUsers.length} users to ${fileName}`);
  }
};

const deleteUserFile = (id: string) => {
  const users = getUsers();
  const filtered = users.filter(u => u.id !== id);
  
  // Ensure directory exists
  if (!fs.existsSync(USERS_DIR)) {
    fs.mkdirSync(USERS_DIR, { recursive: true });
    return;
  }

  // Clear all files first
  const files = fs.readdirSync(USERS_DIR).filter(f => f.endsWith('.md'));
  files.forEach(f => {
    try {
      fs.unlinkSync(path.join(USERS_DIR, f));
    } catch (err) {
      console.error(`Error deleting file ${f}:`, err);
    }
  });

  // Re-save remaining users
  const grouped: { [key: string]: any[] } = {};
  filtered.forEach(u => {
    const fileName = getMonthFileName(u.lastPaymentDate);
    if (!grouped[fileName]) grouped[fileName] = [];
    grouped[fileName].push(u);
  });

  for (const [fileName, monthUsers] of Object.entries(grouped)) {
    const content = monthUsers.map(u => stringifyMD(u)).join('\n');
    fs.writeFileSync(path.join(USERS_DIR, fileName), content);
    console.log(`Updated ${fileName} after deletion`);
  }
};

// API Routes
app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }
  const configs = getAllAdminConfigs();

  const match = configs.find(c =>
    c.username.trim() === username.trim() &&
    c.password.trim() === password.trim()
  );

  if (match) {
    res.json({ success: true, token: "fake-jwt-token" });
  } else {
    res.status(401).json({ error: "Invalid credentials" });
  }
});

app.post("/api/admin/reset", (req, res) => {
  const { resetCode, newPassword } = req.body;
  const config = getAdminConfig();
  const actualResetCode = config.resetCode.trim();

  if (!actualResetCode) {
    return res.status(403).json({ error: "Password reset is not configured" });
  }

  if (resetCode === actualResetCode) {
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
    adminPass: config.password,
    resetCode: config.resetCode
  });
});

app.get("/api/users", async (req, res) => {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.from("users").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return res.json(data || []);
    } catch (e) {
      console.warn("Supabase unavailable for GET /api/users, falling back to file system");
    }
  }
  res.json(getUsers());
});

app.post("/api/users", async (req, res) => {
  try {
    if (isSupabaseConfigured && supabase) {
      try {
        // Save to Supabase
        const { data, error } = await supabase
          .from("users")
          .insert([{
            id: Date.now().toString(),
            ...req.body,
            created_at: new Date().toISOString(),
          }])
          .select();

        if (error) throw error;

        // Also save to file system as backup
        saveUser(data[0]);
        return res.status(201).json(data[0]);
      } catch (e) {
        console.warn("Supabase unavailable for POST /api/users, falling back to file system");
      }
    }

    // File system (fallback for Supabase unavailable or not configured)
    const newUser = {
      id: Date.now().toString(),
      ...req.body,
      createdAt: new Date().toISOString(),
    };
    saveUser(newUser);
    res.status(201).json(newUser);
  } catch (error: any) {
    console.error("Error creating user:", error);
    res.status(500).json({ error: error.message });
  }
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

// Public search route
app.get("/api/search", (req, res) => {
  const { name, phone } = req.query;
  const users = getUsers();
  const user = users.find((u: any) => 
    u.name.toLowerCase() === (name as string).toLowerCase() && 
    u.phone === phone
  );
  if (user) {
    res.json(user);
  } else {
    res.status(404).json({ error: "User not found" });
  }
});

// Revenue stats
app.get("/api/stats", async (req, res) => {
  let users: any[] = [];
  
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.from("users").select("*");
      if (error) throw error;
      users = data || [];
    } catch (e) {
      console.warn("Supabase unavailable for GET /api/stats, falling back to file system");
      users = getUsers();
    }
  } else {
    users = getUsers();
  }
  
  const now = new Date();
  
  let monthlyRevenue = 0;
  let yearlyRevenue = 0;
  let outstanding = 0;

  users.forEach((user: any) => {
    const fee = parseFloat(user.monthlyFee || user.monthly_fee || 0);
    const lastPaid = new Date(user.lastPaymentDate || user.last_payment_date);
    const expiry = new Date(user.subscriptionExpiry || user.subscription_expiry);
    
    if (expiry > now) {
      monthlyRevenue += fee;
    } else {
      outstanding += fee;
    }

    if (lastPaid.getFullYear() === now.getFullYear()) {
      yearlyRevenue += parseFloat(user.totalPaid || user.total_paid || 0);
    }
  });

  res.json({ monthlyRevenue, yearlyRevenue, outstanding });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
