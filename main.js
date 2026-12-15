import express from 'express';
import mysql from 'mysql2/promise';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcrypt';
import cors from 'cors';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Middleware settings
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static assets like LoginRegister.css and other frontend pages smoothly
app.use(express.static(__dirname));

// 1. Configure the MariaDB connection pool
const pool = mysql.createPool({
    host: '127.0.0.1',
    port: 3306, // Switch to 3307 if you resolved your port collision here
    user: 'root',
    password: ' ', // ⚠️ Remember to type your real password here!
    database: 'test_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// ==========================================
// 2. PAGE ROUTING (Serving HTML Files)
// ==========================================

// Serve LoginRegister.html by default
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'LoginRegister.html'));
});

// Serve your home page dashboard layout
app.get('/home.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'home.html'));
});

// ==========================================
// 3. AUTHENTICATION API ENDPOINTS
// ==========================================

// Register Account Endpoint
app.post('/api/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        
        // Hash the password securely 
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Insert user credentials into MariaDB
        const sql = 'INSERT INTO users (name, email, password) VALUES (?, ?, ?)';
        await pool.query(sql, [name, email, hashedPassword]);
        
        res.json({ message: 'User registered successfully!' });
    } catch (error) {
        console.error(error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: 'Email profile is already registered.' });
        }
        res.status(500).json({ message: 'Registration encountered a database error.' });
    }
});

// Login Endpoint
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        // Look up user by email instead of username
        const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
        
        if (rows.length === 0) {
            return res.status(400).json({ message: 'No profile found with that email.' });
        }
        
        const user = rows[0];
        
        // Compare the submitted password against the hash
        const isMatch = await bcrypt.compare(password, user.password);
        
        if (isMatch) {
            res.json({ message: 'Login successful!' });
        } else {
            res.status(400).json({ message: 'Incorrect password entry.' });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Login process encountered an error.' });
    }
});

// Start the server on port 3000
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
