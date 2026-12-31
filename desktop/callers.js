// ตัวเรียกฟังก์ชันจริงในไฟล์ของลูกค้า ทีละภาษา (same_results): อ่านงานจากไฟล์ JSON แล้วเขียนผลทีละบรรทัด เพื่อให้ผลของเคสก่อนหน้าไม่หายเมื่อโปรแกรมล้มกลางทาง
// ผลหนึ่งบรรทัด: { i, value, printed } หรือ { i, error: { type, message }, printed } · call เป็น "ชื่อ", "คลาส::เมธอด" หรือ "คลาส.เมธอด" (make = ค่าที่ใช้สร้างวัตถุ)
const JS = String.raw`
const fs = require('fs'), M = require('module'), { pathToFileURL } = require('url'), job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), out = fs.openSync(process.argv[3], 'a');
const conv = (v, d = 0) => { if (v === undefined || v === null) return null; const t = typeof v; if (t === 'number') return Number.isFinite(v) ? v : String(v); if (t === 'bigint') return String(v); if (t === 'function' || t === 'symbol') return String(v).slice(0, 80); if (t !== 'object' || d > 12) return v; if (typeof v.toJSON === 'function') return conv(v.toJSON(), d + 1); if (Buffer.isBuffer(v)) return v.toString('utf8'); if (v instanceof Map) return Object.fromEntries([...v].map(([k, x]) => [k, conv(x, d + 1)])); if (v instanceof Set) return [...v].map(x => conv(x, d + 1)); if (Array.isArray(v)) return Array.from(v, x => conv(x, d + 1)); if (typeof v[Symbol.iterator] === 'function') return Array.from(v).slice(0, 10000).map(x => conv(x, d + 1)); return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, conv(x, d + 1)])); };
const real = process.stdout.write.bind(process.stdout); let said = ''; process.stdout.write = s => { said += s; return true; };
const comp = M.prototype._compile; M.prototype._compile = function (src, f, ...r) { return comp.call(this, f === job.file ? src + '\n;try{module.exports.__kyb=n=>eval(n)}catch{}' : src, f, ...r); };
(async () => {
  let m; try { m = require(job.file); } catch (e) { if (!/ERR_REQUIRE_ESM|ERR_REQUIRE_ASYNC_MODULE/.test(e.code || '') && !/import statement|Unexpected token 'export'|Cannot use import/.test(e.message)) throw e; m = await import(pathToFileURL(job.file).href); }
  const own = n => { for (const o of [m, m && m.default]) if (o && o[n] !== undefined) return o[n]; try { return m.__kyb(n); } catch { return undefined; } };
  const find = (c, make) => { const p = String(c).split(/::|\.|->/); let o = own(p[0]), self = null; if (p.length === 1 && o === undefined && typeof m === 'function' && (!m.name || m.name === p[0])) o = m; if (p.length === 1 && o === undefined && m && typeof m.default === 'function' && (!m.default.name || m.default.name === p[0])) o = m.default; for (const k of p.slice(1)) { if (typeof o === 'function' && o[k] === undefined && o.prototype && k in o.prototype) o = new o(...(make || [])); self = o; o = o == null ? undefined : o[k]; } if (typeof o !== 'function') throw Object.assign(new Error('NO SUCH FUNCTION: ' + c + ' is not in this file'), { none: true }); return a => o.apply(self, a); };
  for (let i = job.from; i < job.cases.length; i++) { const c = job.cases[i]; said = ''; fs.writeSync(out, JSON.stringify({ i, start: 1 }) + '\n'); let r; try { r = { i, value: conv(await find(c.call, c.make)(c.args || [])) }; } catch (e) { r = { i, error: { type: (e && e.constructor && e.constructor.name) || 'Error', message: String((e && e.message) || e).slice(0, 500), none: e && e.none } }; } if (said) r.printed = said; fs.writeSync(out, JSON.stringify(r) + '\n'); }
  process.exit(0);
})().catch(e => { process.stderr.write(String((e && e.stack) || e)); process.exit(3); });
`;
const PYTHON = String.raw`
import sys, json, os, io, importlib, importlib.util, contextlib, inspect, math, datetime, decimal, dataclasses, asyncio, enum
job = json.load(open(sys.argv[1], encoding='utf-8')); out = open(sys.argv[2], 'a', encoding='utf-8')
def put(o): out.write(json.dumps(o, ensure_ascii=False) + '\n'); out.flush()
def conv(v, d=0):
    if v is None or isinstance(v, (bool, str)): return v
    if isinstance(v, enum.Enum): return conv(v.value, d + 1)
    if isinstance(v, int): return v if abs(v) < 2 ** 53 else str(v)
    if isinstance(v, float): return v if math.isfinite(v) else {'nan': 'NaN', 'inf': 'Infinity', '-inf': '-Infinity'}[str(v)]
    if isinstance(v, decimal.Decimal): return str(v)
    if isinstance(v, (datetime.datetime, datetime.date, datetime.time)): return v.isoformat()
    if isinstance(v, (bytes, bytearray)): return bytes(v).decode('utf-8', 'replace')
    if d > 12: return str(v)
    if isinstance(v, dict): return {str(k.value if isinstance(k, enum.Enum) else k): conv(x, d + 1) for k, x in v.items()}
    if isinstance(v, (set, frozenset)): return sorted((conv(x, d + 1) for x in v), key=str)
    if isinstance(v, tuple) and hasattr(v, '_asdict'): return conv(v._asdict(), d + 1)
    if isinstance(v, (list, tuple)): return [conv(x, d + 1) for x in v]
    if dataclasses.is_dataclass(v) and not isinstance(v, type): return conv(dataclasses.asdict(v), d + 1)
    if inspect.isgenerator(v) or isinstance(v, (map, filter, zip, range)): return [conv(x, d + 1) for _, x in zip(range(10000), v)]
    if hasattr(v, '__dict__'): return conv({k: x for k, x in vars(v).items() if not k.startswith('_')}, d + 1)
    return str(v)
class Missing(Exception): pass
f, root = job['file'], job['root']; sys.path[:0] = [root, os.path.dirname(f)]; rel = os.path.splitext(os.path.relpath(f, root))[0].split(os.sep); mod = None
if len(rel) > 1 and all(p.isidentifier() for p in rel) and os.path.exists(os.path.join(os.path.dirname(f), '__init__.py')): mod = importlib.import_module('.'.join(rel))
if mod is None:
    spec = importlib.util.spec_from_file_location(rel[-1] if rel[-1].isidentifier() else 'kyber_target', f); mod = importlib.util.module_from_spec(spec); sys.modules[spec.name] = mod
    with contextlib.redirect_stdout(io.StringIO()): spec.loader.exec_module(mod)
def find(c, make):
    p = [x for x in c.replace('::', '.').replace('->', '.').split('.') if x]; o = getattr(mod, p[0], None)
    for k in p[1:]:
        if isinstance(o, type):
            raw = inspect.getattr_static(o, k, None)
            if raw is not None and not isinstance(raw, (staticmethod, classmethod, type)): o = o(*(make or []))
        o = getattr(o, k, None)
    if not callable(o): raise Missing('NO SUCH FUNCTION: ' + c + ' is not in this file')
    return o
for i in range(job['from'], len(job['cases'])):
    c = job['cases'][i]; said = io.StringIO(); put({'i': i, 'start': 1})
    try:
        with contextlib.redirect_stdout(said):
            v = find(c['call'], c.get('make'))(*(c.get('args') or []))
            if inspect.iscoroutine(v): v = asyncio.run(v)
            r = {'i': i, 'value': conv(v)}
    except Missing as e: r = {'i': i, 'error': {'type': 'Missing', 'message': str(e), 'none': True}}
    except SystemExit as e: r = {'i': i, 'error': {'type': 'SystemExit', 'message': str(e.code)}}
    except Exception as e: r = {'i': i, 'error': {'type': type(e).__name__, 'message': str(e)[:500]}}
    if said.getvalue(): r['printed'] = said.getvalue()
    put(r)
`;
const PHP = String.raw`<?php
error_reporting(E_ALL & ~E_DEPRECATED & ~E_NOTICE & ~E_WARNING); ini_set('display_errors', 'stderr'); $kyb = json_decode(file_get_contents($argv[1]), true); $kybOut = fopen($argv[2], 'a'); chdir($kyb['cwd']);
function kyb_put($o) { global $kybOut; fwrite($kybOut, json_encode($o, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PARTIAL_OUTPUT_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE) . "\n"); fflush($kybOut); }
function kyb_conv($v, $d = 0) { if (is_float($v) && !is_finite($v)) return is_nan($v) ? 'NaN' : ($v > 0 ? 'Infinity' : '-Infinity'); if ($d > 12) return null; if ($v instanceof JsonSerializable) return kyb_conv($v->jsonSerialize(), $d + 1); if ($v instanceof DateTimeInterface) return $v->format('c'); if ($v instanceof UnitEnum) return $v instanceof BackedEnum ? $v->value : $v->name; if ($v instanceof Traversable) return kyb_conv(iterator_to_array($v), $d + 1); if (is_object($v)) $v = get_object_vars($v); if (is_array($v)) return array_map(fn($x) => kyb_conv($x, $d + 1), $v); return is_resource($v) ? null : $v; }
function kyb_find($c, $make) { $p = preg_split('/::|->|\./', $c); if (count($p) === 1) { if (!function_exists($p[0])) throw new Exception('NO SUCH FUNCTION: ' . $c . ' is not in this file'); return $p[0]; } if (!class_exists($p[0]) || !method_exists($p[0], $p[1])) throw new Exception('NO SUCH FUNCTION: ' . $c . ' is not in this file'); $m = new ReflectionMethod($p[0], $p[1]); $o = $m->isStatic() ? null : new $p[0](...($make ?? [])); if (!$m->isPublic()) $m->setAccessible(true); return fn(...$a) => $m->invokeArgs($o, $a); }
ob_start(); if (is_file($kyb['root'] . '/vendor/autoload.php')) require_once $kyb['root'] . '/vendor/autoload.php'; require_once $kyb['file']; while (ob_get_level()) ob_end_clean();
for ($kybI = $kyb['from']; $kybI < count($kyb['cases']); $kybI++) { $kybC = $kyb['cases'][$kybI]; kyb_put(['i' => $kybI, 'start' => 1]); ob_start(); $kybL = ob_get_level(); try { $kybR = ['i' => $kybI, 'value' => kyb_conv(kyb_find($kybC['call'], $kybC['make'] ?? null)(...array_values($kybC['args'] ?? [])))]; } catch (Throwable $e) { $kybR = ['i' => $kybI, 'error' => ['type' => get_class($e), 'message' => mb_substr($e->getMessage(), 0, 500), 'none' => str_starts_with($e->getMessage(), 'NO SUCH FUNCTION')]]; } $kybP = ''; while (ob_get_level() >= $kybL) $kybP = ob_get_clean() . $kybP; if ($kybP !== '') $kybR['printed'] = $kybP; kyb_put($kybR); }
`;
const RUBY = String.raw`
require 'json'; require 'stringio'; require 'bigdecimal'; require 'set'; require 'time'
KYB = JSON.parse(File.read(ARGV[0], encoding: 'utf-8')); KYB_OUT = File.open(ARGV[1], 'a:utf-8')
def kyb_put(o) KYB_OUT.puts(JSON.generate(o)); KYB_OUT.flush end
def kyb_conv(v, d = 0)
  case v
  when nil, true, false, Integer, String then v
  when Float then v.finite? ? v : (v.nan? ? 'NaN' : v > 0 ? 'Infinity' : '-Infinity')
  when BigDecimal then v.to_s('F')
  when Symbol then v.to_s
  when Time then v.iso8601
  when Hash then v.map { |k, x| [k.to_s, kyb_conv(x, d + 1)] }.to_h
  when Struct then kyb_conv(v.to_h, d + 1)
  when Enumerable then v.first(10000).map { |x| kyb_conv(x, d + 1) }
  else d > 12 ? v.to_s : v.respond_to?(:to_h) ? kyb_conv(v.to_h, d + 1) : v.instance_variables.empty? ? v.to_s : v.instance_variables.map { |k| [k.to_s.delete('@'), kyb_conv(v.instance_variable_get(k), d + 1)] }.to_h end
end
class KybMissing < StandardError; end
def kyb_call(c, make, args)
  p = c.split(/::(?=[a-z_]\w*[?!]?$)|\.|->|#/); if p.length == 1 then raise KybMissing, "NO SUCH FUNCTION: #{c} is not in this file" unless Object.private_method_defined?(p[0]) || Object.method_defined?(p[0]); return Object.new.send(p[0], *args) end
  o = Object.const_get(p[0]) rescue raise(KybMissing, "NO SUCH FUNCTION: #{c} is not in this file"); return o.send(p[1], *args) if o.respond_to?(p[1], true) && !(o.is_a?(Class) && o.method_defined?(p[1])); raise KybMissing, "NO SUCH FUNCTION: #{c} is not in this file" unless o.is_a?(Class) && (o.method_defined?(p[1]) || o.private_method_defined?(p[1])); o.new(*(make || [])).send(p[1], *args)
end
$stdout = StringIO.new; $LOAD_PATH.unshift(KYB['root'], File.dirname(KYB['file'])); load KYB['file']
(KYB['from']...KYB['cases'].length).each do |i|
  c = KYB['cases'][i]; $stdout = StringIO.new; kyb_put({ i: i, start: 1 })
  begin r = { i: i, value: kyb_conv(kyb_call(c['call'], c['make'], c['args'] || [])) }
  rescue KybMissing => e then r = { i: i, error: { type: 'Missing', message: e.message, none: true } }
  rescue SystemExit, StandardError, ScriptError => e then r = { i: i, error: { type: e.class.name, message: e.message[0, 500] } } end
  r[:printed] = $stdout.string unless $stdout.string.empty?; kyb_put(r)
end
`;
const win = process.platform === 'win32', exe = n => (win ? n + '.exe' : n), PY = exe(win ? 'python' : 'python3'); // .exe ตรง ๆ: ไม่ผ่าน shell ชื่อโฟลเดอร์ที่มีช่องว่างจึงไม่พัง
/** นามสกุล → { ชื่อภาษา, โปรแกรม, อาร์กิวเมนต์ก่อนไฟล์, นามสกุลตัวเรียก, โค้ด } · ไม่มีในนี้ = ต้องเทียบผ่านคำสั่งหรือเซิร์ฟเวอร์ */
const CALLERS = [[/\.(?:js|cjs|mjs)$/i, { name: 'node', bin: 'node', pre: ['--no-warnings'], ext: 'cjs', code: JS }], [/\.[cm]?ts$/i, { name: 'node', bin: 'node', pre: ['--no-warnings', '--experimental-strip-types'], ext: 'cjs', code: JS }], [/\.py$/i, { name: 'python', bin: PY, pre: [], ext: 'py', code: PYTHON }], [/\.php$/i, { name: 'php', bin: exe('php'), pre: [], ext: 'php', code: PHP }], [/\.rb$/i, { name: 'ruby', bin: exe('ruby'), pre: [], ext: 'rb', code: RUBY }]];
module.exports = { callerOf: f => CALLERS.find(([re]) => re.test(String(f)))?.[1] || null };
