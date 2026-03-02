# MarkdownTTS iOS Fork

This is an iOS fork of the MarkdownTTS macOS app.

## Features
- **Text-to-Speech**: Convert markdown text to speech using `AVSpeechSynthesizer`.
- **Audio Export**: Export the synthesized speech as a `.caf` (PCM) audio file.
- **Obsidian Integration**: Send notes directly to Obsidian using the `obsidian://` URL scheme.
- **Customizable UI**: Toggle between system theme and custom background/text colors.

## Building for iOS Simulator
To build the application for the iOS Simulator, run:
```bash
./build_ios.sh
```

## Running in Simulator
After building, you can install and launch the app in a booted simulator:
```bash
xcrun simctl install booted MarkdownTTS-iOS.app
xcrun simctl launch booted com.user.MarkDownTTS-iOS
```

## Note on Device Deployment
To run on a real device, you will need to open the project in Xcode to handle code signing and provisioning profiles.
