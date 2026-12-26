package dev.hypatir.kyber.dots

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.ceil
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.random.Random

/** แสงเต็มจอของหน้าเริ่ม */
class FieldModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("KyberField")
    View(FieldView::class) {
      Prop("stops") { v: FieldView, x: List<Int> -> v.stops = x }
      Prop("haze") { v: FieldView, x: Int -> v.haze = x }
      Prop("dark") { v: FieldView, x: Boolean -> v.dark = x }
      Prop("source") { v: FieldView, x: List<Double> -> v.source = x }
      Prop("quiet") { v: FieldView, x: List<Double> -> v.quiet = x }
      Prop("power") { v: FieldView, x: Double -> v.power = x.toFloat() }
      Prop("lit") { v: FieldView, x: Boolean -> v.lit = x }
      Prop("still") { v: FieldView, x: Boolean -> v.still = x }
      Prop("stir") { v: FieldView, _: Int -> v.stir() }
      Prop("ripple") { v: FieldView, x: Int -> v.ripple(x) }
    }
  }
}

/**
 * พอร์ตจาก lightField() ใน astracode/public/v1.js: ชิดช่องพิมพ์ = แน่นและเข้มสุด ไกลออกไปจางจนดับ คลื่นขอบคมเดินขึ้นไปเรื่อย ๆ
 * วาดลงภาพเล็ก 3×3 พิกเซลต่อช่อง (จุด 2×2) แล้วขยาย: ทั้งจอเป็นการวาดสองครั้งไม่ว่ามีกี่พันจุด
 */
class FieldView(context: Context, appContext: AppContext) : LightView(context, appContext) {
  private companion object { const val HZ = 5 }
  private class Spark(val x: Float, val y: Float, val nx: Float, val ny: Float, val v: Float, var t: Float, val life: Float, val k: Float)
  private class Ring(val t: Float, val a: Float)

  private var c = 0; private var r = 0; private var n = 0; private var hc = 0; private var hr = 0
  private var pitch = 6f; private var pitchPx = 12
  private var d = FloatArray(0); private var a = FloatArray(0); private var s = FloatArray(0); private var v = FloatArray(0); private var e = FloatArray(0); private var inside = FloatArray(0); private var calm = FloatArray(0)
  private var hv = FloatArray(0); private var hd = FloatArray(0)
  private var px = IntArray(0); private var hpx = IntArray(0)
  private var dots: Bitmap? = null; private var fog: Bitmap? = null
  private val sharp = Paint().apply { isFilterBitmap = false; isDither = false }
  private val smooth = Paint().apply { isFilterBitmap = true }
  private var lut = IntArray(256)
  private var up1 = 1f; private var box = Box(0f, 0f, 1f, 1f, 1f)
  private var ext = 0f; private var from = 0f; private var goal = 1f; private var step = 0f; private var span = 1.15f
  private var pw = 0.5f; private var sleepAt = 20f; private var clock = 0f; private var busyTill = 1f
  private val sparks = ArrayList<Spark>(); private val rings = ArrayList<Ring>()
  private var first = true

  var stops: List<Int> = emptyList()
    set(x) { if (x != field) { field = x; lut = ramp(x); stir() } }
  var haze = 0
    set(x) { field = x; stir() }
  var dark = false
    set(x) { field = x; stir() }
  /** กรอบช่องพิมพ์ x, y, กว้าง, สูง, มุม (dp) */
  var source: List<Double> = emptyList()
    set(x) { if (x != field && x.size == 5) { field = x; lay() } }
  /** ที่ต้องเว้นแสง (ตัวหนังสือ ผลึก): x, y, กว้าง, สูง, มุม, เว้นรอบ, ระยะจาง ต่อกันไป */
  var quiet: List<Double> = emptyList()
    set(x) { if (x != field) { field = x; hush(); stir() } }
  var power = 0.5f
    set(x) { if (x != field) { if (first) pw = x; field = x; stir() } }
  /** true = แผ่เต็มจอ · false = ดูดกลับเข้าช่องพิมพ์ */
  var lit = true
    set(x) { if (x != field) { field = x; from = ext; goal = if (x) 1f else 0f; step = 0f; span = if (x) 1.15f else 1f; sparks.clear(); stir(span + 0.2f) } }

