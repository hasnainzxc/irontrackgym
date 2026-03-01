import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

export default async function handler(req, res) {
  // Force immediate response to test if this function is being called
  res.setHeader('Content-Type', 'application/json');
  return res.send(JSON.stringify({ 
    message: "STATS FUNCTION v5 WORKING!!!",
    supabaseUrl: SUPABASE_URL ? "SET" : "NOT SET",
    supabaseKey: SUPABASE_ANON_KEY ? "SET" : "NOT SET",
    time: new Date().toISOString() 
  }));
}
