import SwiftUI
import AVFoundation

class SpeechManager: NSObject, ObservableObject, AVSpeechSynthesizerDelegate {
    @Published var isProcessing = false
    private let synthesizer = AVSpeechSynthesizer()
    
    override init() {
        super.init()
        synthesizer.delegate = self
    }
    
    func speak(text: String) {
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = AVSpeechSynthesisVoice(language: "en-US")
        isProcessing = true
        synthesizer.speak(utterance)
    }
    
    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        DispatchQueue.main.async {
            self.isProcessing = false
        }
    }
}

struct ContentView: View {
    @StateObject private var speechManager = SpeechManager()
    @State private var text: String = ""
    @AppStorage("useSystemTheme") private var useSystemTheme: Bool = true
    @State private var showingSettings = false
    
    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                ZStack(alignment: .bottomTrailing) {
                    TextEditor(text: $text)
                        .font(.system(.body, design: .monospaced))
                        .padding(12)
                        .background(useSystemTheme ? Color(uiColor: .systemBackground) : Color.white)
                    
                    if speechManager.isProcessing {
                        HStack {
                            ProgressView().controlSize(.small)
                            Text("Speaking...").font(.caption)
                        }
                        .padding(8)
                        .background(.ultraThinMaterial)
                        .cornerRadius(10)
                        .padding()
                    }
                }
                
                Divider()
                
                HStack(spacing: 20) {
                    Button {
                        speechManager.speak(text: text)
                    } label: {
                        Label("Speak", systemImage: "speaker.wave.2.fill")
                    }
                    .buttonStyle(.borderedProminent)
                    .disabled(text.isEmpty || speechManager.isProcessing)
                    
                    Button {
                        sendToObsidian()
                    } label: {
                        Label("Obsidian", systemImage: "book.closed")
                    }
                    .buttonStyle(.bordered)
                    .disabled(text.isEmpty)
                    
                    Spacer()
                    
                    Button {
                        text = ""
                    } label: {
                        Image(systemName: "trash")
                            .foregroundColor(.red)
                    }
                }
                .padding(16)
                .background(.ultraThinMaterial)
            }
            .navigationTitle("Markdown TTS")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button { showingSettings.toggle() } label: {
                        Image(systemName: "gearshape")
                    }
                }
            }
            .sheet(isPresented: $showingSettings) {
                NavigationStack {
                    List {
                        Toggle("Use System Theme", isOn: $useSystemTheme)
                    }
                    .navigationTitle("Settings")
                    .toolbar {
                        Button("Done") { showingSettings = false }
                    }
                }
                .presentationDetents([.medium])
            }
        }
    }
    
    func sendToObsidian() {
        let firstLine = text.components(separatedBy: .newlines).first?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let title = firstLine.isEmpty ? "New Note" : firstLine
        let encodedTitle = title.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        let encodedContent = text.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        let obsidianURLString = "obsidian://new?name=\(encodedTitle)&content=\(encodedContent)"
        
        if let url = URL(string: obsidianURLString) {
            UIApplication.shared.open(url)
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
