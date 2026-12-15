import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer'; // Added for automated email sending

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Middleware
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.static(__dirname)); // Serve static files (HTML, CSS, JS)

// Database Connection Pool (MySQL on Port 3306)
const db = mysql.createPool({
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: '', // Update if your MySQL has a password
  database: 'larpstore',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Configure Email Transporter (Update with your mail provider credentials)
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'izazirfan24@gmail.com',         
    pass: 'ilgt bana shot rxmz'      
  }
});

// Initialize Database Tables & Test Connection on Server Start
async function initDatabase() {
  try {
    const conn = await db.getConnection();
    console.log('✅ Connected to MySQL Database on port 3306!');

    // Create games table if it doesn't exist
    await conn.query(`
      CREATE TABLE IF NOT EXISTS games (
        id VARCHAR(255) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        price DECIMAL(10, 2) NOT NULL,
        img TEXT NOT NULL,
        genre VARCHAR(100),
        description TEXT,
        is_featured TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Games table verified/created successfully!');

    // Create users table if it doesn't exist
    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        user_id INT AUTO_INCREMENT PRIMARY KEY,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'customer',
        bio TEXT,
        avatar TEXT,
        dob DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Users table verified/created successfully!');

    // Create user_profiles table if it doesn't exist
    await conn.query(`
      CREATE TABLE IF NOT EXISTS user_profiles (
        id INT AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        username VARCHAR(255),
        profile_status VARCHAR(50) DEFAULT 'Online',
        avatar_url TEXT,
        dob DATE,
        bio TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ User profiles table verified/created successfully!');

    // Create user_friends table if it doesn't exist
    await conn.query(`
      CREATE TABLE IF NOT EXISTS user_friends (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_email VARCHAR(255) NOT NULL,
        friend_name VARCHAR(255) NOT NULL,
        friend_bio TEXT,
        friend_avatar TEXT,
        friend_status VARCHAR(50) DEFAULT 'online',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ User friends table verified/created successfully!');

    // Create orders table if it doesn't exist
    await conn.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        first_name VARCHAR(50) NOT NULL,
        last_name VARCHAR(50) NOT NULL,
        email VARCHAR(100) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        game_title VARCHAR(150) NOT NULL,
        platform VARCHAR(50),
        edition VARCHAR(50),
        region VARCHAR(50),
        quantity INT,
        total_price DECIMAL(10,2) NOT NULL,
        payment_method VARCHAR(50),
        cd_key VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Orders table verified/created successfully!');

    // Create support_messages table if it doesn't exist
    await conn.query(`
      CREATE TABLE IF NOT EXISTS support_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_message TEXT NOT NULL,
        bot_reply TEXT NOT NULL,
        status VARCHAR(50) DEFAULT 'Pending Review',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Support messages table verified/created successfully!');

    conn.release();
  } catch (err) {
    console.error('❌ Database connection/initialization failed:', err.message);
  }
}

initDatabase();

// --- REGISTER ROUTE ---
app.post('/api/register', async (req, res) => {
  console.log('\n--- Incoming Register Request ---');
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Please fill in all fields.' });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
  }

  try {
    const [existingUsers] = await db.execute('SELECT email FROM users WHERE email = ?', [email]);
    if (existingUsers.length > 0) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await db.execute(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [name, email, passwordHash, 'customer']
    );

    console.log(`🎉 User created successfully! ID: ${result.insertId}`);
    return res.status(201).json({ 
      message: 'Registration successful!',
      user: {
        id: result.insertId,
        full_name: name,
        email: email,
        role: 'customer'
      }
    });

  } catch (error) {
    console.error('❌ SQL/Registration Error:', error.message);
    return res.status(500).json({ message: 'Internal server error during registration.', error: error.message });
  }
});

// --- GET ALL USERS (Admin) ---
app.get('/api/users', async (req, res) => {
  try {
    const [users] = await db.execute('SELECT user_id AS id, full_name, email, role, created_at FROM users ORDER BY created_at DESC');
    return res.status(200).json(users);
  } catch (error) {
    console.error('❌ Get Users Error:', error.message);
    return res.status(500).json({ message: 'Error fetching users.', error: error.message });
  }
});

// --- UPDATE PROFILE ROUTE ---
app.post('/api/update-profile', async (req, res) => {
  const { email, username, bio, avatar, dob } = req.body;
  if (!email) return res.status(400).json({ message: 'Email required for updating profile.' });

  try {
    await db.execute(
      'UPDATE users SET full_name = ?, bio = ?, avatar = ?, dob = ? WHERE email = ?',
      [username, bio, avatar, dob || null, email]
    );
    return res.status(200).json({ success: true, message: 'Profile updated in database successfully!' });
  } catch (error) {
    console.error('❌ Database Profile Update Error:', error.message);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// --- LOGIN ROUTE ---
app.post('/api/login', async (req, res) => {
  console.log('\n--- Incoming Login Request ---');
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Please fill in all fields.' });
  }

  try {
    const [users] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
    const user = users[0];

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    console.log(`🔓 User logged in successfully: ${user.full_name} | ID: ${user.user_id} | Role: ${user.role || 'customer'}`);
    
    return res.status(200).json({ 
      message: 'Login successful!',
      user: {
        id: user.user_id,
        full_name: user.full_name,
        email: user.email,
        role: user.role || 'customer'
      }
    });

  } catch (error) {
    console.error('❌ Login Error:', error.message);
    return res.status(500).json({ message: 'Internal server error during login.', error: error.message });
  }
});

// --- GAMES ROUTES (GET, POST, DELETE, SET FEATURED) ---
app.get('/api/games', async (req, res) => {
  try {
    const [games] = await db.execute('SELECT * FROM games ORDER BY created_at DESC');
    return res.status(200).json(games);
  } catch (error) {
    console.error('❌ Get Games Error:', error.message);
    return res.status(500).json({ message: 'Error fetching games.', error: error.message });
  }
});

app.post('/api/games', async (req, res) => {
  const { title, price, img, genre, description } = req.body;

  if (!title || price === undefined || !img) {
    return res.status(400).json({ message: 'Please fill in title, price, and image URL.' });
  }

  try {
    const gameId = 'game-' + Date.now();
    await db.execute(
      'INSERT INTO games (id, title, price, img, genre, description) VALUES (?, ?, ?, ?, ?, ?)',
      [gameId, title, parseFloat(price), img, genre || 'General', description || '']
    );

    console.log(`🎮 Game created in MySQL: ${title} (${gameId})`);
    return res.status(201).json({
      message: 'Game added successfully!',
      game: { id: gameId, title, price, img }
    });
  } catch (error) {
    console.error('❌ Add Game Error:', error.message);
    return res.status(500).json({ message: 'Error adding game to database.', error: error.message });
  }
});

app.post('/api/admin/set-featured', async (req, res) => {
  const { gameId } = req.body;
  if (!gameId) return res.status(400).json({ success: false, message: 'Game ID required' });

  try {
    await db.execute('UPDATE games SET is_featured = 0');
    await db.execute('UPDATE games SET is_featured = 1 WHERE id = ?', [gameId]);

    console.log(`⭐ Featured game updated to ID: ${gameId}`);
    return res.status(200).json({ success: true, message: 'Featured deal updated successfully!' });
  } catch (error) {
    console.error('❌ Set Featured Error:', error.message);
    return res.status(500).json({ success: false, message: error.message });
  }
});

app.delete('/api/games/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await db.execute('DELETE FROM games WHERE id = ?', [id]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Game not found.' });
    }

    console.log(`🗑️ Game deleted from MySQL: ${id}`);
    return res.status(200).json({ message: 'Game deleted successfully!' });
  } catch (error) {
    console.error('❌ Delete Game Error:', error.message);
    return res.status(500).json({ message: 'Error deleting game.', error: error.message });
  }
});

