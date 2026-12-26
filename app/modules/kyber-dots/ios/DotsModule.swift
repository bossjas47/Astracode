import ExpoModulesCore
import UIKit

/// กระดานจุดไฟ: แอปคิดภาพ (src/ui/live) แล้วส่งรายการจุดมาทั้งเฟรม ที่นี่วาดอย่างเดียว (คู่กับ DotsView.kt)
public final class DotsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("KyberDots")

    Function("draw") { (slot: Int, data: Float32Array, count: Int) in
      let n = min(count * 4, data.length)
      guard n >= 0 else { return }
      let cells = Array(UnsafeBufferPointer(start: data.rawPointer.assumingMemoryBound(to: Float32.self), count: n))
      DispatchQueue.main.async { Slots.put(slot, cells) }
    }

    Function("tick") { (strong: Bool) in
      DispatchQueue.main.async {
        if strong { UIImpactFeedbackGenerator(style: .medium).impactOccurred() } else { UISelectionFeedbackGenerator().selectionChanged() }
      }
    }

    View(DotsView.self) {
      Prop("slot") { (view: DotsView, slot: Int) in view.slot = slot }
    }
  }
}

/// ใช้จากเธรดหลักเท่านั้น
enum Slots {
  private static var views: [Int: () -> DotsView?] = [:]
  private static var waiting: [Int: [Float32]] = [:]
  static func put(_ slot: Int, _ cells: [Float32]) {
    if let view = views[slot]?() { view.cells = cells } else { if waiting.count > 16 { waiting.removeAll() }; waiting[slot] = cells }
  }
  static func join(_ slot: Int, _ view: DotsView) {
    views = views.filter { $0.value() != nil }
    views[slot] = { [weak view] in view }
    if let had = waiting.removeValue(forKey: slot) { view.cells = had }
  }
}

final class DotsView: ExpoView {
  var slot = 0 { didSet { if slot != oldValue { Slots.join(slot, self) } } }
  var cells: [Float32] = [] { didSet { setNeedsDisplay() } }

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    isOpaque = false
    backgroundColor = .clear
    contentMode = .redraw
    isUserInteractionEnabled = false
  }

  override func draw(_ rect: CGRect) {
    guard let g = UIGraphicsGetCurrentContext() else { return }
    var i = 0
    while i + 3 < cells.count {
      let x = CGFloat(cells[i]), y = CGFloat(cells[i + 1]), s = CGFloat(cells[i + 2]), c = cells[i + 3].bitPattern
      g.setFillColor(red: CGFloat((c >> 16) & 255) / 255, green: CGFloat((c >> 8) & 255) / 255, blue: CGFloat(c & 255) / 255, alpha: CGFloat(c >> 24) / 255)
      if s < 0 { g.fillEllipse(in: CGRect(x: x + s, y: y + s, width: -2 * s, height: -2 * s)) } else { g.fill(CGRect(x: x - s / 2, y: y - s / 2, width: s, height: s)) }
      i += 4
    }
  }
}
