<?php
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $stmt = $pdo->query('SELECT * FROM students ORDER BY id DESC');
    echo json_encode(['students' => $stmt->fetchAll()]);
    exit;
}

if ($method === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input || empty($input['fullName']) || empty($input['email'])) {
        http_response_code(400);
        echo json_encode(['error' => 'fullName and email are required']);
        exit;
    }

    $stmt = $pdo->prepare(
        'INSERT INTO students
         (student_code, full_name, email, grade_level, section, guardian_name, guardian_phone, enrollment_date, gpa, attendance_rate, status)
         VALUES (:code, :name, :email, :grade, :section, :guardian, :phone, :enrolled, :gpa, :att, :status)'
    );

    $stmt->execute([
        ':code' => $input['studentCode'] ?? ('STU-' . date('Y') . '-' . rand(1000, 9999)),
        ':name' => trim($input['fullName']),
        ':email' => trim($input['email']),
        ':grade' => $input['gradeLevel'] ?? 'Grade 10',
        ':section' => $input['section'] ?? '10-A',
        ':guardian' => $input['guardianName'] ?? '',
        ':phone' => $input['guardianPhone'] ?? '',
        ':enrolled' => $input['enrollmentDate'] ?? date('Y-m-d'),
        ':gpa' => (float)($input['gpa'] ?? 3.5),
        ':att' => (float)($input['attendanceRate'] ?? 100.0),
        ':status' => $input['status'] ?? 'Active',
    ]);

    http_response_code(201);
    echo json_encode(['id' => $pdo->lastInsertId(), 'status' => 'created']);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
