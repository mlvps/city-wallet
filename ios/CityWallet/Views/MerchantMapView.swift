import SwiftUI
import MapKit
import CoreImage
import CoreImage.CIFilterBuiltins
import UIKit

struct MerchantPin: Identifiable {
    let id: String
    let name: String
    let coord: CLLocationCoordinate2D
    let isFocused: Bool
    let iconName: String
}

/// Custom-styled map: CARTO Voyager raster tiles, warmed via CIFilter sepia
/// to read like the cream / paper aesthetic of the wallet UI.
/// CARTO basemaps require attribution: "© OpenStreetMap contributors © CARTO".
struct MerchantMapView: UIViewRepresentable {
    let userCoord: CLLocationCoordinate2D
    let pins: [MerchantPin]
    @Binding var region: MKCoordinateRegion
    /// When non-nil, that pin pulses + scales 1.5×; others dim to 40%.
    var focusedMerchantId: String? = nil

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> MKMapView {
        let map = MKMapView()
        map.delegate = context.coordinator
        map.showsCompass = false
        map.showsScale = false
        map.showsTraffic = false
        map.pointOfInterestFilter = .excludingAll
        map.showsBuildings = false
        map.isRotateEnabled = false
        map.isPitchEnabled = false
        map.overrideUserInterfaceStyle = .light

        map.register(
            MerchantAnnotationView.self,
            forAnnotationViewWithReuseIdentifier: MerchantAnnotationView.reuseID
        )
        map.register(
            UserAnnotationView.self,
            forAnnotationViewWithReuseIdentifier: UserAnnotationView.reuseID
        )

        map.setRegion(region, animated: false)
        return map
    }

    func updateUIView(_ map: MKMapView, context: Context) {
        if !regionsEqual(map.region, region) {
            map.setRegion(region, animated: true)
        }

        // Diff merchant annotations by id
        let merchant = map.annotations.compactMap { $0 as? MerchantAnnotation }
        let newIDs = Set(pins.map(\.id))
        for ann in merchant where !newIDs.contains(ann.pin.id) {
            map.removeAnnotation(ann)
        }
        let existingIDs = Set(merchant.map(\.pin.id))
        for pin in pins where !existingIDs.contains(pin.id) {
            map.addAnnotation(MerchantAnnotation(pin: pin))
        }
        // Re-apply focus/dim on every annotation each update (cheap, ~50 pins)
        let dimming = focusedMerchantId != nil
        for ann in map.annotations.compactMap({ $0 as? MerchantAnnotation }) {
            if let updated = pins.first(where: { $0.id == ann.pin.id }) {
                ann.pin = updated
            }
            let isFocus = ann.pin.id == focusedMerchantId
            if let view = map.view(for: ann) as? MerchantAnnotationView {
                view.configure(focused: isFocus, dimmed: dimming, iconName: ann.pin.iconName)
            }
        }

        // User annotation
        let userAnns = map.annotations.compactMap { $0 as? UserAnnotation }
        if let u = userAnns.first {
            if u.coordinate.latitude != userCoord.latitude ||
               u.coordinate.longitude != userCoord.longitude {
                u.coordinate = userCoord
            }
        } else {
            map.addAnnotation(UserAnnotation(coordinate: userCoord))
        }
    }

    final class Coordinator: NSObject, MKMapViewDelegate {
        let parent: MerchantMapView
        init(_ p: MerchantMapView) { parent = p }

        func mapView(_ mapView: MKMapView, rendererFor overlay: MKOverlay) -> MKOverlayRenderer {
            if let tile = overlay as? MKTileOverlay {
                let r = MKTileOverlayRenderer(tileOverlay: tile)
                return r
            }
            return MKOverlayRenderer(overlay: overlay)
        }

