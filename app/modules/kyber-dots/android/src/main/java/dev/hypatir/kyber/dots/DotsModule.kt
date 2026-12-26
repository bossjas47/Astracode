package dev.hypatir.kyber.dots

import android.view.HapticFeedbackConstants
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.typedarray.Float32Array

/** กระดานจุดไฟ: แอปคิดภาพ (src/ui/live) แล้วส่งรายการจุดมาทั้งเฟรม ที่นี่วาดอย่างเดียว */
class DotsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("KyberDots")

    Function("draw") { slot: Int, data: Float32Array, count: Int -> Slots.put(slot, data, count) }

    // สั่นเบา ๆ ตอนเปลี่ยนตัวเลือก · ใช้ค่าสั่นของเครื่อง ผู้ใช้ที่ปิดไว้จะไม่สั่น และไม่ต้องขอสิทธิ์
    Function("tick") { strong: Boolean ->
      val v = appContext.currentActivity?.window?.decorView
      v?.post { v.performHapticFeedback(if (strong) HapticFeedbackConstants.LONG_PRESS else HapticFeedbackConstants.CLOCK_TICK) }
      Unit
    }

    View(DotsView::class) {
      Prop("slot") { view: DotsView, slot: Int -> view.slot = slot }
      OnViewDestroys { view: DotsView -> Slots.leave(view) }
    }
  }
}
