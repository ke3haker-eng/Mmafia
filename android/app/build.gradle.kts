import java.net.URI

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.yaso.mafia"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.yaso.mafia"
        minSdk = 24
        targetSdk = 35
        versionCode = 123
        versionName = "1.8.2"
    }

    signingConfigs {
        create("release") {
            val ks = file("my-release-key.jks")
            if (ks.exists()) {
                storeFile = ks
                storePassword = "Uc9JkvtYw114"
                keyAlias = "mafia"
                keyPassword = "Uc9JkvtYw114"
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            signingConfig = signingConfigs.getByName("release")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isDebuggable = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
}

tasks.register("fetchRubikFont") {
    val outFile = file("src/main/assets/www/assets/fonts/Rubik.ttf")
    outputs.file(outFile)
    doLast {
        if (!outFile.exists() || outFile.length() < 10_000L) {
            outFile.parentFile.mkdirs()
            val url = URI("https://raw.githubusercontent.com/google/fonts/main/ofl/rubik/Rubik%5Bwght%5D.ttf").toURL()
            url.openStream().use { input ->
                outFile.outputStream().use { output ->
                    input.copyTo(output)
                }
            }
            println("Downloaded Rubik.ttf (" + outFile.length() + " bytes)")
        }
    }
}

tasks.named("preBuild") {
    dependsOn("fetchRubikFont")
}
