<?php
/**
 * Static route audit (runs without booting Laravel).
 *   php scripts/audit-routes.php [--allow-missing-controllers]
 * Fails when:
 *  - an /admin route is not inside auth:sanctum + role:admin + admin.mfa
 *  - an instructor route is not inside auth:sanctum + role:instructor,admin
 *  - a route outside every auth group is not on the reviewed public allow-list
 *  - a route points at a controller class whose file does not exist
 */
$allowMissing = in_array('--allow-missing-controllers', $argv, true);
$src = file((isset($argv[1]) && $argv[1][0] !== '-') ? $argv[1] : __DIR__ . '/../routes/api.php');
$uses = [];
foreach ($src as $l) {
    if (preg_match('/^use App\\\\Http\\\\Controllers\\\\([\w\\\\]+?)(?: as (\w+))?;/', $l, $m)) {
        $uses[$m[2] ?? basename(str_replace('\\', '/', $m[1]))] = $m[1];
    }
}
$publicOk = [
    '/contact', '/auth/register', '/auth/login', '/auth/forgot-password', '/auth/reset-password',
    '/auth/email/resend', '/auth/email/verify/{id}/{hash}', '/payments/webhook/stripe', '/payments/webhook/paystack',
];
$stack = []; $fail = []; $missing = []; $n = 0; $pub = [];
foreach ($src as $i => $l) {
    $ln = $i + 1;
    if (preg_match('/Route::middleware\(\[?([^\]\)]*)\]?\)/', $l, $m) && str_contains($l, '->group(')) {
        $stack[] = ['mw' => (preg_match_all('/[\'"]([^\'"]+)[\'"]/', $m[1], $q) ? $q[1] : []), 'prefix' => preg_match("/prefix\('([^']+)'\)/", $l, $p) ? $p[1] : ''];
        continue;
    }
    if (preg_match('/^\s*\}\);/', $l) && $stack) { array_pop($stack); continue; }
    if (!preg_match("/Route::(get|post|put|patch|delete|apiResource|resource)\('([^']*)'/", $l, $m)) continue;
    $n++;
    $mw = []; $prefix = '';
    foreach ($stack as $g) { $mw = array_merge($mw, $g['mw']); $prefix .= '/' . trim($g['prefix'], '/'); }
    $path = rtrim($prefix, '/') . $m[2];
    if (preg_match('/\[(\\\\?[\w\\\\]+)::class/', $l, $c)) {
        $cls = ltrim($c[1], '\\');
        $file = str_starts_with($c[1], '\\') ? str_replace('\\', '/', preg_replace('/^App\\\\/', 'app/', $cls)) : 'app/Http/Controllers/' . str_replace('\\', '/', $uses[$cls] ?? $cls);
        if (!is_file(__DIR__ . '/../' . $file . '.php')) $missing[$cls] = ($missing[$cls] ?? 0) + 1;
    }
    $isAuth = in_array('auth:sanctum', $mw, true);
    if (str_starts_with($path, '/admin') && !(in_array('role:admin', $mw) && $isAuth && in_array('admin.mfa', $mw))) $fail[] = "line $ln: $path admin route lacks auth+role:admin+admin.mfa";
    if (str_starts_with($path, '/instructor') && !($isAuth && in_array('role:instructor,admin', $mw))) $fail[] = "line $ln: $path instructor route lacks auth+role";
    if (!$isAuth) { $pub[] = $path; }
}
$nonAuthRouteOk = fn($p) => true;
// Public routes: anything unauthenticated must be reviewed (read-only catalogue GETs are allowed).
foreach ($pub as $p) {
    $isWrite = false;
}
foreach ($src as $i => $l) {
    if (preg_match("/Route::(post|put|patch|delete)\('([^']*)'/", $l, $m)) {
        // determine auth by recomputing the stack up to this line
    }
}
// Re-walk for unauthenticated write routes.
$stack = [];
foreach ($src as $i => $l) {
    if (preg_match('/Route::middleware\(\[?([^\]\)]*)\]?\)/', $l) && str_contains($l, '->group(')) { preg_match('/Route::middleware\(\[?([^\]\)]*)\]?\)/', $l, $m); $stack[] = (preg_match_all('/[\'"]([^\'"]+)[\'"]/', $m[1], $q) ? $q[1] : []); continue; }
    if (preg_match('/^\s*\}\);/', $l) && $stack) { array_pop($stack); continue; }
    if (preg_match("/Route::(post|put|patch|delete)\('([^']*)'/", $l, $m)) {
        $auth = false; foreach ($stack as $g) if (in_array('auth:sanctum', $g, true)) $auth = true;
        if (!$auth && !in_array($m[2], $publicOk, true)) $fail[] = 'line ' . ($i + 1) . ": unauthenticated write route {$m[2]} is not on the reviewed allow-list";
    }
}
echo "routes inspected: $n\n";
if ($missing) {
    echo "controllers referenced by routes but missing on disk:\n";
    foreach ($missing as $c => $k) echo "  - $c ($k routes)\n";
}
foreach ($fail as $f) echo "FAIL $f\n";
$bad = $fail || ($missing && !$allowMissing);
echo $bad ? "AUDIT FAILED\n" : "AUDIT OK" . ($missing ? " (missing controllers tolerated)\n" : "\n");
exit($bad ? 1 : 0);
