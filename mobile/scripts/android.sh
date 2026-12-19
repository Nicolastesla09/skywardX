#!/usr/bin/env bash
set -euo pipefail
sdkmanager="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
"$sdkmanager" 'platforms;android-36' 'build-tools;35.0.0'
cd android
if [[ "$MODE" == preview ]]; then
  ./gradlew --no-daemon :app:assembleDebug
  apk="../out/$PRODUCT-debug.apk"
  cp app/build/outputs/apk/debug/app-debug.apk "$apk"
  "$ANDROID_HOME/build-tools/35.0.0/apksigner" verify "$apk"
elif [[ "$MODE" == release ]]; then
  : "${ANDROID_KEYSTORE_BASE64:?}" "${ANDROID_STORE_PASSWORD:?}" "${ANDROID_KEY_ALIAS:?}" "${ANDROID_KEY_PASSWORD:?}"
  umask 077
  export ANDROID_KEYSTORE_PATH="$RUNNER_TEMP/skyward-upload.jks"
  trap 'rm -f "$ANDROID_KEYSTORE_PATH"' EXIT
  printf '%s' "$ANDROID_KEYSTORE_BASE64" | base64 --decode > "$ANDROID_KEYSTORE_PATH"
  unset ANDROID_KEYSTORE_BASE64
  ./gradlew --no-daemon :app:bundleRelease
  aab="../out/$PRODUCT-release.aab"
  cp app/build/outputs/bundle/release/app-release.aab "$aab"
  jarsigner -verify "$aab" | tee "$RUNNER_TEMP/verification.log"
  grep -q 'jar verified' "$RUNNER_TEMP/verification.log"
else
  exit 1
fi
