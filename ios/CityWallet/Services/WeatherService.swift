import Foundation
import WeatherKit
import CoreLocation

// Optional — used to override stub weather server-side.
@MainActor
struct AppWeather {
    static func fetch(for coord: CLLocationCoordinate2D) async -> [String: Any]? {
        do {
            let weather = try await WeatherService.shared.weather(
                for: CLLocation(latitude: coord.latitude, longitude: coord.longitude)
            )
            let temp = weather.currentWeather.temperature.converted(to: .celsius).value
            let cond = weather.currentWeather.condition.description.lowercased()
            return [
                "temp_c": temp,
                "condition": cond,
                "rain_in_2h": cond.contains("rain") || cond.contains("shower")
            ]
        } catch {
            return nil
        }
    }
}
