#!/usr/bin/env bash
# Build and sign the release APK with keystore/sulam-milim-release.jks → release-assets/sulam-milim.apk
# Needs: ANDROID_HOME (Android SDK with build-tools 36), Java 21, and SM_KEYSTORE_PASSWORD (kept by the owner).
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SM_KEYSTORE_PASSWORD:?set SM_KEYSTORE_PASSWORD}"
: "${ANDROID_HOME:?set ANDROID_HOME}"
V=$(node -p "require('./package.json').version")
npm run build:app
npx cap sync android
export SM_KEYSTORE="$PWD/keystore/sulam-milim-release.jks" SM_KEY_ALIAS=sulam SM_KEY_PASSWORD="$SM_KEYSTORE_PASSWORD" APP_VERSION="v$V"
(cd android && chmod +x gradlew && ./gradlew clean testReleaseUnitTest assembleRelease --no-daemon -q)
mkdir -p release-assets
cp android/app/build/outputs/apk/release/app-release.apk release-assets/sulam-milim.apk
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
BADGING=$("$BT/aapt2" dump badging release-assets/sulam-milim.apk)   # no "| head" here: with pipefail SIGPIPE fails the check
grep -q "versionName='$V'" <<<"${BADGING%%$'\n'*}" || { echo "APK version is not $V"; exit 1; }
WANT=$(node -e "console.log(require('./ibfix-sulam/well-known/assetlinks.json')[0].target.sha256_cert_fingerprints[0].replace(/:/g,'').toLowerCase())")
"$BT/apksigner" verify --print-certs release-assets/sulam-milim.apk | grep -q "SHA-256 digest: $WANT" || { echo "signature does not match assetlinks.json"; exit 1; }
echo "release-assets/sulam-milim.apk: version $V, signed with the release key"
