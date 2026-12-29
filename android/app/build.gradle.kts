plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// The app carries the same build as the website: run `npm ci && npm run build` first.
val webBuild = rootProject.file("../dist")
val webAssets = layout.buildDirectory.dir("web-assets")
val copyWeb = tasks.register<Sync>("copyWeb") {
    doFirst { require(webBuild.resolve("index.html").isFile) { "Run `npm ci && npm run build` in the repository root first" } }
    from(webBuild) { into("web") }
    from(rootProject.file("../LICENSES_AND_ATTRIBUTION.md")) { into("web") }
    from(rootProject.file("../node_modules/three/LICENSE")) { into("web"); rename { "THREE-LICENSE.txt" } }
    into(webAssets)
}

// A release is signed only where its keystore is present; the key never enters Git.
val keystore: String? = System.getenv("TWIN_KEYSTORE")

android {
    namespace = "org.batwana.nairobitwin"
    compileSdk = 34
    defaultConfig {
        applicationId = "org.batwana.nairobitwin"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }
    if (keystore != null) signingConfigs.create("release") {
        storeFile = file(keystore)
        storePassword = System.getenv("TWIN_KEYSTORE_PASSWORD")
        keyAlias = System.getenv("TWIN_KEY_ALIAS")
        keyPassword = System.getenv("TWIN_KEY_PASSWORD") ?: System.getenv("TWIN_KEYSTORE_PASSWORD")
    }
    buildTypes {
        // Installs beside a released copy, so trying a build never touches it.
        debug { applicationIdSuffix = ".test"; resValue("string", "app_name", "Nairobi Twin (test)") }
        release {
            resValue("string", "app_name", "Nairobi Twin")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = if (keystore != null) signingConfigs.getByName("release") else null
        }
    }
    sourceSets["main"].assets.srcDir(webAssets)
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}
tasks.named("preBuild") { dependsOn(copyWeb) }
