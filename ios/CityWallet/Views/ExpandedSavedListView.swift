import SwiftUI

/// Open wallet view: cards laid out in a vertical scroll, slightly overlapping.
/// Cards scrolled below the lip are masked by the lip overlay rendered above this view.
struct ExpandedSavedListView: View {
    let saved: [Offer]
    let merchants: [String: (name: String, distance: Int)]
    let namespace: Namespace.ID
    let onTap: (Offer) -> Void

    var body: some View {
        // Newest at top, oldest at bottom
        let ordered = Array(saved.reversed())

        ScrollView(showsIndicators: false) {
            VStack(spacing: 14) {
                ForEach(ordered) { offer in
                    let m = merchants[offer.merchant_id] ?? (name: "Saved", distance: 0)
                    OfferCardView(offer: offer, merchantName: m.name, distanceM: m.distance)
                        // isSource: true on BOTH sides because the if/else means
                        // only one is in the tree at a time. SwiftUI matches the
                        // id across the conditional render and interpolates the
                        // frame change in BOTH directions, not just open.
                        .matchedGeometryEffect(id: offer.id, in: namespace, isSource: true)
                        .onTapGesture { onTap(offer) }
                }
            }
            .padding(.bottom, 140)
            .padding(.top, 20)
        }
    }
}