// --- HELPER FUNCTION FOR STEAM CD KEY ---
function generateSteamKey() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const segment = () => Array.from({length: 5}, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `${segment()}-${segment()}-${segment()}`;
}

// --- CHECKOUT ROUTE (Sends confirmation email upon payment) ---
app.post('/api/checkout', async (req, res) => {
  console.log('\n--- Incoming Checkout Request ---');
  const { firstName, lastName, email, phone, game, paymentMethod } = req.body;

  if (!firstName || !lastName || !email || !phone || !game) {
    return res.status(400).json({ success: false, message: 'Missing required fields' });
  }

  try {
    const cdKey = generateSteamKey();
    const totalPrice = parseFloat(game.price) * (game.qty || 1);

    const query = `
      INSERT INTO orders (first_name, last_name, email, phone, game_title, platform, edition, region, quantity, total_price, payment_method, cd_key)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
      firstName,
      lastName,
      email,
      phone,
      game.title,
      game.platform || 'PC',
      game.edition || 'Standard',
      game.region || 'GLOBAL',
      game.qty || 1,
      totalPrice,
      paymentMethod,
      cdKey
    ];

    const [result] = await db.execute(query, values);
    console.log(`🛒 Order recorded successfully! Order ID: ${result.insertId} | CD Key: ${cdKey}`);
    
    // --- AUTOMATED EMAIL DISPATCH ON CHECKOUT ---
    const mailOptions = {
      from: '"LARP Store" <izazirfan24@gmail.com>',
      to: email,
      subject: `Your Steam CD Key for ${game.title} - Order #LARP-${result.insertId}`,
      text: `Hi ${firstName},\n\nThank you for purchasing from LARP Store!\n\nGame: ${game.title}\nPlatform: ${game.platform || 'PC'}\nEdition: ${game.edition || 'Standard'}\nTotal Paid: RM ${totalPrice.toFixed(2)}\n\nYour Steam Activation Key: ${cdKey}\n\nYou can redeem your key directly on Steam.\n\nEnjoy gaming!\n- LARP Store Team`
    };

    transporter.sendMail(mailOptions, (emailErr, info) => {
      if (emailErr) {
        console.error('❌ Error sending confirmation email:', emailErr.message);
      } else {
        console.log('📧 Confirmation email sent successfully to:', email);
      }
    });
    // --------------------------------------------

    return res.status(200).json({ 
      success: true, 
      message: 'Order placed successfully and confirmation email sent!', 
      orderId: result.insertId,
      cdKey: cdKey
    });

  } catch (error) {
    console.error('❌ Database Checkout Error:', error.message);
    return res.status(500).json({ success: false, message: 'Database error during checkout.', error: error.message });
  }
});

