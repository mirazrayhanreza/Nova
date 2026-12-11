# Building NOVA Android APK & Windows EXE

## Option 1: Automatic Build via GitHub Actions (Recommended)
1. Export or push this project to your GitHub repository.
2. Open the **Actions** tab in your GitHub repository.
3. The **Build NOVA Android APK & Windows EXE** workflow runs automatically on push (or click **Run workflow**).
4. Once finished, download **NOVA-Android-APK** (`app-debug.apk`) or **NOVA-Windows-EXE** (`NOVA-*.exe`) directly from the workflow **Artifacts** section.

## Option 2: Local Build
### Android APK (requires Android Studio / JDK 21)
```bash
npm install
npm run build
npm install --no-save @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```
Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`

### Windows Desktop EXE
```bash
npm install
npm run build
npm install --no-save electron electron-builder
npx electron-builder --win portable --config.appId=com.nova.assistant --config.productName=NOVA --config.directories.output=release --config.files="dist/**/*" --config.files="electron/**/*" --config.extraMetadata.main=electron/main.cjs
```
Output EXE: `release/NOVA-*.exe`
