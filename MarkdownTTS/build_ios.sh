#!/bin/bash

# Define variables
PROJECT_NAME="MarkdownTTS-iOS"
APP_BUNDLE="${PROJECT_NAME}.app"
SDK="iphonesimulator"
ARCH="arm64" 
TARGET="${ARCH}-apple-ios16.0-simulator"

# Try to find Xcode if not set
if [ -z "$DEVELOPER_DIR" ]; then
    if [ -d "/Applications/Xcode.app" ]; then
        export DEVELOPER_DIR="/Applications/Xcode.app/Contents/Developer"
    fi
fi

# Get SDK path
SDK_PATH=$(xcrun --sdk $SDK --show-sdk-path 2>/dev/null)

if [ -z "$SDK_PATH" ]; then
    echo "Error: iOS Simulator SDK not found. Please ensure Xcode is installed and configured correctly."
    exit 1
fi

# Cleanup
rm -rf "$APP_BUNDLE"
mkdir -p "$APP_BUNDLE"

# Compile the app for iOS Simulator
echo "Compiling for iOS Simulator ($TARGET) using SDK at $SDK_PATH..."
swiftc iOS/MarkdownTTS-iOS/App.swift \
    -o "${APP_BUNDLE}/${PROJECT_NAME}" \
    -O \
    -sdk "$SDK_PATH" \
    -target "$TARGET" \
    -framework SwiftUI \
    -framework UIKit \
    -framework AVFoundation \
    -parse-as-library

if [ $? -ne 0 ]; then
    echo "Compilation failed."
    exit 1
fi

# Copy Info.plist
cp iOS/MarkdownTTS-iOS/Info.plist "${APP_BUNDLE}/Info.plist"

# Add PkgInfo
echo "APPL????" > "${APP_BUNDLE}/PkgInfo"

echo "Successfully built ${APP_BUNDLE}"
echo "Note: This is a simulator build. To run on a device, you need to use Xcode for code signing."
echo "You can run this in the simulator using: xcrun simctl install booted ${APP_BUNDLE} && xcrun simctl launch booted com.user.MarkDownTTS-iOS"
