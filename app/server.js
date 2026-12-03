const express = require('express');
const mysql = require('mysql2');
const app = express();
const PORT = process.env.PORT || 3000;

// RDS Database Configuration (Environment Variables द्वारे येईल)
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'admin',
  password: process.env.DB_PASSWORD || 'password',
  database: process.env.DB_NAME || 'ecommercedb'
};

// Application Load Balancer साठी Health Check Endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'UP', timestamp: new Date() });
});

// मुख्य ई-कॉमर्स होमपेज
app.get('/', (req, res) => {
  const connection = mysql.createConnection(dbConfig);
  
  connection.connect((err) => {
    const dbStatus = err ? `Disconnected (${err.code})` : 'Connected to AWS RDS MySQL!';
    res.send(`
      <html>
        <head><title>AWS 3-Tier E-Commerce</title></head>
        <body style="font-family: Arial; text-align: center; margin-top: 50px; background-color: #f4f6f9;">
          <h1 style="color: #232f3e;">🛒 DesiMart E-Commerce Store (AWS Cloud)</h1>
          <p style="font-size: 18px;"><strong>Application Tier:</strong> Running inside Docker Container on AWS</p>
          <p style="font-size: 18px; color: ${err ? 'red' : 'green'};"><strong>Database Tier (RDS):</strong> ${dbStatus}</p>
          <hr style="width: 50%;"/>
          <h3>Featured Products</h3>
          <p>1. Wireless Headphones - ₹2,499 | 2. Smart Watch - ₹3,999 | 3. Laptop Backpack - ₹1,299</p>
        </body>
      </html>
    `);
    if (!err) connection.end();
  });
});

app.listen(PORT, () => {
  console.log(`E-Commerce Server running on port ${PORT}`);
});