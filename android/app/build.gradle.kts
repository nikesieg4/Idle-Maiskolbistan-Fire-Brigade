import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

/* Version kommt aus web/version.json – eine Quelle für Spiel und App */
val versionsDatei = rootProject.file("../web/version.json")
val versionsText = if (versionsDatei.exists()) versionsDatei.readText() else "{}"
fun ausJson(name: String, standard: String): String =
    Regex("\"$name\"\\s*:\\s*\"?([^\",}]+)\"?").find(versionsText)?.groupValues?.get(1)?.trim() ?: standard

val spielVersion = ausJson("spielVersion", "1.0.0")
val versionsNummer = ausJson("versionCode", "1").toInt()

android {
    namespace = "app.maiskolbisoft.feuerwache"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.maiskolbisoft.feuerwache"
        minSdk = 24
        targetSdk = 35
        versionCode = versionsNummer
        versionName = spielVersion
        resValue("string", "spiel_version", spielVersion)
        buildConfigField("String", "UPDATE_URL",
            "\"https://nikesieg4.github.io/Idle-Maiskolbistan-Fire-Brigade/update.json\"")
    }

    signingConfigs {
        create("freigabe") {
            // Werte kommen aus Umgebungsvariablen (GitHub-Secrets) oder schluessel.properties
            val datei = rootProject.file("schluessel.properties")
            val p = Properties()
            if (datei.exists()) datei.inputStream().use { p.load(it) }
            fun wert(umgebung: String, eigenschaft: String): String? =
                (System.getenv(umgebung) ?: p.getProperty(eigenschaft))?.takeIf { it.isNotBlank() }
            val pfad = wert("ANDROID_KEYSTORE_PFAD", "pfad")
            if (pfad != null && file(pfad).exists()) {
                storeFile = file(pfad)
                storePassword = wert("ANDROID_KEYSTORE_PASSWORT", "passwort")
                keyAlias = wert("ANDROID_SCHLUESSEL_NAME", "name")
                keyPassword = wert("ANDROID_SCHLUESSEL_PASSWORT", "schluesselPasswort")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            val s = signingConfigs.getByName("freigabe")
            signingConfig = if (s.storeFile != null) s else signingConfigs.getByName("debug")
        }
        debug {
            applicationIdSuffix = ".test"
            versionNameSuffix = "-test"
        }
    }

    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    packaging { resources.excludes += setOf("/META-INF/{AL2.0,LGPL2.1}") }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}

/* Das Spiel aus web/ in die App-Assets kopieren – eine Quelle für Pages und APK */
val spielKopieren by tasks.registering(Copy::class) {
    from(rootProject.file("../web")) {
        exclude("**/.DS_Store")
        exclude("vorschau_breit.jpg")   // nur für die Spiele-Seite, nicht in die App
    }
    into(layout.projectDirectory.dir("src/main/assets/web"))
}
tasks.named("preBuild") { dependsOn(spielKopieren) }
