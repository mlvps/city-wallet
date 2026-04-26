import SwiftUI

let mockupCoral = Color(red: 0.78, green: 0.32, blue: 0.28)

/// Active voucher deck. Floats above the wallet pocket.
/// Drag DOWN past threshold → save (animates toward pocket).
/// Drag LEFT/RIGHT → skip.
struct CardDeckView: View {
    let offers: [Offer]
    let merchants: [String: (name: String, distance: Int)]
    let namespace: Namespace.ID
    let savingId: String?
    let onSave: (Offer) -> Void
    let onSkip: (Offer) -> Void

    @State private var topOffset: CGSize = .zero
    @State private var topRotation: Double = 0
    /// ID of the card currently receiving the drag offset/rotation. Without
    /// this, after a save the next card slips into idx=0 and inherits the
    /// stale topOffset → it momentarily renders inside the wallet.
    @State private var draggingId: String?

    private let saveThreshold: CGFloat = 70
    private let skipThreshold: CGFloat = 110
    private let stagger: CGFloat = 14

    var body: some View {
        let visible = offers.filter { $0.id != savingId }

        ZStack(alignment: .top) {
            ForEach(Array(visible.prefix(3).enumerated().reversed()), id: \.element.id) { idx, offer in
                let i = Double(idx)
                let m = merchants[offer.merchant_id] ?? (name: "Merchant", distance: 0)

                OfferCardView(offer: offer, merchantName: m.name, distanceM: m.distance)
                    .matchedGeometryEffect(id: offer.id, in: namespace, isSource: true)
                    .scaleEffect(1.0 - 0.04 * i)
                    .offset(y: i * stagger)
                    .offset(offer.id == draggingId ? topOffset : .zero)
                    .rotationEffect(offer.id == draggingId ? .degrees(topRotation) : .zero)
                    .gesture(idx == 0 ? dragGesture(for: offer) : nil)
                    .animation(.spring(response: 0.4, dampingFraction: 0.78), value: topOffset)
                    .zIndex(Double(visible.count - idx))
                    .transition(.asymmetric(
                        insertion: .scale(scale: 0.9).combined(with: .opacity),
                        removal: .opacity
                    ))
            }

            if visible.isEmpty {
                emptyState
            }
        }
        .frame(maxWidth: .infinity, alignment: .top)
    }

    private var emptyState: some View {
        VStack(spacing: 10) {
            Image(systemName: "checkmark.seal.fill")
                .font(.system(size: 36))
                .foregroundStyle(.secondary)
            Text("Alles eingesammelt")
                .font(.system(.subheadline, design: .rounded).weight(.medium))
                .foregroundStyle(.secondary)
        }
        .padding(.top, 30)
        .frame(maxWidth: .infinity)
    }

    private func dragGesture(for offer: Offer) -> some Gesture {
        DragGesture()
            .onChanged { v in
                draggingId = offer.id
                topOffset = v.translation
                topRotation = Double(v.translation.width / 24)
            }
            .onEnded { v in
                let dy = v.translation.height
                let dx = v.translation.width
                if dy > saveThreshold && abs(dy) > abs(dx) {
                    // Keep offset/rotation tied to THIS offer.id so matchedGeometry
                    // animates from drop position. Next card stays put because
                    // its id no longer matches draggingId.
                    onSave(offer)
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) {
                        if draggingId == offer.id {
                            draggingId = nil
                            topOffset = .zero
                            topRotation = 0
                        }
                    }
                } else if abs(dx) > skipThreshold {
                    let dir: CGFloat = dx > 0 ? 1 : -1
                    withAnimation(.spring(response: 0.3, dampingFraction: 0.78)) {
                        topOffset = CGSize(width: dir * 700, height: 0)
                        topRotation = Double(dir * 25)
                    }
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                        onSkip(offer)
                        if draggingId == offer.id {
                            draggingId = nil
                            topOffset = .zero
                            topRotation = 0
                        }
                    }
                } else {
                    withAnimation(.spring(response: 0.4, dampingFraction: 0.7)) {
                        topOffset = .zero
                        topRotation = 0
                    }
                    draggingId = nil
                }
            }
    }
}
