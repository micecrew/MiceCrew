// Build the animation's outlines at packaging time. Use the same SVG as the
// Dock icon and resolve type once, so WebKit never waits on a font or a URL.
import AppKit
import CoreText

let logo = try XMLDocument(
  contentsOf: URL(fileURLWithPath: "public/micecrew.svg"), options: [.nodeLoadExternalEntitiesNever]
)
func attributes(_ xpath: String, _ name: String, count: Int = 1) throws -> [String] {
  let values = try logo.nodes(forXPath: xpath).compactMap {
    ($0 as? XMLElement)?.attribute(forName: name)?.stringValue
  }
  guard values.count == count else { fatalError("Opening: check \(xpath) in public/micecrew.svg") }
  return values
}

var art: [String: Any] = [
  "tile": try attributes("//*[@id='tile']", "d")[0],
  "cursor": try attributes("//*[@id='cursor']", "d")[0],
  "letter": try attributes("//*[@id='letter']/*[local-name()='path']", "d")[0],
]
for key in ["pink", "blue", "mint", "peach"] {
  art[key] = try attributes("//*[@id='\(key)']/*[local-name()='stop']", "stop-color", count: 3)
}

// One decimal place is sufficient at the animation's 1920-point design width.
func coordinate(_ value: CGFloat) -> String {
  let n = Int((value * 10).rounded())
  if n.isMultiple(of: 10) { return String(n / 10) }
  return (n < 0 ? "-" : "") + String(abs(n) / 10) + "." + String(abs(n) % 10)
}
func outline(_ text: String, _ face: String, _ size: CGFloat, _ tracking: CGFloat) -> [String: Any]
{
  guard let font = NSFont(name: face, size: size) else { fatalError("Opening: missing \(face)") }
  let copy = NSAttributedString(string: text, attributes: [.font: font, .kern: tracking])
  let line = CTLineCreateWithAttributedString(copy)
  var letters: [String] = []
  var box = CGRect.null
  for run in CTLineGetGlyphRuns(line) as! [CTRun] {
    let count = CTRunGetGlyphCount(run)
    var points = [CGPoint](repeating: .zero, count: count)
    var glyphs = [CGGlyph](repeating: 0, count: count)
    CTRunGetGlyphs(run, CFRange(location: 0, length: 0), &glyphs)
    CTRunGetPositions(run, CFRange(location: 0, length: 0), &points)
    for (i, glyph) in glyphs.enumerated() {
      guard let path = CTFontCreatePathForGlyph(font, glyph, nil), !path.isEmpty else { continue }
      let pos = points[i]
      box = box.union(path.boundingBoxOfPath.offsetBy(dx: pos.x, dy: pos.y))
      var commands = ""
      path.applyWithBlock { element in
        let part = element.pointee
        let (verb, count): (String, Int)
        switch part.type {
        case .moveToPoint: (verb, count) = ("M", 1)
        case .addLineToPoint: (verb, count) = ("L", 1)
        case .addQuadCurveToPoint: (verb, count) = ("Q", 2)
        case .addCurveToPoint: (verb, count) = ("C", 3)
        case .closeSubpath: (verb, count) = ("Z", 0)
        @unknown default: fatalError("Unsupported outline segment")
        }
        commands += verb
        for j in 0..<count {
          if j > 0 { commands += " " }
          commands +=
            coordinate(part.points[j].x + pos.x) + " " + coordinate(-part.points[j].y - pos.y)
        }
      }
      letters.append(commands)
    }
  }
  return [
    "cx": (box.midX * 10).rounded() / 10, "cy": (-box.midY * 10).rounded() / 10,
    "w": (box.width * 10).rounded() / 10, "parts": letters,
  ]
}

let bold = "HelveticaNeue-Bold"
let words = [
  "solo": outline("solo", bold, 289, -9.3),
  "word": outline("MiceCrew", bold, 141, -2.9),
  "on": outline("ON", bold, 80, -2.7),
  "off": outline("OFF", bold, 75, -2.7),
  "pink": outline("Muse", bold, 47, -1.8),
  "blue": outline("Grok", bold, 47, -1.8),
  "peach": outline("Claude", bold, 47, -1.8),
  "mint": outline("Dot", bold, 47, -1.8),
  "zh-Hant": outline("一個人，也能開團。", "PingFangTC-Medium", 50, 2.6),
  "zh-Hans": outline("一个人，也能开团。", "PingFangSC-Medium", 50, 2.6),
  "es": outline("Tú. Todo un equipo.", "HelveticaNeue-Medium", 50, -1),
  "en": outline("One person. A whole team.", "HelveticaNeue-Medium", 50, -1),
]
let payload = try JSONSerialization.data(
  withJSONObject: ["type": words, "art": art], options: [.sortedKeys])
try payload.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
