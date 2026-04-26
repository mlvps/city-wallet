import Foundation
import PassKit
import UIKit
import SwiftUI

@MainActor
final class WalletService {
    static let shared = WalletService()

    enum WalletError: Error { case invalidPass, presentationFailed }

    func add(passData: Data, from controller: UIViewController) async throws {
        let pass = try PKPass(data: passData)
        guard let vc = PKAddPassesViewController(pass: pass) else {
            throw WalletError.invalidPass
        }
        await withCheckedContinuation { cont in
            controller.present(vc, animated: true) { cont.resume() }
        }
    }
}

// SwiftUI bridge: presents PKAddPassesViewController via a sheet trick.
struct AddToWalletSheet: UIViewControllerRepresentable {
    let passData: Data
    let onDone: () -> Void

    func makeUIViewController(context: Context) -> UIViewController {
        let host = UIViewController()
        DispatchQueue.main.async {
            guard let pass = try? PKPass(data: passData),
                  let vc = PKAddPassesViewController(pass: pass) else {
                onDone(); return
            }
            vc.delegate = context.coordinator
            host.present(vc, animated: true)
        }
        return host
    }

    func updateUIViewController(_ uiViewController: UIViewController, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator(onDone: onDone) }

    final class Coordinator: NSObject, PKAddPassesViewControllerDelegate {
        let onDone: () -> Void
        init(onDone: @escaping () -> Void) { self.onDone = onDone }
        func addPassesViewControllerDidFinish(_ controller: PKAddPassesViewController) {
            controller.dismiss(animated: true) { self.onDone() }
        }
    }
}
