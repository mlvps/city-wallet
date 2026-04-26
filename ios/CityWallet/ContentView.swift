import SwiftUI
import CoreLocation
import MapKit
import UIKit

struct ContentView: View {
    @StateObject private var loc = LocationService.shared
    @State private var city = "stuttgart"
    @State private var cityAutoPicked = false
    @State private var initialLoadDone = false
    @State private var rainOverride = false
    @State private var loading = true
    @State private var error: String?

    @State private var categoryFilter: CategoryFilter = .all
    @State private var merchantCategoryById: [String: CategoryFilter] = [:]
    @State private var weatherSummary: String = ""
    @State private var quietCount: Int = 0

    @State private var offers: [Offer] = []         // active deck
    @State private var saved: [Offer] = []          // collected → in wallet
    @State private var pins: [MerchantPin] = []
    @State private var merchantInfo: [String: (name: String, distance: Int)] = [:]
    @State private var region = MKCoordinateRegion(
        center: .init(latitude: 48.7775, longitude: 9.1809),
        span: .init(latitudeDelta: 0.006, longitudeDelta: 0.006)
    )

    @State private var passData: Data?
    @State private var showAddSheet = false
    @State private var savingOfferId: String?       // hides from active deck while transiting

    @State private var walletExpanded = false
    @State private var qrOffer: Offer?

    @Namespace private var cardNS

