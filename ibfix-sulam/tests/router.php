<?php
// Test router for `php -S`: does what sulam/.htaccess does on the real server (Apache / LiteSpeed).
$path = (string)parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('#^/sulam/cache(/|$)#', $path)) { http_response_code(403); echo 'Forbidden'; return true; }
if ($path === '/sulam' || strpos($path, '/sulam/') === 0) { require __DIR__ . '/../sulam/index.php'; return true; }
if ($path === '/.well-known/assetlinks.json') { header('Content-Type: application/json'); readfile(__DIR__ . '/../well-known/assetlinks.json'); return true; }
http_response_code(404); echo 'not part of /sulam'; return true;
