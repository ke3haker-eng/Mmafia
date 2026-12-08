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
        versionCode = 106
        versionName = "1.5.0"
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