    var body: some View {
        NavigationStack {
            GeometryReader { geo in
                let pocketHeight = geo.size.height * 0.42
                let deckHeight: CGFloat = 180

                let lipHeight = pocketHeight * 0.62

                ZStack(alignment: .top) {
                    // 1. MAP — full background, blurs when wallet expanded
                    MerchantMapView(
                        userCoord: loc.current ?? defaultCoord(for: city),
                        pins: filteredPins,
                        region: $region,
                        focusedMerchantId: frontMerchantId
                    )
                    .blur(radius: walletExpanded ? 2.5 : 0)
                    .ignoresSafeArea()

                    // 3. DIM — full screen, captures background tap to collapse
                    if walletExpanded {
                        Color.black.opacity(0.30)
                            .ignoresSafeArea()
                            .contentShape(Rectangle())
                            .onTapGesture { collapseWallet() }
                            .transition(.opacity)
                    }

                    // 4. WALLET BACK PANEL — bottom-aligned
                    VStack {
                        Spacer()
                        WalletBackPanelView()
                            .frame(height: pocketHeight)
                    }
                    .ignoresSafeArea(edges: .bottom)

                    // 5. CARDS layer — collapsed stack OR expanded scroll
                    if walletExpanded {
                        ExpandedSavedListView(
                            saved: saved,
                            merchants: merchantInfo,
                            namespace: cardNS,
                            onTap: { offer in qrOffer = offer }
                        )
                        .padding(.horizontal, 14)
                        .padding(.top, 80)
                        .padding(.bottom, lipHeight - 30)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                        .ignoresSafeArea(edges: .bottom)
                        // Fade the whole expanded view over the spring window.
                        // The fade keeps the subtree alive long enough for each
                        // card's matchedGeometryEffect to morph its frame from
                        // its scroll position back into the pocket on close.
                        .transition(.opacity)
                    } else {
                        VStack {
                            Spacer()
                            SavedStackView(
                                saved: saved,
                                merchants: merchantInfo,
                                namespace: cardNS,
                                onTap: { _ in expandWallet() }
                            )
                            .padding(.horizontal, 14)
                            .frame(height: pocketHeight - lipHeight + 30, alignment: .bottom)
                            .padding(.bottom, lipHeight - 30)
                        }
                        .ignoresSafeArea(edges: .bottom)
                    }

                    // 5b. ACTIVE DECK — above saved cards, below lip
                    Group {
                        if loading {
                            ProgressView().controlSize(.large)
                        } else if let error {
                            Text(error)
                                .font(.callout).foregroundStyle(.red)
                                .padding()
                                .background(.thinMaterial, in: RoundedRectangle(cornerRadius: 12))
                        } else {
                            CardDeckView(
                                offers: filteredOffers,
                                merchants: merchantInfo,
                                namespace: cardNS,
                                savingId: savingOfferId,
                                onSave: handleSave,
                                onSkip: handleSkip
                            )
                            .padding(.horizontal, 14)
                        }
                    }
                    .frame(height: deckHeight)
                    .frame(maxWidth: .infinity)
                    .padding(.top, geo.size.height - pocketHeight - deckHeight + 30)
                    .opacity(walletExpanded ? 0 : 1)
                    .allowsHitTesting(!walletExpanded)

                    // 6. WALLET LIP — top of pocket, masks anything behind it
                    VStack {
                        Spacer()
                        WalletLipView(cityLabel: city)
                            .frame(height: lipHeight)
                    }
                    .ignoresSafeArea(edges: .bottom)
                    .allowsHitTesting(false)
                }
            }
            .toolbarBackground(.hidden, for: .navigationBar)
            .toolbar {
                ToolbarItem(placement: .principal) {
                    Text(city.capitalized)
                        .font(.system(.headline, design: .serif).bold())
                }
                ToolbarItem(placement: .topBarLeading) {
                    Menu {
                        Picker("City", selection: $city) {
                            Text("Stuttgart").tag("stuttgart")
                            Text("Linz").tag("linz")
                        }
                    } label: {
                        Label(city.capitalized, systemImage: "mappin.and.ellipse")
                            .labelStyle(.titleAndIcon)
                            .padding(.horizontal, 10).padding(.vertical, 6)
                            .background(.ultraThinMaterial, in: Capsule())
                    }
                    .onChange(of: city) { _, _ in
                        cityAutoPicked = true
                        guard initialLoadDone else { return }
                        Task { await refresh() }
                    }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Picker("Category", selection: $categoryFilter) {
                            ForEach(CategoryFilter.allCases) { c in
                                Label(c.rawValue, systemImage: c.icon).tag(c)
                            }
                        }
                    } label: {
                        Image(systemName: categoryFilter == .all
                              ? "line.3.horizontal.decrease.circle"
                              : categoryFilter.icon)
                            .foregroundStyle(.primary)
                            .padding(8)
                            .background(.ultraThinMaterial, in: Circle())
                    }
                }
            }
            .sheet(isPresented: $showAddSheet) {
                if let data = passData {
                    AddToWalletSheet(passData: data) {
                        showAddSheet = false
                        savingOfferId = nil
                    }
                    .ignoresSafeArea()
                }
            }
            .sheet(item: $qrOffer) { offer in
                QRCodeSheet(
                    offer: offer,
                    merchantName: merchantInfo[offer.merchant_id]?.name ?? "Merchant",
                    onDismiss: { qrOffer = nil }
                )
                .presentationDetents([.large])
            }
        }
        .task { await firstLoad() }
        .onChange(of: frontMerchantId) { _, newId in
            guard let id = newId,
                  let pin = pins.first(where: { $0.id == id }) else { return }
            // Shift camera center SOUTH so the pin renders in the upper third
            // of the screen, above the wallet pocket + active deck.
            let span: CLLocationDegrees = 0.004
            let shifted = CLLocationCoordinate2D(
                latitude: pin.coord.latitude - span * 0.45,
                longitude: pin.coord.longitude
            )
            withAnimation(.easeInOut(duration: 0.55)) {
                region = MKCoordinateRegion(
                    center: shifted,
                    span: MKCoordinateSpan(latitudeDelta: span, longitudeDelta: span)
                )
            }
        }
    }

    func expandWallet() {
        guard !saved.isEmpty else { return }
        withAnimation(.spring(response: 0.45, dampingFraction: 0.85)) {
            walletExpanded = true
        }
    }

    func collapseWallet() {
        // Slow enough that mGeo's position morph is perceptible, damped enough
        // that there's no overshoot. Mirrors expandWallet's response.
        withAnimation(.spring(response: 0.55, dampingFraction: 0.85)) {
            walletExpanded = false
        }
    }

    func firstLoad() async {
        loc.requestAuth()
        for _ in 0..<10 {
            if loc.current != nil { break }
            try? await Task.sleep(nanoseconds: 300_000_000)
        }
        if !cityAutoPicked, let user = loc.current {
            city = nearestCity(to: user)
        }
        await refresh()
        initialLoadDone = true
    }

    func refresh() async {
        loading = true; error = nil
        defer { loading = false }
        do {
            let coord = loc.current ?? defaultCoord(for: city)
            let intent = IntentService.compute(buffer: loc.sampleBuffer)
            let override: [String: Any]? = rainOverride
                ? ["condition": "rain", "rain_in_2h": true, "temp_c": 9]
                : nil

            let cityCenter = defaultCoord(for: city)
            let userInCity = distance(coord, cityCenter) < 5_000
            let senseLat = userInCity ? coord.latitude : cityCenter.latitude
            let senseLng = userInCity ? coord.longitude : cityCenter.longitude

            let ctx = try await APIClient.shared.sense(
                city: city, lat: senseLat, lng: senseLng,
                intent: intent, weatherOverride: override
            )

            // Cache sense summary for top context strip
            self.weatherSummary = "\(Int(ctx.weather.temp_c.rounded()))°C \(ctx.weather.condition)"
            self.quietCount = ctx.nearby_merchants.filter { $0.quietness_score < 0.4 }.count

            let merchants = try await APIClient.shared.merchantsByCity(city)
            let nearby = ctx.nearby_merchants
            let nearbyIds = nearby.map(\.id)
            let nearbyIdSet = Set(nearbyIds)

            // merchantInfo covers ALL merchants — nearby get real distance,
            // others fall back to 0 (only used by saved/active cards anyway).
            var dist: [String: (String, Int)] = [:]
            for m in merchants {
                if let nm = nearby.first(where: { $0.id == m.id }) {
                    dist[m.id] = (m.name, nm.distance_m)
                } else {
                    dist[m.id] = (m.name, 0)
                }
            }
            self.merchantInfo = dist

            // Cache category per merchant for filtering
            var catMap: [String: CategoryFilter] = [:]
            for m in merchants { catMap[m.id] = categoryFor(m) }
            self.merchantCategoryById = catMap

            // Pin every merchant with valid coords. Nearby ones marked focused.
            self.pins = merchants.compactMap { m in
                guard let lat = m.lat, let lng = m.lng else { return nil }
                return MerchantPin(
                    id: m.id, name: m.name,
                    coord: .init(latitude: lat, longitude: lng),
                    isFocused: nearbyIdSet.contains(m.id),
                    iconName: iconForMerchant(m)
                )
            }

            // Frame camera around user + nearby merchants only (don't zoom out
            // to fit every pin in the city).
            let nearbyCoords = merchants
                .filter { nearbyIdSet.contains($0.id) }
                .compactMap { m -> CLLocationCoordinate2D? in
                    guard let lat = m.lat, let lng = m.lng else { return nil }
                    return .init(latitude: lat, longitude: lng)
                }
            recenterCamera(
                user: userInCity ? coord : cityCenter,
                merchants: nearbyCoords
            )

            // Stream: append each offer to active deck as it arrives so UI
            // fills progressively instead of waiting for all merchants.
            self.offers = []
            let seedSaved = saved.isEmpty
            var savedIdsLocal = Set(saved.map(\.id))
            var seedBuffer: [Offer] = []

            for (idx, id) in nearbyIds.enumerated() {
                let o = try await APIClient.shared.offer(context: ctx, merchantId: id, fast: true)

                if seedSaved && seedBuffer.count < 2 {
                    seedBuffer.append(o)
                    if seedBuffer.count == 2 {
                        saved = seedBuffer
                        savedIdsLocal = Set(saved.map(\.id))
                    }
                } else if !savedIdsLocal.contains(o.id) {
                    self.offers.append(o)
                }

                // Drop loading spinner after first offer is on screen
                if idx == 0 { loading = false }
                try? await Task.sleep(nanoseconds: 250_000_000)
            }
        } catch {
            self.error = "\(error)"
        }
    }

    func recenterCamera(user: CLLocationCoordinate2D, merchants: [CLLocationCoordinate2D]) {
        let coords = [user] + merchants
        let lats = coords.map(\.latitude)
        let lngs = coords.map(\.longitude)
        guard let minLat = lats.min(), let maxLat = lats.max(),
              let minLng = lngs.min(), let maxLng = lngs.max() else { return }
        let center = CLLocationCoordinate2D(
            latitude: (minLat + maxLat) / 2,
            longitude: (minLng + maxLng) / 2
        )
        let span = MKCoordinateSpan(
            latitudeDelta: max(0.005, (maxLat - minLat) * 1.6),
            longitudeDelta: max(0.005, (maxLng - minLng) * 1.6)
        )
        withAnimation(.easeInOut(duration: 0.6)) {
            region = MKCoordinateRegion(center: center, span: span)
        }
    }

    func handleSave(_ offer: Offer) {
        // Move card from active deck → saved stack with a single shared-namespace transition.
        savingOfferId = offer.id
        withAnimation(.spring(response: 0.55, dampingFraction: 0.78)) {
            offers.removeAll { $0.id == offer.id }
            saved.append(offer)
        }

        // Then trigger the real Apple Wallet add sheet.
        Task {
            do {
                let data = try await APIClient.shared.walletPass(offerId: offer.id)
                try? await Task.sleep(nanoseconds: 400_000_000) // let geometry finish
                self.passData = data
                self.showAddSheet = true
                if let nm = pins.first(where: { $0.id == offer.merchant_id }) {
                    loc.registerGeofence(merchantId: offer.merchant_id,
                                         lat: nm.coord.latitude, lng: nm.coord.longitude)
                }
            } catch {
                self.error = "\(error)"
                self.savingOfferId = nil
            }
        }
    }

    func handleSkip(_ offer: Offer) {
        withAnimation(.spring) {
            offers.removeAll { $0.id == offer.id }
        }
    }

    func openWallet() {
        if let url = URL(string: "shoebox://"), UIApplication.shared.canOpenURL(url) {
            UIApplication.shared.open(url)
        }
    }

    /// Merchant id of the front-most active offer card. Drives map focus.
    var frontMerchantId: String? {
        filteredOffers.first?.merchant_id
    }

    /// Top-of-screen sensing summary: city · weather · weekday/time · quiet count
    private var contextStrip: some View {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "EEEE HH:mm"
        let dt = f.string(from: Date())

        var parts: [String] = [city.capitalized]
        if !weatherSummary.isEmpty { parts.append(weatherSummary) }
        parts.append(dt)
        if quietCount > 0 { parts.append("\(quietCount) quiet merchants nearby") }

        return Text(parts.joined(separator: " · "))
            .font(.system(size: 12, weight: .medium))
            .foregroundStyle(.secondary)
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
            .background(.ultraThinMaterial, in: Capsule())
    }

    var filteredPins: [MerchantPin] {
        guard categoryFilter != .all else { return pins }
        return pins.filter { merchantCategoryById[$0.id] == categoryFilter }
    }

    var filteredOffers: [Offer] {
        guard categoryFilter != .all else { return offers }
        return offers.filter { merchantCategoryById[$0.merchant_id] == categoryFilter }
    }

    /// Map merchant → SF Symbol based on name + product categories.
    /// Falls back to a generic pin icon if no match.
    func iconForMerchant(_ m: Merchant) -> String {
        let n = m.name.lowercased()
        let cats = m.products.map { $0.category.lowercased() }
        let prods = m.products.map { $0.name.lowercased() }
        let hay = ([n] + cats + prods).joined(separator: " ")

        // Order matters — most specific first
        let rules: [(String, [String])] = [
            ("wineglass.fill",      ["wine", "brewery", "brauerei", "bier", "beer", "cellar", "bar"]),
            ("mug.fill",            ["tea", "matcha", "earl grey", "kombucha", "bubble"]),
            ("cup.and.saucer.fill", ["café", "cafe", "espresso", "kaffee", "coffee", "cappuccino", "melange", "rösterei"]),
            ("birthday.cake.fill",  ["torte", "konditorei", "pasticceria", "donut", "bagel", "sacher", "cannoli"]),
            ("croissant.fill",      ["bäckerei", "bakery", "brot", "semmel", "brezel"]),
            ("snowflake",           ["eis", "gelato", "polare"]),
            ("wineglass",           ["chocolat", "kakao", "praline"]),
            ("fish.fill",           ["sushi", "fisch", "fish", "pho"]),
            ("flame.fill",          ["burger", "kebab", "pizza", "steak"]),
            ("leaf.fill",           ["vegan", "salat", "salad", "bio", "reformhaus", "plant", "botanika", "greengrocer"]),
            ("fork.knife",          ["trattoria", "restaurant", "brunch", "deli", "käseladen", "metzgerei", "wurst"]),
            ("juice",               ["juice", "smoothie"]),
            ("book.fill",           ["buch", "book", "buchladen", "bookshop", "comic", "manga"]),
            ("music.note",          ["vinyl", "record", "music"]),
            ("bag.fill",            ["boutique", "mode", "sneaker", "schuh", "tailor", "vintage", "fashion"]),
            ("scissors",            ["friseur", "nail", "salon", "spa", "parfüm"]),
            ("cross.case.fill",     ["apotheke", "drogerie", "pharma"]),
            ("figure.run",          ["yoga", "fitness", "boulder", "klettern", "gym"]),
            ("bolt.fill",           ["elektronik", "volt", "electronics"])
        ]

        for (icon, keys) in rules {
            if keys.contains(where: { hay.contains($0) }) {
                if icon == "juice" { return "drop.fill" }
                return icon
            }
        }
        return "mappin.circle.fill"
    }

    func defaultCoord(for city: String) -> CLLocationCoordinate2D {
        switch city {
        case "linz": return .init(latitude: 48.3064, longitude: 14.2858)
        default:     return .init(latitude: 48.7758, longitude: 9.1829)
        }
    }

    func nearestCity(to coord: CLLocationCoordinate2D) -> String {
        let dStuttgart = distance(coord, defaultCoord(for: "stuttgart"))
        let dLinz      = distance(coord, defaultCoord(for: "linz"))
        return dLinz < dStuttgart ? "linz" : "stuttgart"
    }

    func distance(_ a: CLLocationCoordinate2D, _ b: CLLocationCoordinate2D) -> Double {
        let la = CLLocation(latitude: a.latitude, longitude: a.longitude)
        let lb = CLLocation(latitude: b.latitude, longitude: b.longitude)
        return la.distance(from: lb)
    }
}

