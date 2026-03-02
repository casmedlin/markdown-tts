import SwiftUI
import AVFoundation
import AppKit

// Manager to handle TTS and delegate callbacks
class SpeechManager: NSObject, NSSpeechSynthesizerDelegate, ObservableObject {
    @Published var isProcessing = false
    private var synthesizer = NSSpeechSynthesizer()
    
    override init() {
        super.init()
        synthesizer.delegate = self
    }
    
    func exportAudio(text: String, to url: URL) {
        isProcessing = true
        synthesizer.startSpeaking(text, to: url)
    }
    
    func speechSynthesizer(_ sender: NSSpeechSynthesizer, didFinishSpeaking finished: Bool) {
        DispatchQueue.main.async {
            self.isProcessing = false
        }
    }
}

@main
struct MarkdownTTSApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
        .windowStyle(.hiddenTitleBar)
        .windowToolbarStyle(.unified)
    }
}

struct ContentView: View {
    @StateObject private var speechManager = SpeechManager()
    @State private var text: String = ""
    
    // Appearance Settings
    @AppStorage("useSystemTheme") private var useSystemTheme: Bool = true
    @AppStorage("bgColor") private var bgColor: Color = .white
    @AppStorage("textColor") private var textColor: Color = .black
    @State private var showSettings = false
    
    var body: some View {
        VStack(spacing: 0) {
            ZStack(alignment: .bottomTrailing) {
                // Text Editor
                TextEditor(text: $text)
                    .font(.system(.body, design: .monospaced))
                    .padding(10)
                    .scrollContentBackground(.hidden)
                    .background(useSystemTheme ? Color(NSColor.textBackgroundColor) : bgColor)
                    .foregroundColor(useSystemTheme ? .primary : textColor)
                
                // Processing Indicator
                if speechManager.isProcessing {
                    HStack {
                        ProgressView()
                            .controlSize(.small)
                        Image(systemName: "speaker.wave.2.fill")
                        Text("Synthesizing...")
                            .font(.caption)
                    }
                    .padding(8)
                    .background(.ultraThinMaterial)
                    .cornerRadius(8)
                    .padding()
                }
            }
            
            Divider()
            
            // Toolbar
            HStack(spacing: 15) {
                Button(action: exportAudio) {
                    Label("Speech Export", systemImage: "speaker.wave.2.fill")
                }
                .buttonStyle(.borderedProminent)
                .disabled(speechManager.isProcessing || text.isEmpty)
                .onHover { inside in
                    if inside { NSCursor.pointingHand.push() } else { NSCursor.pop() }
                }
                
                Button(action: sendToObsidian) {
                    Label("Obsidian", systemImage: "book.closed")
                }
                .disabled(text.isEmpty)
                .onHover { inside in
                    if inside { NSCursor.pointingHand.push() } else { NSCursor.pop() }
                }
                
                Spacer()
                
                // Color Settings Toggle
                Button(action: { showSettings.toggle() }) {
                    Image(systemName: "paintpalette")
                }
                .popover(isPresented: $showSettings) {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Appearance").font(.headline)
                        
                        Toggle("Use System Theme", isOn: $useSystemTheme)
                        
                        if !useSystemTheme {
                            ColorPicker("Background", selection: $bgColor)
                            ColorPicker("Text Color", selection: $textColor)
                        }
                        
                        Button("Reset to Defaults") {
                            useSystemTheme = true
                            bgColor = .white
                            textColor = .black
                        }
                        .buttonStyle(.link)
                    }
                    .padding()
                    .frame(width: 220)
                }
                
                Text("\(text.count) chars")
                    .foregroundColor(.secondary)
                    .font(.caption)
            }
            .padding(10)
            .background(VisualEffectView(material: .headerView, blendingMode: .withinWindow))
        }
        .frame(minWidth: 600, minHeight: 400)
    }
    
    func exportAudio() {
        let savePanel = NSSavePanel()
        savePanel.allowedContentTypes = [.audio, .mpeg4Audio]
        savePanel.nameFieldStringValue = "SpeechOutput.aiff"
        
        savePanel.begin { result in
            if result == .OK, let url = savePanel.url {
                speechManager.exportAudio(text: text, to: url)
            }
        }
    }

    func sendToObsidian() {
        let firstLine = text.components(separatedBy: .newlines).first?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let title = firstLine.isEmpty ? "New Note" : firstLine
        let allowedQuery = CharacterSet.urlQueryAllowed
        let encodedTitle = title.addingPercentEncoding(withAllowedCharacters: allowedQuery) ?? ""
        let encodedContent = text.addingPercentEncoding(withAllowedCharacters: allowedQuery) ?? ""
        let obsidianURLString = "obsidian://new?name=\(encodedTitle)&content=\(encodedContent)"
        
        if let url = URL(string: obsidianURLString) {
            NSWorkspace.shared.open(url)
        }
    }
}

// Extension to allow Color in AppStorage
extension Color: RawRepresentable {
    public init?(rawValue: String) {
        guard let data = Data(base64Encoded: rawValue) else { return nil }
        do {
            let color = try NSKeyedUnarchiver.unarchivedObject(ofClass: NSColor.self, from: data) ?? .black
            self = Color(color)
        } catch {
            return nil
        }
    }

    public var rawValue: String {
        do {
            let data = try NSKeyedArchiver.archivedData(withRootObject: NSColor(self), requiringSecureCoding: true)
            return data.base64Encoding()
        } catch {
            return ""
        }
    }
}

struct VisualEffectView: NSViewRepresentable {
    let material: NSVisualEffectView.Material
    let blendingMode: NSVisualEffectView.BlendingMode
    func makeNSView(context: Context) -> NSVisualEffectView {
        let view = NSVisualEffectView()
        view.material = material
        view.blendingMode = blendingMode
        view.state = .active
        return view
    }
    func updateNSView(_ nsView: NSVisualEffectView, context: Context) {}
}

extension Data {
    func base64Encoding() -> String {
        return self.base64EncodedString()
    }
}
