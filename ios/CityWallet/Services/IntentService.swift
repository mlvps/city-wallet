import Foundation
import CoreLocation

// On-device intent vector. Real GDPR claim: raw history never leaves device,
// only this 16-dim vector goes to backend.
//
// On iOS 18.4+ this would call Apple Foundation Models for embeddings.
// Hackathon-grade fallback: deterministic feature hash from time + coarse coords.
struct IntentService {
    static func compute(buffer: [CLLocationCoordinate2D]) -> [Double] {
        let now = Date()
        let cal = Calendar(identifier: .gregorian)
        let hour = Double(cal.component(.hour, from: now))
        let weekday = Double(cal.component(.weekday, from: now))
        let last = buffer.last
        let lat = last?.latitude ?? 0
        let lng = last?.longitude ?? 0

        var v = [Double](repeating: 0, count: 16)
        v[0] = sin(hour / 24 * 2 * .pi)
        v[1] = cos(hour / 24 * 2 * .pi)
        v[2] = sin(weekday / 7 * 2 * .pi)
        v[3] = cos(weekday / 7 * 2 * .pi)
        v[4] = (lat - floor(lat))                  // sub-degree lat
        v[5] = (lng - floor(lng))                  // sub-degree lng
        v[6] = Double(buffer.count) / 5.0          // movement signal
        // 7..15 padded zeros — fine, only shape matters for backend ranker
        return v
    }
}