  fun stir(sec: Float = 0.7f) { busyTill = max(busyTill, clock + sec); sleepAt = clock + 20f; wake() }
  private var rippled = 0
  fun ripple(x: Int) { if (x == rippled) return; rippled = x; if (still || ext < 0.5f) return; if (rings.size > 3) rings.removeAt(0); rings.add(Ring(time, 0.5f)); stir(1.5f) }

  override fun onSizeChanged(w: Int, h: Int, ow: Int, oh: Int) { super.onSizeChanged(w, h, ow, oh); lay() }

  /** ขนาดจอหรือกรอบเปลี่ยน: คิดระยะของทุกช่องใหม่ครั้งเดียว ระหว่างเล่นไม่ต้องคิดซ้ำ */
  private fun lay() {
    if (width == 0 || height == 0 || source.size != 5) return
    pitchPx = max(3, (6 * density / 3).roundToInt() * 3)
    while (width.toLong() * height / (pitchPx.toLong() * pitchPx) > 60_000) pitchPx += 3
    pitch = pitchPx / density
    val nc = ceil(width / pitchPx.toFloat()).toInt(); val nr = ceil(height / pitchPx.toFloat()).toInt()
    if (nc != c || nr != r) {
      c = nc; r = nr; n = c * r
      d = FloatArray(n); a = FloatArray(n); s = FloatArray(n); v = FloatArray(n); e = FloatArray(n); inside = FloatArray(n); calm = FloatArray(n)
      hc = ceil(c / HZ.toFloat()).toInt(); hr = ceil(r / HZ.toFloat()).toInt(); hv = FloatArray(hc * hr); hd = FloatArray(hc * hr)
      px = IntArray(n * 9); hpx = IntArray(hc * hr); sparks.clear()
      dots = Bitmap.createBitmap(c * 3, r * 3, Bitmap.Config.ARGB_8888); fog = Bitmap.createBitmap(hc, hr, Bitmap.Config.ARGB_8888)
      for (i in 0 until n) a[i] = Blue.at(i % c, i / c)
    }
    val b = Box(source[0].toFloat(), source[1].toFloat(), source[2].toFloat(), source[3].toFloat(), source[4].toFloat()); box = b
    up1 = max(120f, b.y); val w1 = max(0.0066f, 5.2f / (width / density))
    for (i in 0 until n) {
      val x = (i % c + 0.5f) * pitch; val y = (i / c + 0.5f) * pitch; val q = b.distance(x, y)
      e[i] = clamp((x - b.x) / (b.w - b.h * 0.5f)); d[i] = max(0f, q) * (1.14f - 0.24f * e[i]); inside[i] = soft((-q - 1) / 11)
      s[i] = 0.56f * sin(x * w1 + 1.1f) + 0.3f * sin(x * w1 * 2.3f - y * 0.006f + 0.4f) + 0.14f * sin((x + y) * 0.013f + 2)
    }
    hush()
    for (i in hd.indices) hd[i] = b.distance((i % hc + 0.5f) * HZ * pitch, (i / hc + 0.5f) * HZ * pitch)
    stir(1f)
  }

  private fun hush() {
    val zones = quiet.map { it.toFloat() }.chunked(7).filter { it.size == 7 }.map { Triple(Box(it[0], it[1], it[2], it[3], it[4]), it[5], max(1f, it[6])) }
    for (i in 0 until n) { var k = 1f; for ((z, pad, fade) in zones) k *= soft((z.distance((i % c + 0.5f) * pitch, (i / c + 0.5f) * pitch) - pad) / fade); calm[i] = k }
  }

  private fun put(i: Int, col: Int) { val w = c * 3; val j = (i / c) * 3 * w + (i % c) * 3; px[j] = col; px[j + 1] = col; px[j + w] = col; px[j + w + 1] = col }

