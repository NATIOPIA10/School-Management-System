<?php
/**
 * Don Bosco High School & Preparatory — Laragon RBAC Accounts API
 * Super Admin creates/manages ALL roles.
 * Secretary creates/manages ONLY student and parent accounts.
 */
require_once __DIR__ . '/../config.php';

session_start([
    'cookie_httponly' => true,
    'cookie_samesite' => 'Lax',
]);

if (empty($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Please sign in.']);
    exit;
}

$actorStmt = $pdo->prepare("SELECT id, role, is_active FROM user_accounts WHERE id = :id LIMIT 1");
$actorStmt->execute([':id' => (int)$_SESSION['user_id']]);
$actor = $actorStmt->fetch();

if (!$actor || (int)$actor['is_active'] !== 1) {
    http_response_code(401);
    echo json_encode(['error' => 'Session invalid.']);
    exit;
}

$actorRole = $actor['role'];
if (!in_array($actorRole, ['super_admin', 'secretary'], true)) {
    http_response_code(403);
    echo json_encode(['error' => 'Permission denied.']);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    if ($actorRole === 'super_admin') {
        $rows = $pdo->query(
            "SELECT id, email, full_name, role, phone, title, office, is_active, created_at
             FROM user_accounts ORDER BY created_at DESC"
        )->fetchAll();
    } else {
        $rows = $pdo->query(
            "SELECT id, email, full_name, role, phone, title, office, is_active, created_at
             FROM user_accounts WHERE role IN ('student', 'parent') ORDER BY created_at DESC"
        )->fetchAll();
    }
    echo json_encode(['accounts' => $rows]);
    exit;
}

if ($method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
    $role = $body['role'] ?? '';
    $fullName = trim($body['fullName'] ?? '');
    $email = strtolower(trim($body['email'] ?? ''));
    $password = $body['password'] ?? '';
    $phone = trim($body['phone'] ?? '');

    $allowed = $actorRole === 'super_admin'
        ? ['super_admin', 'director', 'secretary', 'teacher', 'student', 'parent']
        : ['student', 'parent'];

    if (!in_array($role, $allowed, true)) {
        http_response_code(403);
        echo json_encode(['error' => 'You are not allowed to create this role.']);
        exit;
    }

    if (!$fullName || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
        http_response_code(400);
        echo json_encode(['error' => 'Valid full name, email, and 8+ character password are required.']);
        exit;
    }

    $stmt = $pdo->prepare(
        "INSERT INTO user_accounts (email, password_hash, full_name, role, phone, is_active, created_by_account_id)
         VALUES (:email, :hash, :name, :role, :phone, 1, :creator)"
    );
    $stmt->execute([
        ':email' => $email,
        ':hash' => password_hash($password, PASSWORD_DEFAULT),
        ':name' => $fullName,
        ':role' => $role,
        ':phone' => $phone,
        ':creator' => (int)$actor['id'],
    ]);

    http_response_code(201);
    echo json_encode(['id' => (int)$pdo->lastInsertId()]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed.']);