        func mapView(_ mapView: MKMapView, viewFor annotation: MKAnnotation) -> MKAnnotationView? {
            if let m = annotation as? MerchantAnnotation {
                let v = mapView.dequeueReusableAnnotationView(
                    withIdentifier: MerchantAnnotationView.reuseID,
                    for: m
                ) as! MerchantAnnotationView
                let isFocus = m.pin.id == parent.focusedMerchantId
                let dimming = parent.focusedMerchantId != nil
                v.configure(focused: isFocus, dimmed: dimming, iconName: m.pin.iconName)
                return v
            }
            if annotation is UserAnnotation {
                return mapView.dequeueReusableAnnotationView(
                    withIdentifier: UserAnnotationView.reuseID,
                    for: annotation
                )
            }
            return nil
        }

        func mapView(_ mapView: MKMapView, regionDidChangeAnimated animated: Bool) {
            DispatchQueue.main.async {
                self.parent.region = mapView.region
            }
        }
    }
}

private func regionsEqual(_ a: MKCoordinateRegion, _ b: MKCoordinateRegion) -> Bool {
    abs(a.center.latitude - b.center.latitude) < 1e-5 &&
    abs(a.center.longitude - b.center.longitude) < 1e-5 &&
    abs(a.span.latitudeDelta - b.span.latitudeDelta) < 1e-5 &&
    abs(a.span.longitudeDelta - b.span.longitudeDelta) < 1e-5
}

// MARK: - Tile overlay

/// CARTO Voyager (no labels) raster tiles, warmed in-flight via CISepiaTone
/// before MapKit caches them. No API key required for low-volume use, but
/// CARTO + OSM attribution must remain visible somewhere in the app UI.
final class SepiaTileOverlay: MKTileOverlay {
    private static let ciContext = CIContext(options: [.useSoftwareRenderer: false])

    init() {
        super.init(urlTemplate: "https://a.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}@2x.png")
        self.tileSize = CGSize(width: 512, height: 512)
        self.maximumZ = 19
        self.minimumZ = 1
    }

    override func loadTile(at path: MKTileOverlayPath,
                           result: @escaping (Data?, Error?) -> Void) {
        super.loadTile(at: path) { data, error in
            guard let data,
                  let img = UIImage(data: data),
                  let cg = img.cgImage else {
                result(data, error); return
            }
            let ci = CIImage(cgImage: cg)

            let sepia = CIFilter.sepiaTone()
            sepia.inputImage = ci
            sepia.intensity = 0.30

            let color = CIFilter.colorControls()
            color.inputImage = sepia.outputImage
            color.brightness = 0.03
            color.contrast = 1.02
            color.saturation = 1.0

            guard let output = color.outputImage,
                  let outCG = Self.ciContext.createCGImage(output, from: output.extent) else {
                result(data, error); return
            }
            let processed = UIImage(cgImage: outCG).pngData()
            result(processed, nil)
        }
    }
}

// MARK: - Annotations

final class MerchantAnnotation: NSObject, MKAnnotation {
    var pin: MerchantPin
    init(pin: MerchantPin) { self.pin = pin }
    var coordinate: CLLocationCoordinate2D { pin.coord }
    var title: String? { pin.name }
}

final class UserAnnotation: NSObject, MKAnnotation {
    @objc dynamic var coordinate: CLLocationCoordinate2D
    init(coordinate: CLLocationCoordinate2D) { self.coordinate = coordinate }
}

final class MerchantAnnotationView: MKAnnotationView {
    static let reuseID = "merchant"

    private let halo = UIView()
    private let bubble = UIView()
    private let icon = UIImageView()
    private let tip = CAShapeLayer()

    override init(annotation: MKAnnotation?, reuseIdentifier: String?) {
        super.init(annotation: annotation, reuseIdentifier: reuseIdentifier)
        setup()
    }
    required init?(coder: NSCoder) { fatalError() }

