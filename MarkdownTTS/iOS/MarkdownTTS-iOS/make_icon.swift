import SwiftUI
import UIKit

let size = CGSize(width: 1024, height: 1024)
let renderer = UIGraphicsImageRenderer(size: size)

let image = renderer.image { context in
    let rect = CGRect(origin: .zero, size: size)
    
    // Create a gradient background
    let colors = [UIColor.systemBlue.cgColor, UIColor.systemIndigo.cgColor]
    let colorSpace = CGColorSpaceCreateDeviceRGB()
    let gradient = CGGradient(colorsSpace: colorSpace, colors: colors as CFArray, locations: [0.0, 1.0])!
    context.cgContext.drawLinearGradient(gradient, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 1024, y: 1024), options: [])

    // Add a text symbol
    let font = UIFont.systemFont(ofSize: 500, weight: .bold)
    let text = "🎙️"
    let attributes: [NSAttributedString.Key: Any] = [
        .font: font
    ]
    let textSize = (text as NSString).size(withAttributes: attributes)
    let textRect = CGRect(x: (1024 - textSize.width) / 2, y: (1024 - textSize.height) / 2, width: textSize.width, height: textSize.height)
    (text as NSString).draw(in: textRect, withAttributes: attributes)
}

if let data = image.pngData() {
    try? data.write(to: URL(fileURLWithPath: "AppIcon.png"))
    print("AppIcon.png generated successfully.")
}
