package app.mendos

import app.mendos.core.scrub
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.firestore

/** F10: users/{uid}/repairs, shared with the web app. Firestore keeps writes offline and syncs later. */
object Repairs {
    data class Row(val label: String, val category: String, val outcome: String, val platform: String, val synced: Boolean)

    fun log(category: String, faultId: String, faultLabel: String, symptom: String, fixed: Boolean, price: List<Double>?) {
        val uid = Firebase.auth.currentUser?.uid ?: return
        val data = buildMap<String, Any> {
            put("category", category)
            put("faultId", faultId)
            put("faultLabel", faultLabel)
            put("symptomSummary", scrub(symptom).text.take(500))
            put("outcome", if (fixed) "fixed" else "not_fixed")
            put("platform", "android")
            put("createdAt", FieldValue.serverTimestamp())
            if (price != null) put("replacementPriceUsd", price)
        }
        Firebase.firestore.collection("users").document(uid).collection("repairs").add(data)
            .addOnFailureListener { android.util.Log.e("MendOS.Repairs", "Repair log was not saved", it) }
    }

    fun watch(cb: (List<Row>) -> Unit): (() -> Unit)? {
        val uid = Firebase.auth.currentUser?.uid ?: return null
        val reg = Firebase.firestore.collection("users").document(uid).collection("repairs")
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .addSnapshotListener(com.google.firebase.firestore.MetadataChanges.INCLUDE) { snap, _ ->
                cb(snap?.documents.orEmpty().map {
                    Row(
                        it.getString("faultLabel") ?: "?", it.getString("category") ?: "?", it.getString("outcome") ?: "?",
                        it.getString("platform") ?: "?", !it.metadata.hasPendingWrites(),
                    )
                })
            }
        return { reg.remove() }
    }
}
