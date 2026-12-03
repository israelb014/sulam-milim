# release-assets

`sulam-milim.apk` – the Android build of the current version, signed with the release key outside CI (the
repository has no signing secrets yet). The release workflow checks its version and that its signature matches
`ibfix-sulam/well-known/assetlinks.json` before attaching it to the GitHub release. Once the
`ANDROID_KEYSTORE_*` secrets exist, CI builds the APK itself and this file is no longer needed.
