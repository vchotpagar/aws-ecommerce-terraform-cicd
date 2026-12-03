const express = require('express');
const mysql = require('mysql2');
const os = require('os');

const app = express();
const PORT = 3000;

// RDS MySQL Database Configuration
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'admin',
  password: process.env.DB_PASSWORD || 'DesiMart2026',
  database: process.env.DB_NAME || 'ecommercedb'
};

let dbStatus = 'Checking Database Connection...';
let isDbConnected = false;

function checkDatabase() {
  const connection = mysql.createConnection(dbConfig);
  connection.connect((err) => {
    if (err) {
      dbStatus = 'Disconnected (Running in Offline Demo Mode)';
      isDbConnected = false;
    } else {
      dbStatus = 'Connected to AWS RDS MySQL (Private Subnet)';
      isDbConnected = true;
      connection.end();
    }
  });
}

checkDatabase();
setInterval(checkDatabase, 15000);

// Health Check Endpoint for ALB
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'healthy', container: os.hostname(), db: isDbConnected });
});

// Main E-Commerce Storefront UI
app.get('/', (req, res) => {
  const containerId = os.hostname();
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DesiMart | Cloud-Native E-Commerce Store</title>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600;700&display=swap" rel="stylesheet">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; font-family: 'Poppins', sans-serif; }
    body { background: #f4f6f9; color: #1e293b; }
    
    /* Top DevOps Live Architecture Bar */
    .devops-bar {
      background: #0f172a; color: #e2e8f0; padding: 10px 5%;
      display: flex; justify-content: space-between; align-items: center;
      font-size: 0.85rem; flex-wrap: wrap; gap: 10px; border-bottom: 2px solid #38bdf8;
    }
    .badge { padding: 4px 12px; border-radius: 20px; font-weight: 600; font-size: 0.78rem; }
    .badge-green { background: #064e3b; color: #34d399; border: 1px solid #10b981; }
    .badge-red { background: #7f1d1d; color: #fca5a5; border: 1px solid #ef4444; }
    .badge-blue { background: #1e3a8a; color: #93c5fd; border: 1px solid #3b82f6; }

    /* Navbar */
    nav {
      background: #ffffff; padding: 16px 5%; display: flex;
      justify-content: space-between; align-items: center;
      box-shadow: 0 2px 10px rgba(0,0,0,0.06); position: sticky; top: 0; z-index: 100;
    }
    .logo { font-size: 1.6rem; font-weight: 700; color: #2563eb; display: flex; align-items: center; gap: 8px; }
    .logo span { color: #f59e0b; }
    .cart-btn {
      background: #2563eb; color: white; border: none; padding: 10px 20px;
      border-radius: 8px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px;
      transition: 0.2s;
    }
    .cart-btn:hover { background: #1d4ed8; transform: translateY(-1px); }

    /* Hero Banner */
    .hero {
      background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 50%, #0ea5e9 100%);
      color: white; padding: 60px 5%; text-align: center;
    }
    .hero h1 { font-size: 2.6rem; margin-bottom: 12px; font-weight: 700; }
    .hero p { font-size: 1.1rem; opacity: 0.9; max-width: 650px; margin: 0 auto 24px; }
    .hero-tag {
      display: inline-block; background: rgba(255,255,255,0.18); padding: 6px 16px;
      border-radius: 30px; font-size: 0.85rem; margin-bottom: 15px; backdrop-filter: blur(4px);
    }

    /* Products Grid */
    .container { max-width: 1200px; margin: 40px auto; padding: 0 20px; }
    .section-title { font-size: 1.6rem; font-weight: 700; margin-bottom: 24px; color: #0f172a; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 24px; }
    
    .card {
      background: white; border-radius: 14px; overflow: hidden;
      box-shadow: 0 4px 15px rgba(0,0,0,0.05); transition: 0.3s; display: flex; flex-direction: column;
    }
    .card:hover { transform: translateY(-6px); box-shadow: 0 12px 25px rgba(0,0,0,0.1); }
    .card-img {
      height: 190px; display: flex; align-items: center; justify-content: center;
      font-size: 4.5rem; background: linear-gradient(145deg, #f8fafc, #e2e8f0);
    }
    .card-body { padding: 20px; flex-grow: 1; display: flex; flex-direction: column; justify-content: space-between; }
    .category { font-size: 0.75rem; text-transform: uppercase; color: #2563eb; font-weight: 600; letter-spacing: 0.5px; }
    .card-title { font-size: 1.15rem; font-weight: 600; margin: 6px 0; color: #1e293b; }
    .card-desc { font-size: 0.85rem; color: #64748b; margin-bottom: 16px; }
    .card-footer { display: flex; justify-content: space-between; align-items: center; margin-top: auto; }
    .price { font-size: 1.25rem; font-weight: 700; color: #0f172a; }
    .add-btn {
      background: #10b981; color: white; border: none; padding: 8px 16px;
      border-radius: 8px; font-weight: 600; cursor: pointer; transition: 0.2s;
    }
    .add-btn:hover { background: #059669; }

    /* Toast Notification */
    #toast {
      visibility: hidden; min-width: 260px; background-color: #0f172a; color: #fff;
      text-align: center; border-radius: 8px; padding: 14px; position: fixed;
      z-index: 999; right: 25px; bottom: 25px; font-size: 0.9rem;
      box-shadow: 0 8px 20px rgba(0,0,0,0.2); border-left: 4px solid #10b981;
    }
    #toast.show { visibility: visible; animation: fadein 0.3s, fadeout 0.3s 2.5s; }
    @keyframes fadein { from {bottom: 0; opacity: 0;} to {bottom: 25px; opacity: 1;} }
    @keyframes fadeout { from {bottom: 25px; opacity: 1;} to {bottom: 0; opacity: 0;} }

    footer {
      background: #0f172a; color: #94a3b8; text-align: center; padding: 24px; margin-top: 60px; font-size: 0.85rem;
    }
  </style>
</head>
<body>

  <!-- Live AWS 3-Tier Status Header -->
  <div class="devops-bar">
    <div>🚀 <strong>AWS 3-Tier Live Architecture</strong> | Region: <code>ap-southeast-2 (Sydney)</code></div>
    <div>
      <span class="badge badge-blue">ECS Container: ${containerId}</span>
      <span class="badge ${isDbConnected ? 'badge-green' : 'badge-red'}">RDS MySQL: ${dbStatus}</span>
    </div>
  </div>

  <!-- Navigation -->
  <nav>
    <div class="logo">🛒 Desi<span>Mart</span></div>
    <button class="cart-btn" onclick="showToast('Cart Total: ₹' + totalAmount + ' (' + cartCount + ' items)')">
      🛍️ Cart (<span id="cart-count">0</span>)
    </button>
  </nav>

  <!-- Hero Banner -->
  <section class="hero">
    <div class="hero-tag">⚡ Powered by Terraform, Docker, GitHub Actions & AWS Fargate</div>
    <h1>Next-Gen Cloud Shopping Experience</h1>
    <p>High-availability 3-tier e-commerce storefront running seamlessly on Amazon ECS Fargate with Private RDS MySQL database.</p>
  </section>

  <!-- Product Catalog -->
  <div class="container">
    <h2 class="section-title">🔥 Trending Products</h2>
    <div class="grid">
      
      <div class="card">
        <div class="card-img">🎧</div>
        <div class="card-body">
          <div>
            <div class="category">Electronics</div>
            <div class="card-title">Pro Wireless ANC Headphones</div>
            <div class="card-desc">Active noise cancellation with 40-hour battery backup & deep bass.</div>
          </div>
          <div class="card-footer">
            <span class="price">₹4,999</span>
            <button class="add-btn" onclick="addToCart('Pro Wireless Headphones', 4999)">+ Add to Cart</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-img">⌚</div>
        <div class="card-body">
          <div>
            <div class="category">Wearables</div>
            <div class="card-title">Smart Fitness Watch Ultra</div>
            <div class="card-desc">AMOLED display, SpO2 monitor, GPS tracking & waterproof design.</div>
          </div>
          <div class="card-footer">
            <span class="price">₹3,499</span>
            <button class="add-btn" onclick="addToCart('Smart Fitness Watch', 3499)">+ Add to Cart</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-img">🥜</div>
        <div class="card-body">
          <div>
            <div class="category">Gourmet Foods</div>
            <div class="card-title">Mangalmurti Roasted Dry-Fruit Box</div>
            <div class="card-desc">Premium peri-peri & salted almonds, cashews and pistachios pack.</div>
          </div>
          <div class="card-footer">
            <span class="price">₹850</span>
            <button class="add-btn" onclick="addToCart('Roasted Dry-Fruit Box', 850)">+ Add to Cart</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-img">💻</div>
        <div class="card-body">
          <div>
            <div class="category">Accessories</div>
            <div class="card-title">Mechanical RGB Dev Keyboard</div>
            <div class="card-desc">Tactile switches built for cloud engineers & fast coding sessions.</div>
          </div>
          <div class="card-footer">
            <span class="price">₹2,799</span>
            <button class="add-btn" onclick="addToCart('Mechanical Dev Keyboard', 2799)">+ Add to Cart</button>
          </div>
        </div>
      </div>

    </div>
  </div>

  <div id="toast">Added to cart!</div>

  <footer>
    Built & Automated with Terraform IaC • Docker • GitHub Actions CI/CD • AWS ALB, ECS Fargate & RDS MySQL
  </footer>

  <script>
    let cartCount = 0;
    let totalAmount = 0;

    function addToCart(name, price) {
      cartCount++;
      totalAmount += price;
      document.getElementById('cart-count').innerText = cartCount;
      showToast('✅ ' + name + ' added! Total: ₹' + totalAmount);
    }

    function showToast(msg) {
      const toast = document.getElementById('toast');
      toast.innerText = msg;
      toast.className = 'show';
      setTimeout(() => { toast.className = toast.className.replace('show', ''); }, 2800);
    }
  </script>
</body>
</html>
  `;
  res.send(html);
});

app.listen(PORT, () => {
  console.log(\`DesiMart E-Commerce server running on port \${PORT}\`);
});