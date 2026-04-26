import SwiftUI

/// Saved wallet cards. Stack is pinned to BOTTOM of available area so the newest
/// card always reaches the pocket lip — regardless of how many cards exist.
/// Newest card = bottom of pile (peeks most into lip), older cards stack upward.
struct SavedStackView: View {
    let saved: [Offer]
    let merchants: [String: (name: String, distance: Int)]
    let namespace: Namespace.ID
    let onTap: (Offer) -> Void

    private let peek: CGFloat = 12
    /// 3 fully-visible cards + 1 ghost trailing card that fades to hint there's more
    private let maxVisible = 4

    var body: some View {
        let visible = Array(saved.suffix(maxVisible))
        let count = visible.count

        ZStack(alignment: .bottom) {
            ForEach(Array(visible.enumerated()), id: \.element.id) { idx, offer in
                let fromBottom = Double(count - 1 - idx) // 0 = newest = lowest
                let m = merchants[offer.merchant_id] ?? (name: "Saved", distance: 0)

                // Opacity ramp: 0..2 fully visible, 3+ fades to hint
                let opacity: Double = {
                    switch fromBottom {
                    case 0, 1, 2: return 1.0
                    case 3: return 0.35
                    default: return 0.0
                    }
                }()

                OfferCardView(offer: offer, merchantName: m.name, distanceM: m.distance)
                    .matchedGeometryEffect(id: offer.id, in: namespace, isSource: true)
                    .scaleEffect(1.0 - 0.02 * fromBottom)
                    .offset(y: -CGFloat(fromBottom) * peek)
                    .opacity(opacity)
                    .zIndex(Double(idx))
                    .onTapGesture { onTap(offer) }
                    // Open: cards leave via opacity while mGeo morphs them out to expanded.
                    // Close: cards return via opacity while mGeo morphs them back into pocket.
                    .transition(.opacity)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
    }

    private func mockupAccent(for offer: Offer) -> Color {
        let idx = saved.firstIndex(where: { $0.id == offer.id }) ?? 0
        return idx % 2 == 0 ? mockupYellow : mockupGreen
    }
}

let mockupYellow = Color(red: 0.95, green: 0.72, blue: 0.20)
let mockupGreen = Color(red: 0.32, green: 0.55, blue: 0.32)
