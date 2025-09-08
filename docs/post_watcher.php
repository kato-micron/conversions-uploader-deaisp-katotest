<?php
// docs/post_watcher.php
// 検証用の受信サンプル（安全・見やすさ重視）
// - POST だけ受け付け
// - JSON / フォーム両対応
// - 受信内容をファイルに保存（時刻＋ランダムID）
// - 最低限のバリデーションとエラー応答

declare(strict_types=1);

// CORS を許可したい場合は必要に応じて有効化
// header('Access-Control-Allow-Origin: *');
// header('Access-Control-Allow-Methods: POST, OPTIONS');
// if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

header('Content-Type: application/json; charset=utf-8');

function get_request_headers(): array {
    if (function_exists('getallheaders')) {
        $headers = getallheaders();
        return is_array($headers) ? $headers : [];
    }
    // Fallback for environments without getallheaders
    $headers = [];
    foreach ($_SERVER as $name => $value) {
        if (strpos($name, 'HTTP_') === 0) {
            $key = str_replace(' ', '-', ucwords(strtolower(str_replace('_', ' ', substr($name, 5)))));
            $headers[$key] = $value;
        }
    }
    return $headers;
}

function json_response(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(405, [ 'ok' => false, 'error' => 'Method Not Allowed (POST only)' ]);
}

$headers = get_request_headers();
$contentType = isset($headers['Content-Type']) ? strtolower($headers['Content-Type']) : '';
$raw = file_get_contents('php://input');
$receivedType = 'unknown';
$body = null;

if ($contentType && strpos($contentType, 'application/json') !== false) {
    $json = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        json_response(400, [ 'ok' => false, 'error' => 'Invalid JSON body' ]);
    }
    $body = $json;
    $receivedType = 'json';
} else {
    // フォーム（x-www-form-urlencoded / multipart）として受信
    $body = $_POST ?? [];
    // ファイル受信にも対応
    if (!empty($_FILES)) {
        $body['_files'] = $_FILES;
    }
    $receivedType = 'form';
}

// （任意）共有シークレットで簡易認証を行いたい場合
// $tokenExpected = getenv('POST_WATCHER_TOKEN') ?: '';
// $tokenProvided = $headers['X-Webhook-Token'] ?? ($_GET['token'] ?? '');
// if ($tokenExpected !== '' && $tokenProvided !== $tokenExpected) {
//     json_response(401, [ 'ok' => false, 'error' => 'Unauthorized (invalid token)' ]);
// }

// 保存先（サーバー側で書き込み可能な場所に変更推奨）
$logDir = __DIR__ . '/_logs';
if (!is_dir($logDir)) {
    @mkdir($logDir, 0775, true);
}
$id = date('Ymd_His') . '_' . bin2hex(random_bytes(4));
$file = $logDir . '/' . $id . '.json';

$record = [
    'time' => date('c'),
    'remote_addr' => $_SERVER['REMOTE_ADDR'] ?? 'unknown',
    'method' => $_SERVER['REQUEST_METHOD'] ?? 'unknown',
    'content_type' => $contentType,
    'headers' => $headers,
    'query' => $_GET ?? [],
    'received_type' => $receivedType,
    'body' => $body,
    'raw' => $receivedType === 'json' ? null : $raw, // JSONならrawは省略
];

file_put_contents($file, json_encode($record, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));

json_response(200, [
    'ok' => true,
    'id' => $id,
    'received' => $receivedType,
]);

