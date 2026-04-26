import Foundation

// Mirrors web/lib/types.ts. Keep in sync.

struct Product: Codable, Hashable {
    let name: String
    let price_cents: Int
    let category: String
}

struct MerchantRules: Codable {
    let goal: String
    let max_discount_pct: Int
    let push_items: [String]
}

struct Merchant: Codable, Identifiable {
    let id: String
    let city_id: String
    let name: String
    let url: String?
    let logo_url: String?
    let brand_colors: [String]
    let tone: String
    let products: [Product]
    let lat: Double?
    let lng: Double?
    let rules: MerchantRules?
}

struct Weather: Codable {
    let temp_c: Double
    let condition: String
    let rain_in_2h: Bool
}

struct NearbyMerchant: Codable, Identifiable {
    let id: String
    let name: String
    let distance_m: Int
    let quietness_score: Double
}

struct CompositeContext: Codable {
    let city: String
    let timestamp: String
    let weather: Weather
    let user_intent_vector: [Double]
    let user_location_bucket: String
    let nearby_merchants: [NearbyMerchant]
}

struct Offer: Codable, Identifiable {
    let id: String
    let merchant_id: String
    let headline: String
    let subline: String
    let image_url: String?
    let image_prompt: String?
    let discount_pct: Int
    let expiry_minutes: Int
    let cta_text: String
    let color_accent: String
    let tone_used: String
    let expires_at: String
}

struct CityConfig: Codable {
    let id: String
    let display_name: String
    let locale: String
    let currency: String
    let weather_coords: Coords
    let default_merchant_ids: [String]
    let language_strings: [String: String]

    struct Coords: Codable {
        let lat: Double
        let lng: Double
    }
}