  override fun advance(dt: Float): Float {
    clock += dt
    if (n == 0 || stops.isEmpty()) return -1f
    first = false
    if (goal != ext) { step += dt / span; ext = if (step >= 1 || still) goal else lerp(from, goal, if (step < 0.5f) 4 * step * step * step else 1 - (-2 * step + 2).pow(3) / 2) }
    val live = paint(dt)
    if (still) return if (live) 0f else -1f
    if (goal != ext || clock < busyTill || rings.isNotEmpty()) return 0f
    return if (ext > 0 && clock < sleepAt) 1f / 15 else -1f // ไม่มีใครแตะ 20 วินาที: แสงนิ่ง ประหยัดแบต
  }

  private fun paint(dt: Float): Boolean {
    val moving = goal != ext; pw += if (still) power - pw else (power - pw) * min(1f, dt * 4.5f)
    val reach = up1 * lerp(0.24f, 0.76f, pw) * ext; val inv = 1 / max(1f, reach); val up = if (still) 1f else min(1f, dt * 11); val dn = if (still) 1f else min(1f, dt * 9)
    val now = time; val turn = now * 0.075f; val deep = lerp(0.72f, 1f, pw); var live = false
    val t0 = if (dark) 0.06f else 0.02f; val t1 = if (dark) 0.98f else 1f; val off = if (dark) 0x42443F else 0xC8C5BB; val offA = if (dark) 0.5f else 0.34f; val glow = if (dark) 0.5f else 0.62f
    rings.removeAll { now - it.t >= 1.5f }
    hv.fill(0f)
    for (i in 0 until n) {
      val di = d[i]; val u = di * inv * (1 - 0.11f * s[i])
      if (u >= 1.12f && v[i] == 0f) { put(i, 0); continue }
      var on = 0f; var tone = 0f
      if (u < 1) {
        val k = if (u < 0) 1f else 1 - u; val w = fract(u * 2.7f - turn + s[i] * 0.36f); val crest = w * w * w // 0 หลังคลื่น → 1 ที่ขอบหน้า แล้วตกทันที
        var x = k * k * (1.5f - 0.5f * k) * (0.36f + 0.64f * w) + 0.66f * sqrt(k) * crest * soft(k * 7); if (u < 0.34f) x = lerp(1.1f, x, soft((u - 0.06f) / 0.28f))
        tone = k.pow(1.35f) * (0.74f + 0.26f * e[i]) + 0.1f * crest * k
        val m = inside[i]
        if (m > 0) { val q = e[i]; val wv = 0.5f + 0.5f * sin(q * 15 - now * 1.5f + s[i]); x = lerp(x, 0.22f + 0.8f * q.pow(1.4f) + 0.26f * wv * (1 - 0.5f * q), m); tone = lerp(tone, 0.1f + 0.32f * q.pow(1.6f) + 0.08f * wv, m) }
        if (moving && u > 0.86f) { val z = (u - 0.86f) / 0.14f; x += 0.8f * z; tone += 0.3f * z }
        for (g in rings) { val z = (di - (now - g.t) * 560) / 36; if (z > -2.4f && z < 2.4f) { val q = g.a * exp(-z * z) * (1 - (now - g.t) / 1.5f); x += q; tone += 0.25f * q * (1 - m) } }
        x *= calm[i]; on = if (x < 0.02f) 0f else soft((x - a[i]) / 0.14f + 0.5f) * min(1f, calm[i] * 3)
      }
      var z = v[i]; z += (on - z) * (if (on > z) up else dn); if (kotlin.math.abs(on - z) > 0.02f) live = true else z = on; v[i] = z
      var col = 0
      if (z > 0.015f) { val k = clamp(t0 + (t1 - t0) * tone * deep + (a[(i * 7 + 13) % n] - 0.5f) * 0.13f); col = ((255 * z).roundToInt() shl 24) or lut[(k * 255).toInt()] }
      else if (u < 1.12f) col = ((255 * offA * soft((1.12f - u) / 0.85f) * calm[i]).roundToInt() shl 24) or off // ช่องที่ดับจางหายไปเมื่อไกลแสง
      put(i, col)
      hv[(i / c / HZ) * hc + (i % c) / HZ] += z * (0.3f + 0.7f * tone)
    }
    if (!moving && ext > 0.9f) drift(dt, inv, t0)
    dots!!.setPixels(px, 0, c * 3, 0, 0, c * 3, r * 3)
    val gl = glow * lerp(0.45f, 1f, pw) * min(1f, ext * 2.4f)
    for (i in hv.indices) { val q = max(0f, hd[i]) / 80; val k = 0.55f + 0.45f * clamp((((i % hc) + 0.5f) * HZ * pitch - box.x) / box.w); hpx[i] = ((255 * min(0.95f, hv[i] / (HZ * HZ) * 0.2f + gl * k * exp(-q * q))).roundToInt() shl 24) or (haze and 0xFFFFFF) }
    fog!!.setPixels(hpx, 0, hc, 0, 0, hc, hr)
    return live
  }

