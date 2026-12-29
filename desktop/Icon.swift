import AppKit
let target = URL(fileURLWithPath:CommandLine.arguments[1])
for dim in [16,32,128,256,512] {
 for scale in [1,2] {
  let n = dim * scale
  let bmp = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:n,pixelsHigh:n,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
  NSGraphicsContext.saveGraphicsState()
  let gc=NSGraphicsContext(bitmapImageRep:bmp)!
  NSGraphicsContext.current = gc
  gc.cgContext.scaleBy(x:CGFloat(n)/1024,y:CGFloat(n)/1024)
  let base=NSBezierPath(roundedRect:NSRect(x:88,y:88,width:848,height:848),xRadius:200,yRadius:200)
  NSGradient(starting:NSColor(srgbRed:0.13,green:0.39,blue:0.33,alpha:1),ending:NSColor(srgbRed:0.045,green:0.155,blue:0.14,alpha:1))!.draw(in:base,angle: -75)
  for x in [265,546] {
    for y in [265,546] {
      let accent=x==546 && y==265
      (accent ? NSColor(srgbRed:0.54,green:1,blue:0.82,alpha:1) : .white).setFill()
      let r:CGFloat=accent ? 106:52
      NSBezierPath(roundedRect:NSRect(x:x,y:y,width:213,height:213),xRadius:r,yRadius:r).fill()
    }
  }
  gc.flushGraphics()
  NSGraphicsContext.restoreGraphicsState()
  let fn="icon_\(dim)x\(dim)"+(scale==2 ? "@2x":"")+".png"
  try bmp.representation(using:.png,properties:[:])!.write(to:target.appendingPathComponent(fn))
 }
}
