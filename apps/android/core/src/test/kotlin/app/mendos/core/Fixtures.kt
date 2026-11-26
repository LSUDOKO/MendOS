package app.mendos.core

import java.io.File
import kotlinx.serialization.json.Json

/** Reads the TypeScript package's vectors and starter packs in place (paths set by core/build.gradle.kts). */
object Fixtures {
    val json = Json { ignoreUnknownKeys = false }

    private fun dir(prop: String): File {
        val path = requireNotNull(System.getProperty(prop)) { "system property $prop is not set" }
        return File(path).also { require(it.isDirectory) { "$prop=$path is not a directory" } }
    }

    fun vector(name: String): String = File(dir("vectors.dir"), name).readText()

    val packs: List<RepairPack> by lazy {
        dir("packs.dir").listFiles { f -> f.extension == "json" }!!.sortedBy { it.name }.map { parsePack(it.readText()) }
    }

    fun pack(category: DeviceType): RepairPack = requireNotNull(packFor(category, packs)) { "no pack for $category" }
}