// --- GET ORDERS BY USER EMAIL ---
app.get('/api/orders/:email', async (req, res) => {
  const { email } = req.params;
  console.log(`📦 Fetching orders for email: "${email}"`);
  try {
    const [orders] = await db.execute('SELECT * FROM orders WHERE email = ? ORDER BY created_at DESC', [email]);
    return res.status(200).json(orders);
  } catch (error) {
    console.error('❌ Get User Orders Error:', error.message);
    return res.status(500).json({ message: 'Error fetching orders.', error: error.message });
  }
});

// --- ADMIN ORDERS & REVENUE SUMMARY ROUTE ---
app.get('/api/admin/orders-summary', async (req, res) => {
  try {
    const [rawOrders] = await db.execute('SELECT * FROM orders ORDER BY created_at DESC');
    
    const orders = rawOrders.map(o => ({
      order_id: `#LARP-${o.id}`,
      username: `${o.first_name} ${o.last_name} (${o.email})`,
      game_title: o.game_title,
      total: o.total_price,
      cd_key: o.cd_key || 'N/A',
      created_at: o.created_at
    }));

    const [salesResult] = await db.execute('SELECT SUM(total_price) AS totalSales FROM orders');
    const totalSales = salesResult[0].totalSales || 0;

    return res.status(200).json({
      totalSales: parseFloat(totalSales).toFixed(2),
      orders: orders
    });
  } catch (error) {
    console.error('❌ Admin Orders Summary Error:', error.message);
    return res.status(500).json({ message: 'Error fetching orders summary.', error: error.message });
  }
});

