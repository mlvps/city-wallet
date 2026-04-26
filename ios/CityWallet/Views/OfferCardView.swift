import SwiftUI

/// Solid brand-colored card. White serif headline + merchant on left,
/// big white discount number on right.
struct OfferCardView: View {
    let offer: Offer
    let merchantName: String
    let distanceM: Int
    var accentOverride: Color? = nil

    var body: some View {
        HStack(spacing: 12) {
            // LEFT: text
            VStack(alignment: .leading, spacing: 4) {
                Text(offer.headline)
                    .font(.system(size: 22, weight: .bold, design: .serif))
                    .foregroundStyle(.white)
                    .lineLimit(2)
                    .minimumScaleFactor(0.85)

                Spacer(minLength: 6)

                HStack(spacing: 6) {
                    Text("\(merchantName), \(distanceM)m")
                        .font(.system(size: 14, weight: .medium, design: .rounded))
                        .foregroundStyle(.white.opacity(0.85))
                    Image(systemName: "arrow.right.circle")
                        .font(.system(size: 16, weight: .light))
                        .foregroundStyle(.white.opacity(0.85))
                }

                if let expiry = expiryText {
                    HStack(spacing: 4) {
                        Image(systemName: "clock")
                            .font(.system(size: 10, weight: .semibold))
                        Text(expiry)
                            .font(.system(size: 11, weight: .semibold, design: .rounded))
                    }
                    .foregroundStyle(.white.opacity(0.75))
                    .padding(.top, 1)
                }
            }
            .padding(.leading, 18)
            .padding(.vertical, 14)
            .frame(maxWidth: .infinity, alignment: .leading)

            // RIGHT: big discount
            HStack(alignment: .top, spacing: 0) {
                Text("\(offer.discount_pct)")
                    .font(.system(size: 56, weight: .heavy, design: .serif))
                    .foregroundStyle(.white)
                Text("%")
                    .font(.system(size: 22, weight: .heavy, design: .serif))
                    .foregroundStyle(.white.opacity(0.9))
                    .padding(.top, 8)
            }
            .padding(.trailing, 18)
        }
        .frame(height: 110)
        .background(resolvedAccent)
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private var expiryText: String? {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let date = f.date(from: offer.expires_at)
            ?? ISO8601DateFormatter().date(from: offer.expires_at)
        guard let date else { return nil }
        let secs = Int(date.timeIntervalSinceNow)
        if secs <= 0 { return "Expired" }
        let mins = secs / 60
        if mins < 60 { return "Expires in \(mins) min" }
        let hours = mins / 60
        let rem = mins % 60
        return rem == 0 ? "Expires in \(hours)h" : "Expires in \(hours)h \(rem)m"
    }

    private var resolvedAccent: Color {
        if let override = accentOverride { return override }
        guard let rgb = rgbComponents(of: offer.color_accent) else { return mockupCoral }
        if isBrownish(r: rgb.r, g: rgb.g, b: rgb.b) { return mockupCoral }
        return Color(red: rgb.r, green: rgb.g, blue: rgb.b)
    }

    private func rgbComponents(of hex: String) -> (r: Double, g: Double, b: Double)? {
        let h = hex.replacingOccurrences(of: "#", with: "")
        guard h.count == 6, let v = UInt32(h, radix: 16) else { return nil }
        return (
            Double((v >> 16) & 0xff) / 255,
            Double((v >> 8) & 0xff) / 255,
            Double(v & 0xff) / 255
        )
    }

    private func isBrownish(r: Double, g: Double, b: Double) -> Bool {
        let maxC = max(r, g, b), minC = min(r, g, b)
        let brightness = (maxC + minC) / 2
        let chroma = maxC - minC
        return r >= g && g >= b && r - b < 0.45 && brightness < 0.55 && chroma < 0.35
    }
}

extension Color {
    init?(hex: String) {
        var h = hex.replacingOccurrences(of: "#", with: "")
        guard h.count == 6, let v = UInt32(h, radix: 16) else { return nil }
        let r = Double((v >> 16) & 0xff) / 255
        let g = Double((v >> 8) & 0xff) / 255
        let b = Double(v & 0xff) / 255
        self = Color(red: r, green: g, blue: b)
        _ = h
    }
}
