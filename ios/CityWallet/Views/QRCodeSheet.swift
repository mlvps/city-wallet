import SwiftUI
import CoreImage
import CoreImage.CIFilterBuiltins
import UIKit

struct QRCodeSheet: View {
    let offer: Offer
    let merchantName: String
    let onDismiss: () -> Void

    var body: some View {
        VStack(spacing: 24) {
            HStack {
                Spacer()
                Button(action: onDismiss) {
                    Image(systemName: "xmark")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(.secondary)
                        .padding(8)
                        .background(.ultraThinMaterial, in: Circle())
                }
            }

            Spacer(minLength: 0)

            VStack(spacing: 6) {
                Text(merchantName)
                    .font(.system(.subheadline, design: .serif))
                    .foregroundStyle(.secondary)
                    .tracking(2)
                    .textCase(.uppercase)
                Text(offer.headline)
                    .font(.system(.title2, design: .serif).bold())
                    .multilineTextAlignment(.center)
            }
            .padding(.horizontal, 24)

            ZStack {
                RoundedRectangle(cornerRadius: 24)
                    .fill(Color.white)
                    .shadow(color: .black.opacity(0.15), radius: 16, y: 4)
                if let img = qrImage(payload: "citywallet://redeem/\(offer.id)") {
                    Image(uiImage: img)
                        .interpolation(.none)
                        .resizable()
                        .scaledToFit()
                        .padding(20)
                }
            }
            .frame(width: 260, height: 260)

            VStack(spacing: 4) {
                Text("\(offer.discount_pct)% OFF")
                    .font(.system(.title3, design: .serif).bold())
                    .foregroundStyle(.orange)
                Text("Show at counter • \(qrExpiryText)")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }

            Spacer(minLength: 0)
        }
        .padding(.horizontal, 20)
        .padding(.top, 16)
        .padding(.bottom, 32)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(.systemBackground))
    }

    private var qrExpiryText: String {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let date = f.date(from: offer.expires_at)
            ?? ISO8601DateFormatter().date(from: offer.expires_at)
        guard let date else { return "no expiry" }
        let secs = Int(date.timeIntervalSinceNow)
        if secs <= 0 { return "expired" }
        let mins = secs / 60
        if mins < 60 { return "expires in \(mins) min" }
        return "expires in \(mins / 60)h \(mins % 60)m"
    }

    private func qrImage(payload: String) -> UIImage? {
        let f = CIFilter.qrCodeGenerator()
        f.message = Data(payload.utf8)
        f.correctionLevel = "M"
        guard let ci = f.outputImage else { return nil }
        let scaled = ci.transformed(by: CGAffineTransform(scaleX: 12, y: 12))
        let ctx = CIContext()
        guard let cg = ctx.createCGImage(scaled, from: scaled.extent) else { return nil }
        return UIImage(cgImage: cg)
    }
}
