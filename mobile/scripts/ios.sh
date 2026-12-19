#!/usr/bin/env bash
set -euo pipefail
xcodebuild -version
sdk=$(xcrun --sdk iphoneos --show-sdk-version)
[[ "${sdk%%.*}" -ge 26 ]]
project=ios/App/App.xcodeproj
args=(-project "$project" -scheme App -configuration Release -derivedDataPath "$RUNNER_TEMP/skyward-build" CURRENT_PROJECT_VERSION="$SKYWARD_BUILD_NUMBER")
if [[ "$MODE" == preview ]]; then
  xcodebuild "${args[@]}" -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
  app="$RUNNER_TEMP/skyward-build/Build/Products/Release-iphonesimulator/App.app"
  test -f "$app/public/index.html"
  ditto -c -k --keepParent "$app" "out/$PRODUCT-simulator.zip"
  exit
fi
[[ "$MODE" == release ]]
: "${IOS_P12_BASE64:?}" "${IOS_P12_PASSWORD:?}" "${IOS_PROFILE_BASE64:?}" "${IOS_TEAM_ID:?}"
umask 077
work=$(mktemp -d "$RUNNER_TEMP/signing.XXXXXX")
kc="$work/build.keychain-db"
cleanup() {
  security delete-keychain "$kc" || true
  if [[ -n "${profile:-}" ]]; then rm -f "$profile"; fi
  rm -f "$work/"{cert.p12,profile.mobileprovision,profile.plist,export.plist}
}
trap cleanup EXIT
printf '%s' "$IOS_P12_BASE64" | base64 -D > "$work/cert.p12"
printf '%s' "$IOS_PROFILE_BASE64" | base64 -D > "$work/profile.mobileprovision"
unset IOS_P12_BASE64 IOS_PROFILE_BASE64
security cms -D -i "$work/profile.mobileprovision" > "$work/profile.plist"
uuid=$(plutil -extract UUID raw "$work/profile.plist")
[[ "$uuid" =~ ^[A-Fa-f0-9-]+$ ]]
[[ "$(/usr/libexec/PlistBuddy -c 'Print :Entitlements:application-identifier' "$work/profile.plist")" == "$IOS_TEAM_ID.app.skywardx.mobile" ]]
profile="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles/$uuid.mobileprovision"
mkdir -p "$(dirname "$profile")"
cp "$work/profile.mobileprovision" "$profile"
password=$(openssl rand -hex 32)
security create-keychain -p "$password" "$kc"
security unlock-keychain -p "$password" "$kc"
security set-keychain-settings -lut 3600 "$kc"
security import "$work/cert.p12" -P "$IOS_P12_PASSWORD" -T /usr/bin/codesign -k "$kc"
unset IOS_P12_PASSWORD
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$kc" >/dev/null
security list-keychains -d user -s "$kc"
archive="$RUNNER_TEMP/App.xcarchive"
xcodebuild "${args[@]}" -destination 'generic/platform=iOS' -archivePath "$archive" \
  CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM="$IOS_TEAM_ID" CODE_SIGN_IDENTITY="Apple Distribution" \
  PROVISIONING_PROFILE_SPECIFIER="$uuid" archive
cat > "$work/export.plist" <<EOF
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>export</string>
<key>teamID</key><string>$IOS_TEAM_ID</string>
<key>signingStyle</key><string>manual</string>
<key>manageAppVersionAndBuildNumber</key><false/>
<key>provisioningProfiles</key><dict><key>app.skywardx.mobile</key><string>$uuid</string></dict>
</dict></plist>
EOF
xcodebuild -exportArchive -archivePath "$archive" -exportPath "$work/export" -exportOptionsPlist "$work/export.plist"
cp "$work/export/"*.ipa "out/$PRODUCT.ipa"
ditto -x -k "out/$PRODUCT.ipa" "$work/verify"
codesign --verify --deep --strict "$work/verify/Payload/App.app"
test -d "$archive/dSYMs/App.app.dSYM"
ditto -c -k --keepParent "$archive/dSYMs" "out/$PRODUCT-dSYM.zip"
