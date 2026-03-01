import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

// Debug: log the environment variables
console.log("SUPABASE_URL:", SUPABASE_URL ? "set" : "not set");
console.log("SUPABASE_ANON_KEY:", SUPABASE_ANON_KEY ? "set" : "not set");

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    console.log("Fetching users from Supabase...");
    const { data: users, error } = await supabase.from("users").select("*");
    console.log("Users:", users?.length, "Error:", error);
    
    if (error) {
      console.log("Supabase error:", error);
      throw error;
    }

    const now = new Date();
    let monthlyRevenue = 0, yearlyRevenue = 0, outstanding = 0;

    users?.forEach((user: any) => {
      const fee = parseFloat(user.monthlyFee || 0);
      const lastPaid = new Date(user.lastPaymentDate || "1970-01-01");
      const expiry = new Date(user.subscriptionExpiry || "1970-01-01");
      
      console.log(`User: ${user.name}, fee: ${fee}, expiry: ${expiry}, active: ${expiry > now}`);
      
      if (expiry > now) monthlyRevenue += fee;
      else outstanding += fee;
      
      if (lastPaid.getFullYear() === now.getFullYear()) {
        yearlyRevenue += parseFloat(user.totalPaid || 0);
      }
    });

    console.log("Result:", { monthlyRevenue, yearlyRevenue, outstanding });
    res.setHeader('Cache-Control', 'no-store');
    res.json({ monthlyRevenue, yearlyRevenue, outstanding, debug: { usersCount: users?.length } });
  } catch (error: any) {
    console.log("Error:", error);
    res.status(500).json({ error: error.message, stack: error.stack });
  }
}
