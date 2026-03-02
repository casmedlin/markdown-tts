import SwiftUI
import AVFoundation
import UIKit

// Manager to handle TTS and delegate callbacks
class SpeechManager: NSObject, AVSpeechSynthesizerDelegate, ObservableObject {
    @Published var isProcessing = false
    private let synthesizer = AVSpeechSynthesizer()
    
    override init() {
        super.init()
        synthesizer.delegate = self
    }
    
    func speak(text: String) {
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = AVSpeechSynthesisVoice(language: "en-US")
        synthesizer.speak(utterance)
    }

    func exportAudio(text: String, completion: @escaping (URL?) -> Void) {
        isProcessing = true
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = AVSpeechSynthesisVoice(language: "en-US")
        
        let fileName = "SpeechOutput.caf"
        let tempURL = FileManager.default.temporaryDirectory.appendingPathComponent(fileName)
        
        if FileManager.default.fileExists(atPath: tempURL.path) {
            try? FileManager.default.removeItem(at: tempURL)
        }

        var audioFile: AVAudioFile?
        
        synthesizer.write(utterance) { (buffer: AVAudioBuffer) in
            guard let pcmBuffer = buffer as? AVAudioPCMBuffer else {
                return
            }
            
            if pcmBuffer.frameLength == 0 {
                // Done
                audioFile = nil
                DispatchQueue.main.async {
                    self.isProcessing = false
                    completion(tempURL)
                }
                return
            }

            do {
                if audioFile == nil {
                    audioFile = try AVAudioFile(forWriting: tempURL, settings: pcmBuffer.format.settings)
                }
                try audioFile?.write(from: pcmBuffer)
            } catch {
                print("Error writing buffer: \(error)")
            }
        }
    }
    
    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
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
    @State private var showingExporter = false
    @State private var exportedURL: URL?

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                ZStack(alignment: .bottomTrailing) {
                    // Text Editor
                    TextEditor(text: $text)
                        .font(.system(.body, design: .monospaced))
                        .padding(10)
                        .scrollContentBackground(.hidden)
                        .background(useSystemTheme ? Color(UIColor.systemBackground) : bgColor)
                        .foregroundColor(useSystemTheme ? .primary : textColor)
                    
                    // Processing Indicator
                    if speechManager.isProcessing {
                        HStack {
                            ProgressView()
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
                        Label("Export", systemImage: "square.and.arrow.up")
                    }
                    .buttonStyle(.borderedProminent)
                    .disabled(speechManager.isProcessing || text.isEmpty)
                    
                    Spacer()
                    
                    // Color Settings Toggle
                    Button(action: { showSettings.toggle() }) {
                        Image(systemName: "paintpalette")
                    }
                    
                    Text("\(text.count) chars")
                        .foregroundColor(.secondary)
                        .font(.caption)
                }
                .padding(10)
                .background(.ultraThinMaterial)
            }
            .navigationTitle("Markdown TTS")
            .navigationBarTitleDisplayMode(.inline)
            .sheet(isPresented: $showSettings) {
                SettingsView(useSystemTheme: $useSystemTheme, bgColor: $bgColor, textColor: $textColor)
            }
            .sheet(isPresented: $showingExporter) {
                if let url = exportedURL {
                    ActivityView(activityItems: [url])
                }
            }
        }
    }
    
    func exportAudio() {
        speechManager.exportAudio(text: text) { url in
            if let url = url {
                self.exportedURL = url
                self.showingExporter = true
            }
        }
    }
}

struct SettingsView: View {
    @Binding var useSystemTheme: Bool
    @Binding var bgColor: Color
    @Binding var textColor: Color
    @Environment(\.dismiss) var dismiss

    var body: some View {
        NavigationStack {
            Form {
                Section("Appearance") {
                    Toggle("Use System Theme", isOn: $useSystemTheme)
                    
                    if !useSystemTheme {
                        ColorPicker("Background", selection: $bgColor)
                        ColorPicker("Text Color", selection: $textColor)
                    }
                }
                
                Button("Reset to Defaults") {
                    useSystemTheme = true
                    bgColor = .white
                    textColor = .black
                }
                .foregroundColor(.red)
            }
            .navigationTitle("Settings")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }
}

struct ActivityView: UIViewControllerRepresentable {
    let activityItems: [Any]
    let applicationActivities: [UIActivity]? = nil

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: activityItems, applicationActivities: applicationActivities)
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}

// Extension to allow Color in AppStorage for iOS
extension Color: RawRepresentable {
    public init?(rawValue: String) {
        guard let data = Data(base64Encoded: rawValue) else { return nil }
        do {
            let color = try NSKeyedUnarchiver.unarchivedObject(ofClass: UIColor.self, from: data) ?? .black
            self = Color(color)
        } catch {
            return nil
        }
    }

    public var rawValue: String {
        do {
            let data = try NSKeyedArchiver.archivedData(withRootObject: UIColor(self), requiringSecureCoding: true)
            return data.base64Encoding()
        } catch {
            return ""
        }
    }
}

extension Data {
    func base64Encoding() -> String {
        return self.base64EncodedString()
    }
}
