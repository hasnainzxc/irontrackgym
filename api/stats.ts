export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ 
    test: "API_WORKING_V8",
    monthlyRevenue: 5000, 
    yearlyRevenue: 22500, 
    outstanding: 1000 
  });
}
