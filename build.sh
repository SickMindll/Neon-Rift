#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SDK_JAR="${ANDROID_JAR:-$HOME/.local/share/android-sdk/android-35/android.jar}"
BUILD_DIR="$PROJECT_DIR/build"
DIST_DIR="$PROJECT_DIR/dist"
KEYSTORE_DIR="$PROJECT_DIR/.keystore"
KEYSTORE="$KEYSTORE_DIR/debug.keystore"
APP_VERSION="1.7.1"
OUT_APK="$DIST_DIR/OrbitStrike-v${APP_VERSION}.apk"

if [ ! -f "$SDK_JAR" ]; then
  echo "ERROR: android.jar not found at $SDK_JAR" >&2
  echo "Set ANDROID_JAR=/path/to/android.jar and retry." >&2
  exit 1
fi

for tool in aapt2 javac d8 apksigner keytool python3 zip; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "ERROR: Required tool '$tool' is missing." >&2
    exit 1
  fi
done

echo "[1/7] Generating launcher icons..."
python3 "$PROJECT_DIR/scripts/generate_icons.py"

echo "[2/7] Preparing build directories..."
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/res_zip" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex" "$BUILD_DIR/assets/www" "$DIST_DIR" "$KEYSTORE_DIR"

cp -r "$PROJECT_DIR/web/"* "$BUILD_DIR/assets/www/"

echo "[3/7] Compiling Android resources with aapt2..."
aapt2 compile --dir "$PROJECT_DIR/android/res" -o "$BUILD_DIR/res_compiled.zip"

echo "[4/7] Linking resources, manifest, and assets..."
aapt2 link \
  -o "$BUILD_DIR/unsigned.apk" \
  -I "$SDK_JAR" \
  --manifest "$PROJECT_DIR/android/AndroidManifest.xml" \
  -A "$BUILD_DIR/assets" \
  --java "$BUILD_DIR/gen" \
  --auto-add-overlay \
  "$BUILD_DIR/res_compiled.zip"

echo "[5/7] Compiling Java sources and converting to DEX..."
mapfile -t JAVA_FILES < <(find "$PROJECT_DIR/android/src" "$BUILD_DIR/gen" -name '*.java')
javac -source 1.8 -target 1.8 -Xlint:-options -cp "$SDK_JAR" -d "$BUILD_DIR/classes" "${JAVA_FILES[@]}"

mapfile -t CLASS_FILES < <(find "$BUILD_DIR/classes" -name '*.class')
d8 --min-api 24 --lib "$SDK_JAR" --output "$BUILD_DIR/dex" "${CLASS_FILES[@]}"

(cd "$BUILD_DIR/dex" && zip -q -u "$BUILD_DIR/unsigned.apk" classes.dex)

echo "[6/7] Aligning APK..."
python3 "$PROJECT_DIR/scripts/zipalign.py" "$BUILD_DIR/unsigned.apk" "$BUILD_DIR/aligned.apk"

echo "[7/7] Signing APK..."
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass android \
    -alias orbitstrike_debug \
    -keypass android \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=OrbitStrike Dev,OU=Game,O=OrbitStrike,L=Prague,C=CZ" >/dev/null 2>&1
fi

rm -f "$OUT_APK"
apksigner sign \
  --ks "$KEYSTORE" \
  --ks-pass pass:android \
    --ks-key-alias orbitstrike_debug \
    --key-pass pass:android \
    --out "$OUT_APK" \
    "$BUILD_DIR/aligned.apk"

apksigner verify --verbose "$OUT_APK"
ls -lh "$OUT_APK"
echo "Build complete: $OUT_APK"
