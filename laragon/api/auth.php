<?php
/**
 * Don Bosco High School & Preparatory — Laragon Auth API
 * Supports: GET ?action=status, POST ?action=bootstrap, POST ?action=login
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';
$body = json_decode(file_get_contents('php://input'), true) ?: [];

if ($method === 'GET' && $action === 'status') {
    $count = (int)$pdo->query("SELECT COUNT(*) FROM user_accounts WHERE role = 'super_admin'")->fetchColumn();
    echo json_encode(['needsBootstrap' => $count === 0]);
    exit;
}

if ($method === 'POST' && $action === 'bootstrap') {
    $count = (int)$pdo->query("SELECT COUNT(*) FROM user_accounts WHERE role = 'super_admin'")->fetchColumn();
    if ($count > 0) {
        http_response_code(409);
        echo json_encode(['error' => 'A Super Admin account already exists.']);
        exit;
    }

    $fullName = trim($body['fullName'] ?? '');
    $email = strtolower(trim($body['email'] ?? ''));
    $password = $body['password'] ?? '';

    if (!$fullName || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
        http_response_code(400);
        echo json_encode(['error' => 'Valid name, email, and 8+ character password are required.']);
        exit;
    }

    $stmt = $pdo->prepare(
        "INSERT INTO user_accounts (email, password_hash, full_name, role, title, is_active)
         VALUES (:email, :hash, :name, 'super_admin', 'System Super Administrator', 1)"
    );
    $stmt->execute([
        ':email' => $email,
        ':hash' => password_hash($password, PASSWORD_DEFAULT),
        ':name' => $fullName,
    ]);

    http_response_code(201);
    echo json_encode(['ok' => true, 'id' => (int)$pdo->lastInsertId(), 'role' => 'super_admin']);
    exit;
}

if ($method === 'POST' && $action === 'login') {
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax',
    ]);

    $email = strtolower(trim($body['email'] ?? ''));
    $password = $body['password'] ?? '';

    $stmt = $pdo->prepare("SELECT * FROM user_accounts WHERE email = :email LIMIT 1");
    $stmt->execute([':email' => $email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Invalid email or password.']);
        exit;
    }
    if ((int)$user['is_active'] !== 1) {
        http_response_code(403);
        echo json_encode(['error' => 'Account suspended.']);
        exit;
    }

    $_SESSION['user_id'] = (int)$user['id'];
    $_SESSION['role'] = $user['role'];

    unset($user['password_hash']);
    echo json_encode(['user' => $user]);
    exit;
}

http_response_code(400);
echo json_encode(['error' => 'Invalid auth action.']);
