// One non-activating AppKit panel per edit. Each input byte is a point size.
ObjC.import('AppKit')

function run(args) {
  const options = JSON.parse(args[0])
  const app = $.NSApplication.sharedApplication
  app.setActivationPolicy($.NSApplicationActivationPolicyProhibited)
  const panel = $.NSPanel.alloc.initWithContentRectStyleMaskBackingDefer(
    $.NSMakeRect(0, 0, 1, 1), $.NSWindowStyleMaskNonactivatingPanel, $.NSBackingStoreBuffered, false)
  panel.level = $.NSFloatingWindowLevel
  panel.hidesOnDeactivate = false
  panel.ignoresMouseEvents = true
  panel.opaque = false
  panel.backgroundColor = $.NSColor.clearColor
  panel.collectionBehavior = $.NSWindowCollectionBehaviorCanJoinAllSpaces | $.NSWindowCollectionBehaviorFullScreenAuxiliary

  const dark = options.mode === '深色' || (options.mode === '跟随系统' &&
    ObjC.unwrap(app.effectiveAppearance.bestMatchFromAppearancesWithNames(
      [$.NSAppearanceNameAqua, $.NSAppearanceNameDarkAqua])) === ObjC.unwrap($.NSAppearanceNameDarkAqua))
  const theme = dark ? options.dark : options.light
  function color(bgr) {
    return $.NSColor.colorWithSRGBRedGreenBlueAlpha(
      (bgr & 255) / 255, ((bgr >> 8) & 255) / 255, ((bgr >> 16) & 255) / 255, 1)
  }

  const input = $.NSFileHandle.fileHandleWithStandardInput
  while (true) {
    const data = input.readDataOfLength(1)
    const size = ObjC.unwrap($.NSString.alloc.initWithDataEncoding(data, $.NSASCIIStringEncoding)).charCodeAt(0)
    if (!(size >= 12 && size <= 22)) break
    const font = $.NSFont.fontWithNameSize(options.font === '苹方' ? 'PingFangSC-Regular' : 'HarmonyOS_Sans_SC', size)
    const view = $.NSBox.alloc.initWithFrame($.NSMakeRect(0, 0, 1, 1))
    view.boxType = $.NSBoxCustom
    view.borderWidth = 0
    view.contentViewMargins = $.NSMakeSize(0, 0)
    view.titlePosition = $.NSNoTitle
    view.fillColor = color(theme.back_color)
    view.cornerRadius = theme.corner_radius
    const vertical = options.layout === '纵排'
    let x = theme.border_width, y = theme.border_height, width = 0, height = 0
    const candidates = [['中', 'zhōng'], ['种', 'zhǒng'], ['重', 'zhòng']]
    if (vertical) candidates.reverse()
    candidates.forEach(function (pair, i) {
      const n = vertical ? 3 - i : i + 1
      function append(s, c) {
        const label = $.NSTextField.labelWithString(s)
        label.font = font.isNil() ? $.NSFont.fontWithNameSize('PingFangSC-Regular', size) : font
        label.textColor = color(c)
        label.sizeToFit
        label.setFrameOrigin($.NSMakePoint(x, y))
        view.contentView.addSubview(label)
        x += label.frame.size.width
        width = Math.max(width, x)
        height = y + label.frame.size.height
      }
      append(n + '. ', theme.label_color)
      append(pair[0], n === 1 ? theme.hilited_candidate_text_color : theme.candidate_text_color)
      if (options.comments) append(' ' + pair[1], theme.comment_text_color)
      if (vertical) {
        y = height + 4
        x = theme.border_width
      } else x += 10
    })
    width += theme.border_width
    height += theme.border_height
    const screen = $.NSScreen.mainScreen.visibleFrame
    view.setFrameSize($.NSMakeSize(width, height))
    panel.setFrameDisplay($.NSMakeRect(Math.round(screen.origin.x + (screen.size.width - width) / 2),
      screen.origin.y + 48, width, height), true)
    panel.contentView = view
    panel.orderFrontRegardless
    panel.display
    $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.01))
  }
  panel.orderOut(null)
}
