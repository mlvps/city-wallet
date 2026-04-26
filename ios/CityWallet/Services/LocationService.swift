import Foundation
import CoreLocation
import Combine

final class LocationService: NSObject, ObservableObject, CLLocationManagerDelegate {
    @MainActor static let shared = LocationService()

    @MainActor @Published var current: CLLocationCoordinate2D?
    @MainActor @Published var authorized: Bool = false
    @MainActor private var buffer: [CLLocationCoordinate2D] = []

    private let manager = CLLocationManager()

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
    }

    @MainActor
    func requestAuth() {
        manager.requestWhenInUseAuthorization()
        manager.startUpdatingLocation()
    }

    @MainActor
    var sampleBuffer: [CLLocationCoordinate2D] { buffer }

    @MainActor
    func registerGeofence(merchantId: String, lat: Double, lng: Double, radius: CLLocationDistance = 100) {
        let region = CLCircularRegion(
            center: CLLocationCoordinate2D(latitude: lat, longitude: lng),
            radius: radius,
            identifier: "merchant:\(merchantId)"
        )
        region.notifyOnEntry = true
        region.notifyOnExit = false
        manager.startMonitoring(for: region)
    }

    // MARK: - CLLocationManagerDelegate (nonisolated for Swift 6)

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let last = locations.last else { return }
        let coord = last.coordinate
        Task { @MainActor in
            self.current = coord
            self.buffer.append(coord)
            if self.buffer.count > 5 { self.buffer.removeFirst(self.buffer.count - 5) }
        }
    }

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        let status = manager.authorizationStatus
        Task { @MainActor in
            switch status {
            case .authorizedWhenInUse, .authorizedAlways:
                self.authorized = true
                self.manager.startUpdatingLocation()
            default:
                self.authorized = false
            }
        }
    }
}
