import SwiftUI
import AppKit

// Define the Icon View
struct IconView: View {
    var body: some View {
        ZStack {
            LinearGradient(
                gradient: Gradient(colors: [Color.blue, Color.purple]),
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            
            Image(systemName: "speaker.wave.2.fill")
                .resizable()
                .aspectRatio(contentMode: .fit)
                .foregroundColor(.white)
                .padding(250)
                .shadow(radius: 20)
        }
        .frame(width: 1024, height: 1024)
    }
}

// Rendering Logic
let size = NSSize(width: 1024, height: 1024)
let view = NSHostingView(rootView: IconView())
view.frame = NSRect(origin: .zero, size: size)

// Create image representation
guard let bitmap = view.bitmapImageRepForCachingDisplay(in: view.bounds) else {
    print("Failed to create bitmap")
    exit(1)
}
view.cacheDisplay(in: view.bounds, to: bitmap)

let image = NSImage(size: size)
image.addRepresentation(bitmap)

if let data = image.tiffRepresentation, let tiff = NSBitmapImageRep(data: data) {
    let pngData = tiff.representation(using: .png, properties: [:])
    let url = URL(fileURLWithPath: "AppIcon.png")
    try? pngData?.write(to: url)
    print("Icon PNG generated at \(url.path)")
}
