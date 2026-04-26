import SwiftUI

/// Wallet pocket — composes WalletBackPanelView + cards + WalletLipView.
/// Split into separate views so callers can stack other content (e.g. an
/// expanded scrolling card list) BETWEEN the back panel and the lip.
struct WalletPocketView<CardContent: View>: View {
    let cityLabel: String
    @ViewBuilder var cards: () -> CardContent

    var body: some View {
        GeometryReader { geo in
            let lipHeight = geo.size.height * 0.62

            ZStack(alignment: .bottom) {
                WalletBackPanelView()
                    .ignoresSafeArea(edges: .bottom)

                cards()
                    .padding(.horizontal, 14)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                    // 30pt of newest card overlaps lip
                    .padding(.bottom, lipHeight - 30)

                WalletLipView(cityLabel: cityLabel)
                    .frame(height: lipHeight)
                    .ignoresSafeArea(edges: .bottom)
            }
        }
    }
}

// MARK: - Back panel

struct WalletBackPanelView: View {
    private let cornerRadius: CGFloat = 38

    var body: some View {
        UnevenRoundedRectangle(cornerRadii: .init(
            topLeading: cornerRadius, bottomLeading: 0,
            bottomTrailing: 0, topTrailing: cornerRadius
        ))
        .fill(Color.black)
        .overlay(backPanelLeather)
    }

    private var backPanelLeather: some View {
        Color(red: 0.62, green: 0.56, blue: 0.46)
            .clipShape(UnevenRoundedRectangle(cornerRadii: .init(
                topLeading: cornerRadius, bottomLeading: 0,
                bottomTrailing: 0, topTrailing: cornerRadius
            )))
    }
}

// MARK: - Lip

struct WalletLipView: View {
    let cityLabel: String

    var body: some View {
        LipShape()
            .fill(.black)
            .overlay(lipLeather.mask(LipShape()))
            .overlay(monogramView, alignment: .bottom)
            .shadow(color: .black.opacity(0.10), radius: 2, x: 0, y: -1)
    }

    private var monogramView: some View {
        Text("CITY WALLET")
            .font(.system(size: 13, weight: .semibold, design: .default))
            .tracking(2.5)
            .foregroundStyle(Color(red: 0.40, green: 0.36, blue: 0.28))
            .padding(.bottom, 36)
    }

    private var lipLeather: some View {
        Color(red: 0.86, green: 0.82, blue: 0.74)
    }
}

// MARK: - Shapes

/// Front pocket lip with shallow concave dip — natural card-slot opening.
struct LipShape: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        let topR: CGFloat = 22
        let dip: CGFloat = 22  // deeper, wider arc — matches Apple Wallet icon

        p.move(to: CGPoint(x: 0, y: topR))
        p.addArc(
            center: CGPoint(x: topR, y: topR),
            radius: topR,
            startAngle: .degrees(180), endAngle: .degrees(270),
            clockwise: false
        )
        // Single smooth concave arc between the two top corners
        p.addQuadCurve(
            to: CGPoint(x: r.width - topR, y: 0),
            control: CGPoint(x: r.midX, y: dip * 2)
        )
        p.addArc(
            center: CGPoint(x: r.width - topR, y: topR),
            radius: topR,
            startAngle: .degrees(270), endAngle: .degrees(0),
            clockwise: false
        )
        p.addLine(to: CGPoint(x: r.width, y: r.height))
        p.addLine(to: CGPoint(x: 0, y: r.height))
        p.closeSubpath()
        return p
    }
}

struct StitchPath: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        let topR: CGFloat = 22
        let dip: CGFloat = 22
        let inset: CGFloat = 6

        p.move(to: CGPoint(x: topR, y: inset))
        p.addQuadCurve(
            to: CGPoint(x: r.width - topR, y: inset),
            control: CGPoint(x: r.midX, y: dip * 2 + inset)
        )
        return p
    }
}
