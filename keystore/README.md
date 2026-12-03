# Android release key

`sulam-milim-release.jks` – the signing key of every Android release (PKCS12, RSA 4096, alias `sulam`,
SHA-256 `31:E3:88:3C:81:01:7C:98:77:F2:FE:13:80:47:6A:88:A5:68:A9:39:8C:2B:27:A6:89:90:0E:B7:C7:83:6D:E4`).
The same fingerprint is in `ibfix-sulam/well-known/assetlinks.json` (App Links).

The password is **not** in the repository – the owner keeps it. Never commit it.

Build + sign a release APK (in a session that has the Android SDK):

```sh
SM_KEYSTORE_PASSWORD='<password>' scripts/build-apk.sh
```

The script builds the bundled game, signs with this key, verifies version + fingerprint and writes
`release-assets/sulam-milim.apk`; pushing it to main with the bumped version releases it (see STATUS.md).
