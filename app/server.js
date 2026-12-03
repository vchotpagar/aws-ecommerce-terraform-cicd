const express = require('express');
const mysql = require('mysql2');
const os = require('os');

const app = express();
const PORT = 3000;
const ADMIN_KEY = 'desimart2026';

app.use(express.json());

const dbPool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'admin',
  password: process.env.DB_PASSWORD || 'DesiMart2026',
  database: process.env.DB_NAME || 'ecommercedb',
  waitForConnections: true,
  connectionLimit: 10
});

let dbStatus = 'Checking...';
let isDbConnected = false;

function initDatabase() {
  const createTableSQL = `
    CREATE TABLE IF NOT EXISTS orders (
      id INT AUTO_INCREMENT PRIMARY KEY,
      order_id VARCHAR(30) NOT NULL,
      customer_name VARCHAR(100) NOT NULL,
      mobile VARCHAR(15),
      address TEXT,
      items TEXT,
      total_amount DECIMAL(10, 2),
      payment_mode VARCHAR(60),
      order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;
  dbPool.query(createTableSQL, (err) => {
    if (err) {
      dbStatus = 'Disconnected';
      isDbConnected = false;
    } else {
      dbStatus = 'Connected (Private RDS)';
      isDbConnected = true;
    }
  });
}

initDatabase();
setInterval(initDatabase, 20000);

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'healthy', container: os.hostname(), db: isDbConnected });
});

app.post('/api/orders', (req, res) => {
  const { orderId, name, phone, address, items, totalAmount, paymentMode } = req.body;
  const insertSQL = `
    INSERT INTO orders (order_id, customer_name, mobile, address, items, total_amount, payment_mode)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;
  dbPool.query(insertSQL, [orderId, name, phone || 'N/A', address, items, totalAmount, paymentMode], (err, result) => {
    if (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
    console.log(\`[NEW ORDER RECEIVED] ID: \${orderId} | Customer: \${name} | Amount: Rs.\${totalAmount}\`);
    res.status(201).json({ success: true, dbRowId: result.insertId });
  });
});

// Private Admin Order Tracking Page (Only accessible with secret key)
app.get('/admin-orders', (req, res) => {
  if (req.query.key !== ADMIN_KEY) {
    return res.status(403).send('<h2>403 Forbidden: Unauthorized Access</h2>');
  }

  dbPool.query('SELECT * FROM orders ORDER BY order_date DESC', (err, rows) => {
    if (err) {
      return res.status(500).send(\`<h2>Database Error: \${err.message}</h2>\`);
    }

    const totalRevenue = rows.reduce((sum, r) => sum + parseFloat(r.total_amount || 0), 0);
    const tableRows = rows.length === 0
      ? '<tr><td colspan="8" style="text-align:center; padding:30px; color:#64748b;">No orders placed yet.</td></tr>'
      : rows.map(r => \`
        <tr>
          <td><strong>\${r.order_id}</strong></td>
          <td>\${r.customer_name}</td>
          <td>\${r.mobile}</td>
          <td>\${r.address}</td>
          <td style="font-size:0.85rem;">\${r.items}</td>
          <td style="font-weight:700; color:#10b981;">₹\${parseFloat(r.total_amount).toLocaleString('en-IN')}</td>
          <td>\${r.payment_mode}</td>
          <td style="font-size:0.82rem; color:#475569;">\${new Date(r.order_date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
        </tr>
      \`).join('');

    res.send(\`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>DesiMart Admin | RDS Orders</title>
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Poppins', sans-serif; background: #f1f5f9; margin: 0; padding: 30px 5%; color: #1e293b; }
          .header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 15px; margin-bottom: 24px; }
          .btn { background: #2563eb; color: white; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; }
          .stats { display: flex; gap: 20px; margin-bottom: 24px; flex-wrap: wrap; }
          .stat-card { background: white; padding: 18px 24px; border-radius: 12px; box-shadow: 0 2px 10px rgba(0,0,0,0.05); min-width: 220px; border-left: 4px solid #2563eb; }
          table { width: 100%; border-collapse: collapse; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.06); }
          th { background: #0f172a; color: white; text-align: left; padding: 14px; font-size: 0.85rem; }
          td { padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-size: 0.9rem; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1 style="margin:0;">🔒 Admin Orders Dashboard (AWS RDS)</h1>
            <p style="margin:4px 0 0; color:#64748b; font-size:0.9rem;">Live records from Private Subnet MySQL: <code>ecommercedb.orders</code></p>
          </div>
          <div style="display:flex; gap:10px;">
            <a href="/admin-orders?key=\${ADMIN_KEY}" class="btn" style="background:#10b981;">🔄 Refresh</a>
            <a href="/" class="btn">← Storefront</a>
          </div>
        </div>
        <div class="stats">
          <div class="stat-card">
            <div style="font-size:0.85rem; color:#64748b;">Total Orders</div>
            <div style="font-size:1.8rem; font-weight:700;">\${rows.length}</div>
          </div>
          <div class="stat-card" style="border-left-color:#10b981;">
            <div style="font-size:0.85rem; color:#64748b;">Total Sales</div>
            <div style="font-size:1.8rem; font-weight:700; color:#10b981;">₹\${totalRevenue.toLocaleString('en-IN')}</div>
          </div>
        </div>
        <div style="overflow-x:auto;">
          <table>
            <thead>
              <tr>
                <th>Order ID</th><th>Customer</th><th>Mobile</th><th>Address</th><th>Items</th><th>Bill</th><th>Payment</th><th>Time (IST)</th>
              </tr>
            </thead>
            <tbody>\${tableRows}</tbody>
          </table>
        </div>
      </body>
      </html>
    \`);
  });
});

app.get('/', (req, res) => {
  const containerId = os.hostname();
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DesiMart | Online Shopping Store — Flat 20% OFF</title>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; font-family: 'Poppins', sans-serif; }
    body { background: #f1f5f9; color: #1e293b; overflow-x: hidden; }
    .devops-bar {
      background: #0f172a; color: #e2e8f0; padding: 8px 5%;
      display: flex; justify-content: space-between; align-items: center;
      font-size: 0.8rem; flex-wrap: wrap; gap: 8px; border-bottom: 2px solid #38bdf8;
    }
    .badge { padding: 3px 10px; border-radius: 20px; font-weight: 600; font-size: 0.75rem; }
    .badge-green { background: #064e3b; color: #34d399; border: 1px solid #10b981; }
    .badge-red { background: #7f1d1d; color: #fca5a5; border: 1px solid #ef4444; }
    .badge-blue { background: #1e3a8a; color: #93c5fd; border: 1px solid #3b82f6; }
    nav {
      background: #ffffff; padding: 14px 5%; display: flex;
      justify-content: space-between; align-items: center; gap: 15px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.06); position: sticky; top: 0; z-index: 100; flex-wrap: wrap;
    }
    .logo { font-size: 1.6rem; font-weight: 700; color: #2563eb; cursor: pointer; }
    .logo span { color: #f59e0b; }
    .search-box { flex: 1; max-width: 450px; display: flex; }
    .search-box input { width: 100%; padding: 9px 14px; border: 1.5px solid #cbd5e1; border-radius: 8px; font-size: 0.9rem; outline: none; }
    .cart-btn { background: #2563eb; color: white; border: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px; }
    .hero { background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 55%, #0284c7 100%); color: white; padding: 42px 5%; text-align: center; }
    .offer-pill { display: inline-block; background: #f59e0b; color: #0f172a; font-weight: 700; padding: 5px 16px; border-radius: 25px; font-size: 0.85rem; margin-bottom: 12px; }
    .hero h1 { font-size: 2.3rem; margin-bottom: 8px; font-weight: 700; }
    .hero p { font-size: 1rem; opacity: 0.95; max-width: 650px; margin: 0 auto; }
    .container { max-width: 1280px; margin: 30px auto; padding: 0 20px; }
    .filters { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 24px; justify-content: center; }
    .filter-btn { background: white; border: 1.5px solid #cbd5e1; padding: 7px 16px; border-radius: 25px; font-size: 0.85rem; font-weight: 600; color: #475569; cursor: pointer; }
    .filter-btn.active, .filter-btn:hover { background: #2563eb; color: white; border-color: #2563eb; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 22px; }
    .card { background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 3px 12px rgba(0,0,0,0.05); transition: 0.25s; display: flex; flex-direction: column; border: 1px solid #e2e8f0; }
    .card:hover { transform: translateY(-5px); box-shadow: 0 12px 24px rgba(0,0,0,0.1); }
    .card-img { height: 165px; display: flex; align-items: center; justify-content: center; font-size: 4.2rem; background: linear-gradient(145deg, #f8fafc, #e2e8f0); cursor: pointer; position: relative; }
    .discount-badge { position: absolute; top: 10px; left: 10px; background: #dc2626; color: white; padding: 2px 8px; border-radius: 6px; font-size: 0.72rem; font-weight: 700; }
    .rating-tag { position: absolute; top: 10px; right: 10px; background: rgba(255,255,255,0.92); padding: 2px 8px; border-radius: 12px; font-size: 0.75rem; font-weight: 600; color: #d97706; }
    .card-body { padding: 16px; flex-grow: 1; display: flex; flex-direction: column; }
    .category { font-size: 0.72rem; text-transform: uppercase; color: #2563eb; font-weight: 600; }
    .card-title { font-size: 1.05rem; font-weight: 600; margin: 4px 0; color: #0f172a; cursor: pointer; }
    .card-desc { font-size: 0.82rem; color: #64748b; margin-bottom: 14px; line-height: 1.4; }
    .card-footer { display: flex; justify-content: space-between; align-items: center; margin-top: auto; padding-top: 10px; border-top: 1px solid #f1f5f9; }
    .price { font-size: 1.18rem; font-weight: 700; color: #0f172a; }
    .old-price { font-size: 0.82rem; color: #94a3b8; text-decoration: line-through; margin-left: 5px; }
    .add-btn { background: #10b981; color: white; border: none; padding: 7px 14px; border-radius: 7px; font-weight: 600; font-size: 0.85rem; cursor: pointer; }
    .overlay { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55); z-index: 200; display: none; }
    .cart-drawer { position: fixed; top: 0; right: -420px; width: 100%; max-width: 400px; height: 100vh; background: white; z-index: 201; box-shadow: -5px 0 25px rgba(0,0,0,0.15); display: flex; flex-direction: column; transition: right 0.3s ease; }
    .cart-drawer.open { right: 0; }
    .drawer-header { padding: 16px 20px; background: #0f172a; color: white; display: flex; justify-content: space-between; align-items: center; }
    .close-btn { background: none; border: none; color: white; font-size: 1.5rem; cursor: pointer; }
    .cart-items { flex: 1; overflow-y: auto; padding: 16px; }
    .cart-item { display: flex; justify-content: space-between; align-items: center; padding: 12px 0; border-bottom: 1px solid #e2e8f0; gap: 10px; }
    .qty-controls { display: flex; align-items: center; gap: 8px; }
    .qty-btn { width: 26px; height: 26px; border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 5px; font-weight: 700; cursor: pointer; }
    .drawer-footer { padding: 18px 20px; background: #f8fafc; border-top: 1px solid #e2e8f0; }
    .checkout-btn { width: 100%; background: #2563eb; color: white; border: none; padding: 12px; border-radius: 8px; font-size: 1rem; font-weight: 600; cursor: pointer; margin-top: 12px; }
    .modal { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: white; width: 92%; max-width: 490px; border-radius: 14px; z-index: 300; display: none; box-shadow: 0 20px 40px rgba(0,0,0,0.25); max-height: 92vh; overflow-y: auto; }
    .modal-body { padding: 20px 24px; }
    .form-group { margin-bottom: 12px; }
    .form-group label { display: block; font-size: 0.84rem; font-weight: 600; margin-bottom: 4px; color: #334155; }
    .form-group input, .form-group select, .form-group textarea { width: 100%; padding: 9px 12px; border: 1.5px solid #cbd5e1; border-radius: 7px; font-size: 0.9rem; }
    .card-details-box { background: #f8fafc; border: 1.5px solid #cbd5e1; padding: 12px; border-radius: 8px; margin-bottom: 12px; display: none; }
    .card-row { display: flex; gap: 10px; }
    #toast { visibility: hidden; min-width: 250px; background: #0f172a; color: #fff; text-align: center; border-radius: 8px; padding: 12px 18px; position: fixed; z-index: 400; left: 50%; bottom: 25px; transform: translateX(-50%); font-size: 0.88rem; border-bottom: 3px solid #10b981; }
    #toast.show { visibility: visible; }
    footer { background: #0f172a; color: #94a3b8; text-align: center; padding: 22px; margin-top: 50px; font-size: 0.85rem; }
  </style>
</head>
<body>

  <div class="devops-bar">
    <div>🚀 <strong>AWS 3-Tier Live Architecture</strong> | Region: <code>ap-southeast-2</code></div>
    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
      <span class="badge badge-blue">ECS Task: ${containerId}</span>
      <span class="badge ${isDbConnected ? 'badge-green' : 'badge-red'}">RDS: ${dbStatus}</span>
    </div>
  </div>

  <nav>
    <div class="logo" onclick="setCategory('All', document.querySelector('.filter-btn'))">🛒 Desi<span>Mart</span></div>
    <div class="search-box">
      <input type="text" id="searchInput" placeholder="Search 30+ products (headphones, watch, almonds...)" onkeyup="renderProducts()" />
    </div>
    <button class="cart-btn" onclick="toggleCart(true)">
      🛍️ Cart (<span id="cart-count">0</span>) • ₹<span id="nav-total">0</span>
    </button>
  </nav>

  <section class="hero">
    <div class="offer-pill">🔥 LIMITED TIME OFFER • FLAT 20% OFF ON ALL PRODUCTS</div>
    <h1>DesiMart Grand Shopping Festival</h1>
    <p>Shop top-rated electronics, wearables, gourmet dry fruits & home essentials with free pan-India shipping and extra 20% instant discount!</p>
  </section>

  <div class="container">
    <div class="filters" id="categoryFilters">
      <button class="filter-btn active" onclick="setCategory('All', this)">All Products (30)</button>
      <button class="filter-btn" onclick="setCategory('Electronics', this)">Electronics</button>
      <button class="filter-btn" onclick="setCategory('Wearables', this)">Wearables</button>
      <button class="filter-btn" onclick="setCategory('Gourmet Foods', this)">Gourmet Foods</button>
      <button class="filter-btn" onclick="setCategory('Fashion', this)">Fashion</button>
      <button class="filter-btn" onclick="setCategory('Home & Kitchen', this)">Home & Kitchen</button>
    </div>
    <div class="grid" id="productGrid"></div>
  </div>

  <div class="overlay" id="overlay" onclick="closeAllModals()"></div>

  <div class="cart-drawer" id="cartDrawer">
    <div class="drawer-header">
      <h3>🛍️ Your Shopping Cart</h3>
      <button class="close-btn" onclick="toggleCart(false)">&times;</button>
    </div>
    <div class="cart-items" id="cartItemsContainer"></div>
    <div class="drawer-footer">
      <div style="display:flex; justify-content:space-between; font-size:0.9rem; color:#10b981; font-weight:600; margin-bottom:4px;">
        <span>Mega Sale Discount (20% Applied):</span>
        <span>Included</span>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:1.15rem; font-weight:700;">
        <span>Total Payable:</span>
        <span>₹<span id="drawerTotal">0</span></span>
      </div>
      <button class="checkout-btn" onclick="openCheckout()">Proceed to Checkout →</button>
    </div>
  </div>

  <div class="modal" id="productModal">
    <div class="drawer-header">
      <h3 id="modalTitle">Product Details</h3>
      <button class="close-btn" onclick="closeAllModals()">&times;</button>
    </div>
    <div class="modal-body" id="modalContent"></div>
  </div>

  <div class="modal" id="checkoutModal">
    <div class="drawer-header">
      <h3>💳 Secure Checkout</h3>
      <button class="close-btn" onclick="closeAllModals()">&times;</button>
    </div>
    <div class="modal-body" id="checkoutContent">
      <form onsubmit="placeOrder(event)">
        <div class="form-group">
          <label>Full Name *</label>
          <input type="text" id="custName" required placeholder="Enter your full name" />
        </div>
        <div class="form-group">
          <label>Mobile Number (10 Digits - Optional)</label>
          <input type="tel" id="custPhone" maxlength="10" pattern="[0-9]{10}" oninput="this.value = this.value.replace(/[^0-9]/g, '')" placeholder="e.g. 9876543210 (10 digits)" />
        </div>
        <div class="form-group">
          <label>Delivery Address (City & Pincode) *</label>
          <textarea id="custAddress" rows="2" required placeholder="Flat No, Society, Area, City - Pincode"></textarea>
        </div>
        <div class="form-group">
          <label>Payment Method *</label>
          <select id="payMethod" onchange="toggleCardFields()">
            <option value="UPI (GPay / PhonePe)">UPI (GPay / PhonePe / Paytm)</option>
            <option value="Credit / Debit Card">Credit / Debit Card</option>
            <option value="Cash on Delivery (COD)">Cash on Delivery (COD)</option>
          </select>
        </div>

        <div class="card-details-box" id="cardDetailsBox">
          <div class="form-group">
            <label>Card Holder Name *</label>
            <input type="text" id="cardName" placeholder="Name on Card" />
          </div>
          <div class="form-group">
            <label>Card Number (16 Digits) *</label>
            <input type="text" id="cardNumber" maxlength="16" pattern="[0-9]{16}" oninput="this.value = this.value.replace(/[^0-9]/g, '')" placeholder="1234 5678 9012 3456" />
          </div>
          <div class="card-row">
            <div class="form-group" style="flex:1; margin-bottom:0;">
              <label>Expiry (MM/YY) *</label>
              <input type="text" id="cardExpiry" maxlength="5" placeholder="08/29" />
            </div>
            <div class="form-group" style="flex:1; margin-bottom:0;">
              <label>CVV (3 Digits) *</label>
              <input type="password" id="cardCvv" maxlength="3" pattern="[0-9]{3}" oninput="this.value = this.value.replace(/[^0-9]/g, '')" placeholder="123" />
            </div>
          </div>
        </div>

        <div style="background:#f1f5f9; padding:10px 12px; border-radius:8px; font-weight:600; display:flex; justify-content:space-between; align-items:center;">
          <span>Order Total (After 20% OFF):</span>
          <span style="color:#2563eb; font-size:1.1rem;">₹<span id="checkoutTotal">0</span></span>
        </div>
        <button type="submit" id="submitOrderBtn" class="checkout-btn" style="background:#10b981;">✅ Complete Payment & Place Order</button>
      </form>
    </div>
  </div>

  <div id="toast">Notification</div>

  <footer>
    © 2026 DesiMart Online Store • Fast Pan-India Delivery • Secure Payments
  </footer>

  <script>
    const products = [
      { id: 1, name: "Pro Wireless ANC Headphones", cat: "Electronics", price: 4999, icon: "🎧", rating: "4.8", desc: "Active noise cancellation with 40-hour battery backup & deep bass." },
      { id: 2, name: "Smart Fitness Watch Ultra", cat: "Wearables", price: 3499, icon: "⌚", rating: "4.7", desc: "AMOLED display, SpO2 monitor, GPS tracking & 10-day battery." },
      { id: