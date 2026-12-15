<?php
header('Content-Type: application/json');
session_start();

require_once 'db.php';

// Parse incoming JSON data
$data = json_decode(file_get_contents('php://input'), true);

if (!$data) {
    http_response_code(400);
    echo json_encode(['message' => 'Invalid JSON input.']);
    exit();
}

$action = $_GET['action'] ?? '';

// --- REGISTRATION ---
if ($action === 'register') {
    $fullName = trim($data['name'] ?? '');
    $email = filter_var(trim($data['email'] ?? ''), FILTER_VALIDATE_EMAIL);
    $password = $data['password'] ?? '';

    if (!$fullName || !$email || strlen($password) < 6) {
        http_response_code(400);
        echo json_encode(['message' => 'Please provide a valid name, email, and password (at least 6 characters).']);
        exit();
    }

    // Check if email already exists
    $stmt = $pdo->prepare('SELECT user_id FROM users WHERE email = ?');
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        http_response_code(409);
        echo json_encode(['message' => 'An account with this email already exists.']);
        exit();
    }

    // Hash password & insert user
    $passwordHash = password_hash($password, PASSWORD_BCRYPT);
    $stmt = $pdo->prepare('INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)');
    
    if ($stmt->execute([$fullName, $email, $passwordHash])) {
        // Auto-login user upon successful registration
        $_SESSION['user_id'] = $pdo->lastInsertId();
        $_SESSION['user_name'] = $fullName;

        http_response_code(201);
        echo json_encode(['message' => 'Registration successful!']);
    } else {
        http_response_code(500);
        echo json_encode(['message' => 'Failed to register user.']);
    }
    exit();
}

// --- LOGIN ---
if ($action === 'login') {
    $email = filter_var(trim($data['email'] ?? ''), FILTER_VALIDATE_EMAIL);
    $password = $data['password'] ?? '';

    if (!$email || !$password) {
        http_response_code(400);
        echo json_encode(['message' => 'Please fill in all fields.']);
        exit();
    }

    // Fetch user details
    $stmt = $pdo->prepare('SELECT user_id, full_name, password_hash FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if ($user && password_verify($password, $user['password_hash'])) {
        // Set session
        $_SESSION['user_id'] = $user['user_id'];
        $_SESSION['user_name'] = $user['full_name'];

        http_response_code(200);
        echo json_encode(['message' => 'Login successful!']);
    } else {
        http_response_code(401);
        echo json_encode(['message' => 'Invalid email or password.']);
    }
    exit();
}

http_response_code(404);
echo json_encode(['message' => 'Invalid endpoint action.']);