  /** ประกายที่หลุดพ้นขอบคลื่น: ไม่กี่จุด ลอยออกจากช่องพิมพ์แล้วดับ */
  private fun drift(dt: Float, inv: Float, t0: Float) {
    val most = lerp(3f, 24f, pw).roundToInt()
    if (!still) { sparks.removeAll { it.t += dt; it.t >= it.life }; if (sparks.size < most && Random.nextFloat() < dt * 14) spark(inv, t0, 0f) }
    else if (sparks.isEmpty()) for (k in 0 until most * 4) { if (sparks.size >= most * 0.6f) break; spark(inv, t0, 0.3f) }
    for (p in sparks) {
      val m = p.t / p.life; val x = p.x + p.nx * p.v * p.t; val y = p.y + p.ny * p.v * p.t; if (x < 0 || y < 0 || x >= c * pitch || y >= r * pitch) continue
      val i = (y / pitch).toInt() * c + (x / pitch).toInt(); if (i >= n) continue
      val q = min(1f, m * 8) * (1 - m).pow(0.8f) * calm[i]; if (q > v[i]) put(i, ((255 * q).roundToInt() shl 24) or lut[(clamp(p.k) * 255).toInt()])
    }
  }
  private fun spark(inv: Float, t0: Float, m0: Float) {
    for (k in 0 until 24) {
      val i = Random.nextInt(n); val u = d[i] * inv * (1 - 0.11f * s[i]); if (u < 0.5f || u > 1.05f || v[i] > 0.1f || calm[i] < 0.7f) continue
      val x = (i % c + 0.5f) * pitch; val y = (i / c + 0.5f) * pitch; val b = box
      fun lit(j: Int) = v[min(n - 1, max(0, j))] > 0.3f
      if (!lit(i + c * 4) && !lit(i + (if (x > b.x + b.w / 2) -3 else 3)) && !lit(i + c * 7)) continue
      val nx = x - clamp(x, b.x, b.x + b.w); val ny = y - clamp(y, b.y, b.y + b.h); val l = max(1f, hypot(nx, ny)); val life = 1.1f + Random.nextFloat() * 1.5f
      sparks.add(Spark(x, y, nx / l + (Random.nextFloat() - 0.5f) * 0.5f, ny / l, 14 + Random.nextFloat() * 30, life * m0, life, t0 + 0.16f + Random.nextFloat() * 0.42f)); return
    }
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val f = fog ?: return; val g = dots ?: return
    canvas.save(); val z = pitchPx * HZ.toFloat(); canvas.scale(z, z); canvas.drawBitmap(f, 0f, 0f, smooth); canvas.restore()
    canvas.save(); val k = pitchPx / 3f; canvas.scale(k, k); canvas.drawBitmap(g, 0f, 0f, sharp); canvas.restore()
  }
}
