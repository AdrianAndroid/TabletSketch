// make-tray-icon.swift — 生成菜单栏（状态栏）模板图标。
//
// 唯一事实来源：改状态栏图标改这里，不要手改 Web/app/tray/*.png。
// 用法：
//   swift Tools/make-tray-icon.swift --out Web/app/tray
//
// 模板图只画黑色 + alpha，系统在深色菜单栏自动反白，所以不需要第二套配色。
// 构图沿用应用图标里的笔：笔尖锥 + 笔杆，中间留一道透明分隔环；16pt 下只保留
// 看得清的三段结构，细节交给 Retina 的 32px 版本。

import AppKit
import Foundation
import ImageIO
import UniformTypeIdentifiers

/// 16pt 设计坐标系，实际按 size 等比缩放。
/// 笔尖在左下、笔杆朝右上，倾斜 45°。
func render(_ size: CGFloat) -> CGImage {
    let px = Int(size)
    let space = CGColorSpace(name: CGColorSpace.sRGB)!
    let ctx = CGContext(data: nil, width: px, height: px, bitsPerComponent: 8,
                        bytesPerRow: 0, space: space,
                        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.setShouldAntialias(true)
    ctx.interpolationQuality = .high
    ctx.scaleBy(x: size / 16, y: size / 16)

    let ink = CGColor(colorSpace: space, components: [0, 0, 0, 1])!
    ctx.setFillColor(ink)

    ctx.saveGState()
    ctx.translateBy(x: 2.4, y: 2.4)
    ctx.rotate(by: 45 * .pi / 180)

    // 笔杆：胶囊
    let body = CGRect(x: 3.4, y: -1.75, width: 9.4, height: 3.5)
    ctx.addPath(CGPath(roundedRect: body, cornerWidth: 1.75, cornerHeight: 1.75, transform: nil))
    ctx.fillPath()

    // 笔尖：锥形，尖端就是落笔点
    let nib = CGMutablePath()
    nib.move(to: CGPoint(x: 0, y: 0))
    nib.addLine(to: CGPoint(x: 4.3, y: -1.75))
    nib.addLine(to: CGPoint(x: 4.3, y: 1.75))
    nib.closeSubpath()
    ctx.addPath(nib)
    ctx.fillPath()

    // 笔尖与笔杆之间的透明分隔环：模板图里「挖空」比画浅色线更干净
    ctx.setBlendMode(.clear)
    ctx.fill(CGRect(x: 3.7, y: -2.6, width: 1.0, height: 5.2))
    ctx.restoreGState()

    return ctx.makeImage()!
}

func writePNG(_ image: CGImage, to url: URL) {
    guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else {
        fatalError("cannot create \(url.path)")
    }
    CGImageDestinationAddImage(dest, image, nil)
    guard CGImageDestinationFinalize(dest) else { fatalError("cannot write \(url.path)") }
}

// ---------------------------------------------------------------- 参数

var outDir: URL?
var args = Array(CommandLine.arguments.dropFirst())
while let arg = args.first {
    args.removeFirst()
    switch arg {
    case "--out": outDir = URL(fileURLWithPath: args.removeFirst())
    default:
        FileHandle.standardError.write("unknown argument: \(arg)\n".data(using: .utf8)!)
        exit(2)
    }
}

guard let dir = outDir else {
    FileHandle.standardError.write("用法：swift Tools/make-tray-icon.swift --out <目录>\n".data(using: .utf8)!)
    exit(2)
}

try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)

// 文件名以 Template 结尾，Electron 自动当模板图；同名的 @2x 用于 Retina
let outputs: [(String, CGFloat)] = [
    ("TrayIconTemplate.png", 16),
    ("TrayIconTemplate@2x.png", 32)
]
for (name, size) in outputs {
    writePNG(render(size), to: dir.appendingPathComponent(name))
}
print("wrote \(outputs.count) tray icons to \(dir.path)")
