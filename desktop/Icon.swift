import AppKit

let target = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
// build.sh runs from the project root. Share one vector with the sidebar and favicon.
guard let artwork = NSImage(contentsOfFile: "public/micecrew.svg") else {
  fatalError("Cannot load public/micecrew.svg")
}

func render(_ size: Int) throws -> Data {
  // Render the vector at a larger size first so the curves survive at 16 and 32 px.
  let scale = size <= 128 ? 4 : 2
  let pixels = size * scale
  let space = CGColorSpace(name: CGColorSpace.sRGB)!
  func canvas(_ side: Int) -> CGContext {
    CGContext(data: nil, width: side, height: side, bitsPerComponent: 8, bytesPerRow: 0,
              space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  }
  let large = canvas(pixels)
  // Leave the standard 100 px margin at 1024, aligned to pixels for small icons.
  let inset = (CGFloat(size) * 100 / 1024).rounded(.down) * CGFloat(scale)
  let rect = CGRect(x: 0, y: 0, width: pixels, height: pixels).insetBy(dx: inset, dy: inset)
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(cgContext: large, flipped: false)
  if size >= 64 {
    let unit = CGFloat(pixels) / 1024
    large.setShadow(offset: CGSize(width: 0, height: -14 * unit), blur: 26 * unit,
                    color: CGColor(gray: 0.04, alpha: 0.22))
  }
  large.beginTransparencyLayer(auxiliaryInfo: nil)
  artwork.draw(in: rect)
  large.endTransparencyLayer()
  NSGraphicsContext.restoreGraphicsState()

  let result = canvas(size)
  result.interpolationQuality = .high
  result.draw(large.makeImage()!, in: CGRect(x: 0, y: 0, width: size, height: size))
  let bitmap = NSBitmapImageRep(cgImage: result.makeImage()!)
  guard let png = bitmap.representation(using: .png, properties: [:]) else {
    throw CocoaError(.fileWriteUnknown)
  }
  return png
}

for points in [16, 32, 128, 256, 512] {
  for scale in [1, 2] {
    let suffix = scale == 1 ? "" : "@2x"
    let name = "icon_\(points)x\(points)\(suffix).png"
    try render(points * scale).write(to: target.appendingPathComponent(name))
  }
}
