package dev.hypatir.kyber.dots

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin

/** ไฟรอบขอบช่องพิมพ์ */
class EdgeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("KyberEdge")
    View(EdgeView::class) {
      Prop("stops") { v: EdgeView, x: List<Int> -> v.stops = x }
      Prop("dark") { v: EdgeView, x: Boolean -> v.dark = x }
      Prop("power") { v: EdgeView, x: Double -> v.power = x.toFloat() }
      Prop("left") { v: EdgeView, x: Double -> v.left = x.toFloat() }
      Prop("busy") { v: EdgeView, x: Boolean -> v.busy = x }
      Prop("still") { v: EdgeView, x: Boolean -> v.still = x }
      Prop("flash") { v: EdgeView, x: Int -> v.flash(x) }
    }
  }
}

/**
 * พอร์ตจาก rimLight() ใน astracode/public/v1.js · ว่าง = ถ่านนิ่งข้างปุ่มส่ง (วาดครั้งเดียว ความสว่างตามลิมิตที่เหลือ)
 * AI ทำงาน = แสงวิ่งรอบขอบ · flash = วินาทีที่แสงทั้งจอกลับเข้ามา · วิวใหญ่กว่าช่องพิมพ์ด้านละ 12 dp
 */
class EdgeView(context: Context, appContext: AppContext) : LightView(context, appContext) {
  private companion object { const val M = 12f; const val P = 6f; const val Z = 4f }
  private class Cell(val x: Float, val y: Float, val s: Float, val f: Float, val e: Float, val a: Float)
  private var cells: List<Cell> = emptyList()
  private val paint = Paint()
  private var lut = IntArray(256)
  private var run = 0f; private var fl = 0f; private var flashed = 0

  var stops: List<Int> = emptyList()
    set(x) { if (x != field) { field = x; lut = ramp(x); wake() } }
  var dark = false
    set(x) { field = x; wake() }
  var power = 0.5f
    set(x) { field = x; wake() }
  var left = 1f
    set(x) { field = x; wake() }
  var busy = false
    set(x) { field = x; wake() }
  fun flash(x: Int) { if (x == flashed) return; flashed = x; fl = if (still) 0f else 1.15f; wake() }

  override fun onSizeChanged(w: Int, h: Int, ow: Int, oh: Int) {
    super.onSizeChanged(w, h, ow, oh)
    val bw = w / density - 2 * M; val bh = h / density - 2 * M; if (bw <= 0 || bh <= 0) return
    val r = min(29f, bh / 2); val a = bw - 2 * r; val b = bh - 2 * r; val pi = PI.toFloat(); val q = pi * r / 2; val per = 2 * (a + b) + 4 * q; val box = Box(0f, 0f, bw, bh, r); val out = ArrayList<Cell>()
    var j = 0
    while (j < (bh + 2 * M) / P - 0.5f) {
      var i = 0
      while (i < (bw + 2 * M) / P - 0.5f) {
        val x = (i + 0.5f) * P - M; val y = (j + 0.5f) * P - M; val sd = box.distance(x, y)
        if (sd >= -11 && sd <= 9) {
          val th = atan2(y - clamp(y, r, bh - r), x - clamp(x, r, bw - r))
          val s = if (x > r && x < bw - r) (if (y < bh / 2) x - r else a + 2 * q + b + (bw - r - x)) // ระยะตามเส้นรอบ เริ่มมุมซ้ายบน ตามเข็ม
          else if (x >= bw - r) (if (y < r) a + (th + pi / 2) * r else if (y > bh - r) a + q + b + th * r else a + q + y - r)
          else (if (y > bh - r) 2 * a + 2 * q + b + (th - pi / 2) * r else if (y < r) 2 * a + 3 * q + 2 * b + (th + pi) * r else 2 * a + 3 * q + b + (bh - r - y))
          out.add(Cell(i * P + (P - Z) / 2, j * P + (P - Z) / 2, s / per, if (sd > 0) 1 - sd / 11 else 1 + sd / 16, exp(-hypot(x - (bw - 29), y - (bh - 29)) / 62), Blue.at(i, j)))
        }
        i++
      }
      j++
    }
    cells = out; wake()
  }

  override fun advance(dt: Float): Float {
    val want = if (busy) 1f else 0f
    run += (want - run) * min(1f, dt * 5); fl *= exp(-dt * 3.4f)
    if (still) { run = want; fl = 0f }
    if (fl < 0.02f) fl = 0f
    if (!busy && run < 0.02f) run = 0f
    return if (!still && (run > 0 || fl > 0)) 1f / 30 else -1f
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (stops.isEmpty()) return
    val z = density; val t0 = if (dark) 0.06f else 0.02f; val t1 = if (dark) 0.98f else 1f
    for (c in cells) {
      val comet = if (still) 0.55f else fract(c.s * 2 - time * (0.3f + 0.34f * power)).pow(3.2f - 1.4f * power) * (0.75f + 0.5f * power)
      val v = max(max(c.e * (0.35f + 0.75f * left) * (1 - run * 0.6f), run * comet), fl * (0.45f + 0.75f * c.e + 0.3f * sin(c.s * 40))) * c.f
      val k = soft((v - c.a * 0.92f) / 0.2f + 0.5f); if (k < 0.03f) continue
      paint.color = ((255 * k).roundToInt() shl 24) or lut[(clamp(t0 + (t1 - t0) * clamp(0.35f + 0.6f * v)) * 255).toInt()]
      canvas.drawRect(c.x * z, c.y * z, (c.x + Z) * z, (c.y + Z) * z, paint)
    }
  }
}