// --- SAVE SUPPORT MESSAGE ROUTE ---
app.post('/api/support/message', async (req, res) => {
  const { message, reply } = req.body;
  if (!message) return res.status(400).json({ success: false, message: 'Message required' });

  try {
    await db.execute(
      'INSERT INTO support_messages (user_message, bot_reply, status) VALUES (?, ?, ?)',
      [message, reply || 'Automated response sent', 'Pending Review']
    );
    return res.status(201).json({ success: true, message: 'Support ticket logged.' });
  } catch (error) {
    console.error('❌ Support Message Log Error:', error.message);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// --- GET SUPPORT REPORTS ROUTE (Admin) ---
app.get('/api/support/reports', async (req, res) => {
  try {
    const [reports] = await db.execute('SELECT * FROM support_messages ORDER BY created_at DESC');
    return res.status(200).json(reports);
  } catch (error) {
    console.error('❌ Get Support Reports Error:', error.message);
    return res.status(500).json({ message: 'Error fetching support reports.', error: error.message });
  }
});

// --- UPDATE SUPPORT REPORT STATUS ROUTE (Admin) ---
app.put('/api/support/status/:id', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  try {
    const [result] = await db.execute('UPDATE support_messages SET status = ? WHERE id = ?', [status, id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Support ticket not found.' });
    }
    console.log(`🔄 Support report #SR-${id} status updated to: "${status}"`);
    return res.status(200).json({ success: true, message: 'Status updated successfully!' });
  } catch (error) {
    console.error('❌ Update Support Status Error:', error.message);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// --- UPDATE GAME ROUTE ---
app.put('/api/games/:id', async (req, res) => {
  const { id } = req.params;
  const { title, price, img, genre, description } = req.body;

  try {
    const [result] = await db.execute(
      'UPDATE games SET title = ?, price = ?, img = ?, genre = ?, description = ? WHERE id = ?',
      [title, parseFloat(price), img, genre || 'General', description || '', id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Game not found.' });
    }

    console.log(`✏️ Game updated in MySQL: ID ${id}`);
    return res.status(200).json({ success: true, message: 'Game updated successfully!' });
  } catch (error) {
    console.error('❌ Update Game Error:', error.message);
    return res.status(500).json({ message: 'Error updating game.', error: error.message });
  }
});

// --- GET USER PROFILE (Standalone + Database ID lookup) ---
app.get('/api/profile/:email', async (req, res) => {
  const { email } = req.params;
  try {
    const [dbUsers] = await db.execute('SELECT user_id, full_name, email FROM users WHERE email = ?', [email]);
    const dbUser = dbUsers[0] || {};

    const [profiles] = await db.execute('SELECT * FROM user_profiles WHERE email = ?', [email]);
    const profile = profiles[0] || {};

    return res.status(200).json({
      userId: dbUser.user_id || 1,
      email: email,
      username: profile.username || dbUser.full_name || '',
      profile_status: profile.profile_status || 'Online',
      avatar_url: profile.avatar_url || '',
      dob: profile.dob || '',
      bio: profile.bio || ''
    });
  } catch (error) {
    console.error('❌ Get Profile Error:', error.message);
    return res.status(500).json({ success: false, message: 'Error fetching profile.' });
  }
});

// --- SAVE / UPDATE USER PROFILE (Standalone) ---
app.post('/api/profile/save', async (req, res) => {
  const { email, username, profileStatus, avatarUrl, dob, bio } = req.body;

  if (!email) {
    return res.status(400).json({ success: false, message: 'User email is required.' });
  }

  try {
    const [existing] = await db.execute('SELECT id FROM user_profiles WHERE email = ?', [email]);

    if (existing.length > 0) {
      await db.execute(
        `UPDATE user_profiles SET username = ?, profile_status = ?, avatar_url = ?, dob = ?, bio = ? WHERE email = ?`,
        [username, profileStatus, avatarUrl, dob || null, bio, email]
      );
    } else {
      await db.execute(
        `INSERT INTO user_profiles (email, username, profile_status, avatar_url, dob, bio) VALUES (?, ?, ?, ?, ?, ?)`,
        [email, username, profileStatus, avatarUrl, dob || null, bio]
      );
    }

    console.log(`💾 Profile saved successfully for: ${email}`);
    return res.status(200).json({ success: true, message: 'Profile saved successfully!' });
  } catch (error) {
    console.error('❌ Save Profile Error:', error.message);
    return res.status(500).json({ success: false, message: 'Database error while saving profile.' });
  }
});

// --- GET FRIENDS FOR USER ---
app.get('/api/friends/:email', async (req, res) => {
  const { email } = req.params;
  try {
    const [friends] = await db.execute('SELECT * FROM user_friends WHERE user_email = ? ORDER BY created_at DESC', [email]);
    return res.status(200).json(friends);
  } catch (error) {
    console.error('❌ Get Friends Error:', error.message);
    return res.status(500).json({ message: 'Error fetching friends.' });
  }
});

// --- ADD FRIEND (Lookup by Username or Email with safe fallback) ---
app.post('/api/friends/add', async (req, res) => {
  const { userEmail, friendIdentifier } = req.body;
  if (!userEmail || !friendIdentifier) {
    return res.status(400).json({ success: false, message: 'User email and friend identifier required.' });
  }

  try {
    const [profiles] = await db.execute(
      'SELECT username, email, avatar_url, profile_status, bio FROM user_profiles WHERE username = ? OR email = ?',
      [friendIdentifier, friendIdentifier]
    );

    let friendName = friendIdentifier;
    let friendBio = 'Gamer exploring the metaverse.';
    let friendAvatar = '';
    let friendStatus = 'online';

    if (profiles.length > 0) {
      const p = profiles[0];
      friendName = p.username || friendIdentifier;
      friendBio = p.bio || friendBio;
      friendAvatar = p.avatar_url || '';
      friendStatus = p.profile_status || 'online';
    }

    const [result] = await db.execute(
      'INSERT INTO user_friends (user_email, friend_name, friend_bio, friend_avatar, friend_status) VALUES (?, ?, ?, ?, ?)',
      [userEmail, friendName, friendBio, friendAvatar, friendStatus]
    );

    return res.status(201).json({ success: true, message: 'Friend added successfully!', id: result.insertId });
  } catch (error) {
    console.error('❌ Add Friend Error:', error.message);
    try {
      const [fallbackResult] = await db.execute(
        'INSERT INTO user_friends (user_email, friend_name, friend_bio, friend_avatar, friend_status) VALUES (?, ?, ?, ?, ?)',
        [userEmail, friendIdentifier, 'Gamer exploring the metaverse.', '', 'online']
      );
      return res.status(201).json({ success: true, message: 'Friend added successfully (fallback)!', id: fallbackResult.insertId });
    } catch (innerErr) {
      return res.status(500).json({ success: false, message: 'Error adding friend.' });
    }
  }
});

// --- REMOVE FRIEND ---
app.delete('/api/friends/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await db.execute('DELETE FROM user_friends WHERE id = ?', [id]);
    return res.status(200).json({ success: true, message: 'Friend removed successfully!' });
  } catch (error) {
    console.error('❌ Delete Friend Error:', error.message);
    return res.status(500).json({ message: 'Error removing friend.' });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 Node.js server running on http://localhost:${PORT}`);
});