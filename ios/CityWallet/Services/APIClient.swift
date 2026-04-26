import Foundation

enum APIError: Error { case bad(String) }

@MainActor
final class APIClient {
    static let shared = APIClient()

    var baseURL: URL {
        // Override via Info.plist key BACKEND_URL if set. Fallback to localhost.
        if let s = Bundle.main.object(forInfoDictionaryKey: "BACKEND_URL") as? String,
           let u = URL(string: s) { return u }
        return URL(string: "http://localhost:3000")!
    }

    func cityConfig(_ city: String) async throws -> CityConfig {
        let url = baseURL.appendingPathComponent("api/config")
            .appending(queryItems: [URLQueryItem(name: "city", value: city)])
        return try await get(url)
    }

    func sense(city: String, lat: Double, lng: Double, intent: [Double], weatherOverride: [String: Any]? = nil) async throws -> CompositeContext {
        var body: [String: Any] = [
            "city": city, "lat": lat, "lng": lng, "intent_vector": intent
        ]
        if let w = weatherOverride { body["weather_override"] = w }
        return try await post(baseURL.appendingPathComponent("api/sense"), body: body)
    }

    func offer(context: CompositeContext, merchantId: String, fast: Bool = false) async throws -> Offer {
        let ctx = try JSONEncoder().encode(context)
        let ctxObj = try JSONSerialization.jsonObject(with: ctx)
        let body: [String: Any] = ["context": ctxObj, "merchant_id": merchantId, "fast": fast]
        return try await post(baseURL.appendingPathComponent("api/offer"), body: body)
    }

    func merchantsByCity(_ city: String) async throws -> [Merchant] {
        let url = baseURL.appendingPathComponent("api/merchant")
            .appending(queryItems: [URLQueryItem(name: "city", value: city)])
        return try await get(url)
    }

    func walletPass(offerId: String) async throws -> Data {
        let url = baseURL.appendingPathComponent("api/wallet-pass")
            .appending(queryItems: [URLQueryItem(name: "offer_id", value: offerId)])
        let (data, resp) = try await URLSession.shared.data(from: url)
        guard let http = resp as? HTTPURLResponse, http.statusCode == 200 else {
            throw APIError.bad("wallet-pass \((resp as? HTTPURLResponse)?.statusCode ?? -1)")
        }
        return data
    }

    // MARK: - helpers
    private func get<T: Decodable>(_ url: URL) async throws -> T {
        let (data, resp) = try await URLSession.shared.data(from: url)
        try check(resp)
        return try JSONDecoder().decode(T.self, from: data)
    }

    private func post<T: Decodable>(_ url: URL, body: Any) async throws -> T {
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, resp) = try await URLSession.shared.data(for: req)
        try check(resp, data: data)
        return try JSONDecoder().decode(T.self, from: data)
    }

    private func check(_ resp: URLResponse, data: Data = .init()) throws {
        guard let http = resp as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            let body = String(data: data, encoding: .utf8) ?? ""
            throw APIError.bad("HTTP \((resp as? HTTPURLResponse)?.statusCode ?? -1): \(body)")
        }
    }
}
