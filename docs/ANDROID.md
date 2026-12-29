# Android app

`android/` is a small Kotlin shell around the same build as the website, so there is one source for both. The whole city is inside the APK (about 3 MB). The app asks for no permissions, not even internet access; links to sources open in the browser when tapped.

## Build

```bash
npm ci && npm run build
gradle -p android assembleDebug      # installs beside a released copy, as "Nairobi Twin (test)"
gradle -p android assembleRelease    # unsigned unless a key is given
```

Needs JDK 17, Gradle 8.9 or later and Android SDK 34. The **Android app** workflow builds both on every pull request and keeps them as an artifact.

To sign a release, set `TWIN_KEYSTORE`, `TWIN_KEYSTORE_PASSWORD` and `TWIN_KEY_ALIAS` before `assembleRelease`. The first published key is permanent: Android refuses updates signed with another one. Never commit a keystore. Raise `versionCode` in `android/app/build.gradle.kts` for each release.

## Behaviour

- Android 8 or newer, with Android System WebView 100 or newer; an older WebView gets a message with a link to update it.
- Requests are answered from the APK by `BundledSite.kt`. Everything else is refused.
- Drawing stops in the background. If Android ends the page's process, the app reopens the same area once, then asks.

## Memory

On touch devices the city view keeps four districts at most (`ROOM` in `src/cbd.js`) and unloads the farthest when another is needed. Their place buttons stay and load them again. Desktop browsers keep every district. Street-corner working data is dropped once the road meshes exist.

Script memory after visiting every district, measured in headless Chrome at phone size:

| | CBD only | After five or more districts |
|---|---|---|
| Before | 470 MB | over 1.6 GB, still growing |
| Now | 95 MB | about 240 MB, steady |

## Not yet tested

Frame rate, start time and memory on real phones, and TalkBack. Check these on a mid-range phone before each release.
