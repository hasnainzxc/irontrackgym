import express from "express";

const app = express();
app.use(express.json());

app.get("/api/test-v3", (req, res) => {
  res.json({ test: "v3-works", time: new Date().toISOString() });
});

app.get("/api/stats-v3", (req, res) => {
  res.json({ monthlyRevenue: 7777, yearlyRevenue: 7777, outstanding: 7777 });
});

export default app;