// MARK: - Category filter

enum CategoryFilter: String, CaseIterable, Identifiable {
    case all         = "All"
    case cafes       = "Cafés"
    case sweets      = "Sweets"
    case food        = "Food"
    case drinks      = "Drinks"
    case fashion     = "Fashion"
    case beauty      = "Beauty"
    case health      = "Health"
    case fitness     = "Fitness"
    case books       = "Books"
    case other       = "Other"

    var id: String { rawValue }

    var icon: String {
        switch self {
        case .all:         return "line.3.horizontal.decrease.circle"
        case .cafes:       return "cup.and.saucer.fill"
        case .sweets:      return "birthday.cake.fill"
        case .food:        return "fork.knife"
        case .drinks:      return "wineglass.fill"
        case .fashion:     return "bag.fill"
        case .beauty:      return "scissors"
        case .health:      return "cross.case.fill"
        case .fitness:     return "figure.run"
        case .books:       return "book.fill"
        case .other:       return "ellipsis"
        }
    }
}

/// Category mapping by merchant name + product categories. Mirrors the icon
/// rules but groups them into broader filterable buckets.
func categoryFor(_ m: Merchant) -> CategoryFilter {
    let n = m.name.lowercased()
    let cats = m.products.map { $0.category.lowercased() }
    let prods = m.products.map { $0.name.lowercased() }
    let hay = ([n] + cats + prods).joined(separator: " ")

    let rules: [(CategoryFilter, [String])] = [
        (.cafes,   ["café", "cafe", "espresso", "kaffee", "coffee", "cappuccino", "melange", "rösterei", "tea", "matcha", "bubble"]),
        (.sweets,  ["torte", "konditorei", "pasticceria", "donut", "bagel", "sacher", "cannoli", "bäckerei", "bakery", "brot", "semmel", "brezel", "eis", "gelato", "polare", "chocolat", "kakao", "praline"]),
        (.food,    ["sushi", "fisch", "fish", "pho", "burger", "kebab", "pizza", "steak", "vegan", "salat", "salad", "trattoria", "restaurant", "brunch", "deli", "käseladen", "metzgerei", "wurst"]),
        (.drinks,  ["wine", "brewery", "brauerei", "bier", "beer", "cellar", "bar", "juice", "smoothie"]),
        (.books,   ["buch", "book", "buchladen", "bookshop", "comic", "manga", "vinyl", "record", "music"]),
        (.fashion, ["boutique", "mode", "sneaker", "schuh", "tailor", "vintage", "fashion"]),
        (.beauty,  ["friseur", "nail", "salon", "spa", "parfüm"]),
        (.health,  ["apotheke", "drogerie", "pharma", "bio", "reformhaus"]),
        (.fitness, ["yoga", "fitness", "boulder", "klettern", "gym"])
    ]

    for (cat, keys) in rules {
        if keys.contains(where: { hay.contains($0) }) { return cat }
    }
    return .other
}
