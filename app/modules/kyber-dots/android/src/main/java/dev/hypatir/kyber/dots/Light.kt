package dev.hypatir.kyber.dots

import android.content.Context
import android.view.Choreographer
import android.view.View
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

internal fun clamp(v: Float, a: Float = 0f, b: Float = 1f) = min(b, max(a, v))
internal fun lerp(a: Float, b: Float, t: Float) = a + (b - a) * t
internal fun soft(x: Float) = if (x <= 0f) 0f else if (x >= 1f) 1f else x * x * (3 - 2 * x)
internal fun fract(x: Float): Float { val m = x % 1f; return if (m < 0) m + 1 else m }

/** กรอบมุมมน: ระยะจากขอบ (ลบ = ข้างใน) */
internal class Box(val x: Float, val y: Float, val w: Float, val h: Float, val r: Float) {
  fun distance(px: Float, py: Float): Float {
    val qx = kotlin.math.abs(px - x - w / 2) - (w / 2 - r)
    val qy = kotlin.math.abs(py - y - h / 2) - (h / 2 - r)
    return hypot(max(qx, 0f), max(qy, 0f)) + min(max(qx, qy), 0f) - r
  }
}

/** สีไล่ของไฟ 256 ขั้น (0xRRGGBB) */
internal fun ramp(stops: List<Int>): IntArray = IntArray(256) { i ->
  if (stops.isEmpty()) 0 else {
    val t = i / 255f * (stops.size - 1)
    val k = min(stops.size - 2, t.toInt()).coerceAtLeast(0)
    val a = stops[k]; val b = stops[min(k + 1, stops.size - 1)]; val f = t - k
    fun ch(s: Int) = Math.round(lerp(((a shr s) and 255).toFloat(), ((b shr s) and 255).toFloat(), f))
    (ch(16) shl 16) or (ch(8) shl 8) or ch(0)
  }
}

/**
 * แสงที่ขยับเองโดยไม่ผ่าน JavaScript (คำตอบกำลังไหลก็ไม่สะดุด)
 * หยุดเมื่ออยู่นอกจอ พับแอป หรือไม่มีอะไรขยับแล้ว · still = ผู้ใช้ลดการเคลื่อนไหว วาดภาพนิ่ง
 */
abstract class LightView(context: Context, appContext: AppContext) : ExpoView(context, appContext), Choreographer.FrameCallback {
  protected val density: Float get() = resources.displayMetrics.density
  protected var time = 0f
  private var running = false
  private var last = 0L
  var still = false
    set(value) { field = value; wake() }

  init {
    setWillNotDraw(false)
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
  }

  /** คิดเฟรมถัดไป คืนเวลารอก่อนเฟรมหน้า (วินาที) · ลบ = หยุด */
  protected abstract fun advance(dt: Float): Float

  fun wake() {
    if (running || !isAttachedToWindow || windowVisibility != View.VISIBLE || width == 0) return
    running = true
    last = 0L
    Choreographer.getInstance().postFrameCallback(this)
  }

  override fun doFrame(now: Long) {
    if (!isAttachedToWindow || windowVisibility != View.VISIBLE || !isShown) { running = false; return }
    val dt = if (last == 0L) 0.016f else min(0.08f, (now - last) / 1e9f)
    last = now
    if (!still) time += dt
    val wait = advance(dt)
    invalidate()
    if (wait < 0) { running = false; return }
    if (wait < 0.01f) Choreographer.getInstance().postFrameCallback(this)
    else Choreographer.getInstance().postFrameCallbackDelayed(this, (wait * 1000).toLong() - 8)
  }

  override fun onAttachedToWindow() { super.onAttachedToWindow(); wake() }
  override fun onDetachedFromWindow() { Choreographer.getInstance().removeFrameCallback(this); running = false; super.onDetachedFromWindow() }
  override fun onWindowVisibilityChanged(visibility: Int) { super.onWindowVisibilityChanged(visibility); if (visibility == View.VISIBLE) wake() }
}