    private func setup() {
        frame = CGRect(x: 0, y: 0, width: 56, height: 60)
        centerOffset = CGPoint(x: 0, y: -22)
        backgroundColor = .clear
        isOpaque = false

        halo.frame = CGRect(x: 0, y: 4, width: 56, height: 56)
        halo.backgroundColor = UIColor.systemOrange.withAlphaComponent(0.28)
        halo.layer.cornerRadius = 28
        halo.layer.shadowColor = UIColor.systemOrange.cgColor
        halo.layer.shadowOpacity = 0.55
        halo.layer.shadowRadius = 10
        halo.layer.shadowOffset = .zero
        addSubview(halo)

        bubble.frame = CGRect(x: 12, y: 16, width: 32, height: 32)
        bubble.layer.cornerRadius = 16
        bubble.backgroundColor = UIColor.systemOrange
        bubble.layer.shadowColor = UIColor.black.cgColor
        bubble.layer.shadowOpacity = 0.25
        bubble.layer.shadowRadius = 4
        bubble.layer.shadowOffset = CGSize(width: 0, height: 2)
        addSubview(bubble)

        icon.frame = bubble.bounds
        icon.contentMode = .center
        icon.tintColor = .white
        bubble.addSubview(icon)

        // Tip triangle below bubble
        let path = UIBezierPath()
        path.move(to: CGPoint(x: 28, y: 56))
        path.addLine(to: CGPoint(x: 22, y: 48))
        path.addLine(to: CGPoint(x: 34, y: 48))
        path.close()
        tip.path = path.cgPath
        tip.fillColor = UIColor.systemOrange.cgColor
        layer.addSublayer(tip)
    }

    func configure(focused: Bool, dimmed: Bool, iconName: String) {
        // Color: focused = orange, dimmed = greyscale taupe, normal = orange
        let baseColor: UIColor = focused
            ? .systemOrange
            : (dimmed ? UIColor(white: 0.55, alpha: 1.0) : .systemOrange)
        bubble.backgroundColor = baseColor
        tip.fillColor = baseColor.cgColor

        // Alpha: dimmed (and not focused) → 40%
        self.alpha = (dimmed && !focused) ? 0.4 : 1.0

        // Scale: focused 1.5×
        transform = focused
            ? CGAffineTransform(scaleX: 1.5, y: 1.5)
            : .identity

        // Halo + pulse
        halo.isHidden = !focused
        if focused {
            startPulsing()
        } else {
            stopPulsing()
        }

        icon.image = UIImage(
            systemName: iconName,
            withConfiguration: UIImage.SymbolConfiguration(pointSize: 14, weight: .bold)
        ) ?? UIImage(systemName: "mappin.circle.fill")
    }

    private func startPulsing() {
        halo.layer.removeAnimation(forKey: "pulse")
        let scale = CABasicAnimation(keyPath: "transform.scale")
        scale.fromValue = 1.0
        scale.toValue = 1.35
        scale.duration = 1.0
        scale.autoreverses = true
        scale.repeatCount = .infinity
        scale.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
        halo.layer.add(scale, forKey: "pulse")

        let alpha = CABasicAnimation(keyPath: "opacity")
        alpha.fromValue = 0.6
        alpha.toValue = 0.15
        alpha.duration = 1.0
        alpha.autoreverses = true
        alpha.repeatCount = .infinity
        alpha.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
        halo.layer.add(alpha, forKey: "pulseAlpha")
    }

    private func stopPulsing() {
        halo.layer.removeAnimation(forKey: "pulse")
        halo.layer.removeAnimation(forKey: "pulseAlpha")
    }
}

final class UserAnnotationView: MKAnnotationView {
    static let reuseID = "user"

    override init(annotation: MKAnnotation?, reuseIdentifier: String?) {
        super.init(annotation: annotation, reuseIdentifier: reuseIdentifier)
        setup()
    }
    required init?(coder: NSCoder) { fatalError() }

    private func setup() {
        frame = CGRect(x: 0, y: 0, width: 26, height: 26)
        centerOffset = .zero
        backgroundColor = .clear
        isOpaque = false

        let dot = UIView(frame: CGRect(x: 4, y: 4, width: 18, height: 18))
        dot.backgroundColor = .systemTeal
        dot.layer.cornerRadius = 9
        dot.layer.borderColor = UIColor.white.cgColor
        dot.layer.borderWidth = 3
        dot.layer.shadowColor = UIColor.systemTeal.cgColor
        dot.layer.shadowOpacity = 0.6
        dot.layer.shadowRadius = 12
        dot.layer.shadowOffset = .zero
        addSubview(dot)
    }
}
