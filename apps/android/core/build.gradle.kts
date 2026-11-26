// Pure Kotlin port of packages/shared-core: no Android or Firebase imports, tested on the JVM
// against the same JSON vectors as the TypeScript code.
plugins {
    alias(libs.plugins.kotlin.jvm)
    alias(libs.plugins.kotlin.serialization)
}

kotlin { jvmToolchain(21) }

dependencies {
    implementation(libs.serialization.json)
    testImplementation(libs.kotlin.test)
    testImplementation(libs.junit)
}

tasks.test {
    // Shared vectors live in the TypeScript package; both implementations must pass them.
    systemProperty("vectors.dir", rootProject.file("../../packages/shared-core/tests/vectors").absolutePath)
    systemProperty("packs.dir", rootProject.file("../../packages/shared-core/src/packs/starter").absolutePath)
    testLogging { events("failed"); showStandardStreams = false; exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL }
}
