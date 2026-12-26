package dev.hypatir.kyber.dots

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.util.SparseArray
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.typedarray.Float32Array
import expo.modules.kotlin.views.ExpoView
import java.lang.ref.WeakReference
import java.nio.ByteOrder

/** กระดานไหนรับภาพหมายเลขไหน · เฟรมแรกมักมาก่อนกระดานถูกสร้าง จึงเก็บรอไว้ให้ */
internal object Slots {
  private val views = SparseArray<WeakReference<DotsView>>()
  private val waiting = SparseArray<IntArray>()

  @Synchronized fun put(slot: Int, data: Float32Array, count: Int) {
    val n = minOf(count * 4, data.length)
    if (n < 0) return
    val src = data.toDirectBuffer().order(ByteOrder.nativeOrder()).asIntBuffer()
    val view = views.get(slot)?.get()
    if (view != null) view.take(n) { src.get(it, 0, n) }
    else {
      if (waiting.size() > 16) waiting.removeAt(0)
      waiting.put(slot, IntArray(n).also { src.get(it, 0, n) })
    }
  }

  @Synchronized fun join(slot: Int, view: DotsView) {
    views.put(slot, WeakReference(view))
    val had = waiting.get(slot) ?: return
    waiting.remove(slot)
    view.take(had.size) { had.copyInto(it) }
  }

  @Synchronized fun leave(view: DotsView) {
    if (views.get(view.slot)?.get() === view) views.remove(view.slot)
    waiting.remove(view.slot)
  }
}

class DotsView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val lock = Any()
  private var cells = IntArray(0)
  private var size = 0

  var slot = 0
    set(value) {
      if (field == value) return
      if (field != 0) Slots.leave(this)
      field = value
      Slots.join(value, this)
    }

  init {
    setWillNotDraw(false)
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
  }

  /** เรียกจากเธรดของ JavaScript ได้ */
  fun take(n: Int, copy: (IntArray) -> Unit) {
    synchronized(lock) {
      if (cells.size < n) cells = IntArray(n + 256)
      copy(cells)
      size = n
    }
    postInvalidateOnAnimation()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val d = resources.displayMetrics.density
    synchronized(lock) {
      var i = 0
      while (i + 3 < size) {
        val x = Float.fromBits(cells[i]) * d
        val y = Float.fromBits(cells[i + 1]) * d
        val s = Float.fromBits(cells[i + 2]) * d
        paint.color = cells[i + 3]
        if (s < 0) canvas.drawCircle(x, y, -s, paint)
        else canvas.drawRect(x - s / 2, y - s / 2, x + s / 2, y + s / 2, paint)
        i += 4
      }
    }
  }
}
