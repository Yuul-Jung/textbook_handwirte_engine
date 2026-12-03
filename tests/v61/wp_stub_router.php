<?php
// 시험용 최소 WordPress 흉내: yj-live-class 플러그인을 그대로 불러 ajax와 교재 쪽 필터를 돌린다.
define('ABSPATH', __DIR__ . '/'); define('HOUR_IN_SECONDS', 3600); define('DAY_IN_SECONDS', 86400);
$GLOBALS['hooks'] = array();
function add_action($h, $cb, $p = 10, $n = 1) { $GLOBALS['hooks'][$h][$p][] = array($cb, $n); }
function add_filter($h, $cb, $p = 10, $n = 1) { add_action($h, $cb, $p, $n); }
function apply_filters($h, $v, ...$args) { $hs = $GLOBALS['hooks'][$h] ?? array(); ksort($hs); foreach ($hs as $list) foreach ($list as $c) $v = call_user_func_array($c[0], array_slice(array_merge(array($v), $args), 0, $c[1])); return $v; }
function do_action($h) { $hs = $GLOBALS['hooks'][$h] ?? array(); ksort($hs); foreach ($hs as $list) foreach ($list as $c) call_user_func($c[0]); }
function stub_user() { $u = $_COOKIE['stubuser'] ?? ''; return $u === 'teacher' ? 1 : ($u === 'student' ? 2 : 0); }
function is_user_logged_in() { return stub_user() > 0; }
function get_current_user_id() { return stub_user(); }
function nocache_headers() { header('Cache-Control: no-store'); }
function wp_unslash($v) { return $v; }
function check_ajax_referer($a, $f, $die) { return ($_REQUEST[$f] ?? '') === 'nonce-' . $a . '-' . stub_user(); }
function wp_create_nonce($a) { return 'nonce-' . $a . '-' . stub_user(); }
function admin_url($p = '') { return 'http://127.0.0.1:8770/wp-admin/' . $p; }
function wp_json_encode($v, $f = 0) { return json_encode($v, $f); }
function status_header($c) { http_response_code($c); }
function wp_upload_dir($a = null, $b = true) { return array('basedir' => __DIR__ . '/uploads'); }
function wp_salt($s) { return 'stub-salt'; }
function wp_date($f) { return $_COOKIE['stubday'] ?? date($f); }
function wp_mkdir_p($d) { return is_dir($d) || mkdir($d, 0775, true); }
function wp_generate_password($n) { return substr(bin2hex(random_bytes(8)), 0, $n); }
function esc_url($u) { return htmlspecialchars($u, ENT_QUOTES); } function esc_attr($u) { return htmlspecialchars($u, ENT_QUOTES); } function esc_html($u) { return htmlspecialchars($u, ENT_QUOTES); }
class YJ_Course_Access { static function is_master($u = 0) { return ($u ?: stub_user()) === 1; } static function can_view($c, $u = 0) { return ($u ?: stub_user()) > 0; } }
require '/home/claude/engworks_920/wp-plugin/yj-live-class/yj-live-class.php';
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if ($path === '/wp-admin/admin-ajax.php') {
    if (($_COOKIE['stubdown'] ?? '') === '1' && ($_REQUEST['action'] ?? '') === 'yj_ink_save') { http_response_code(503); echo '{"error":"down"}'; exit; }
    $a = $_REQUEST['action'] ?? '';
    if (stub_user()) do_action('wp_ajax_' . $a); else do_action('wp_ajax_nopriv_' . $a);
    http_response_code(400); echo '0'; exit;
}
if (preg_match('#^/learn/courses/amd_soc_p1/(.+)$#', $path, $m)) {
    $f = realpath('/home/claude/amd_soc_p1/' . $m[1]);
    if (!$f || strpos($f, '/home/claude/amd_soc_p1/') !== 0 || !is_file($f)) { http_response_code(404); exit; }
    if (substr($f, -5) === '.html') {
        $html = file_get_contents($f);
        if (($_COOKIE['stubedit'] ?? '') === '1') $html = preg_replace('/이 장의 회로는/u', '이 장에서 만드는 회로는', $html, 1);
        header('Content-Type: text/html; charset=utf-8');
        echo apply_filters('yj_course_html', $html, 'amd_soc_p1', false); exit;
    }
    $types = array('css' => 'text/css', 'js' => 'application/javascript', 'svg' => 'image/svg+xml', 'png' => 'image/png', 'woff2' => 'font/woff2', 'json' => 'application/json');
    header('Content-Type: ' . ($types[pathinfo($f, PATHINFO_EXTENSION)] ?? 'application/octet-stream')); readfile($f); exit;
}
http_response_code(404);
