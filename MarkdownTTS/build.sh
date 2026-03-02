#!/bin/bash

# Create app bundle structure
mkdir -p MarkdownTTS.app/Contents/MacOS
mkdir -p MarkdownTTS.app/Contents/Resources

# Create Info.plist
cat > MarkdownTTS.app/Contents/Info.plist <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleExecutable</key>
    <string>MarkdownTTS</string>
    <key>CFBundleIdentifier</key>
    <string>com.user.MarkDownTTS</string>
    <key>CFBundleName</key>
    <string>MarkdownTTS</string>
    <key>CFBundlePackageType</key>
    <string>APPL</string>
    <key>CFBundleShortVersionString</key>
    <string>1.1</string>
    <key>CFBundleIconFile</key>
    <string>AppIcon</string>
    <key>LSMinimumSystemVersion</key>
    <string>13.0</string>
</dict>
</plist>
EOF

# Compile the icon generator and run it
echo "Generating App Icon..."
swiftc make_icon.swift -o generate_icon -framework SwiftUI -framework AppKit
./generate_icon

# Create iconset and .icns file
mkdir -p AppIcon.iconset
sips -z 16 16     AppIcon.png --out AppIcon.iconset/icon_16x16.png
sips -z 32 32     AppIcon.png --out AppIcon.iconset/icon_16x16@2x.png
sips -z 32 32     AppIcon.png --out AppIcon.iconset/icon_32x32.png
sips -z 64 64     AppIcon.png --out AppIcon.iconset/icon_32x32@2x.png
sips -z 128 128   AppIcon.png --out AppIcon.iconset/icon_128x128.png
sips -z 256 256   AppIcon.png --out AppIcon.iconset/icon_128x128@2x.png
sips -z 256 256   AppIcon.png --out AppIcon.iconset/icon_256x256.png
sips -z 512 512   AppIcon.png --out AppIcon.iconset/icon_256x256@2x.png
sips -z 512 512   AppIcon.png --out AppIcon.iconset/icon_512x512.png
sips -z 1024 1024 AppIcon.png --out AppIcon.iconset/icon_512x512@2x.png

iconutil -c icns AppIcon.iconset
cp AppIcon.icns MarkdownTTS.app/Contents/Resources/

# Cleanup temporary icon files
rm -rf AppIcon.iconset generate_icon AppIcon.png AppIcon.icns

# Compile the main app
echo "Compiling MarkdownTTS..."
swiftc App.swift -o MarkdownTTS.app/Contents/MacOS/MarkdownTTS -O -framework SwiftUI -framework AppKit -framework AVFoundation -parse-as-library

if [ $? -eq 0 ]; then
    # Refresh Icon Cache
    touch MarkdownTTS.app
    echo "Successfully built MarkdownTTS.app with icon"
    echo "You can now run it with: open MarkdownTTS.app"
else
    echo "Build failed."
fi
