import UIKit
import Capacitor
import WebKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = ClubViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// An app built for one club (OPENVEREIN_URL) opens that club's server. Without it, the app asks for the club
/// (mobile/index.html), remembers the address and from then on treats that server as its own.
class ClubViewController: CAPBridgeViewController {
    private var asksForClub = false

    override func instanceDescriptor() -> InstanceDescriptor {
        let descriptor = super.instanceDescriptor()
        asksForClub = descriptor.serverURL == nil
        if asksForClub, let url = UserDefaults.standard.string(forKey: "club.url") {
            descriptor.serverURL = url
            descriptor.appStartPath = UserDefaults.standard.string(forKey: "club.start")
        }
        return descriptor
    }

    override func capacitorDidLoad() {
        if asksForClub { bridge?.registerPluginInstance(ClubPlugin()) }
    }
}

/// Follows the openverein:// links of the app's own pages and of the sign-in pages (AuthLayout.tsx).
@objc(ClubPlugin)
class ClubPlugin: CAPInstancePlugin, CAPBridgedPlugin {
    let identifier = "ClubPlugin"
    let jsName = "Club"
    let pluginMethods: [CAPPluginMethod] = []

    override func shouldOverrideLoad(_ navigationAction: WKNavigationAction) -> NSNumber? {
        guard let link = navigationAction.request.url, link.scheme == "openverein" else { return nil }
        let query = URLComponents(url: link, resolvingAgainstBaseURL: false)?.queryItems
        let saved = UserDefaults.standard
        switch link.host {
        case "wechseln":
            saved.removeObject(forKey: "club.url")
            saved.removeObject(forKey: "club.start")
        case "verein":
            // Only the app's own page names a server: a page on the web must not move the app to another one.
            // Relies on the app's own scheme (capacitor://): with `iosScheme: 'https'` this check would let every server through.
            guard webView?.url?.scheme == bridge?.config.localURL.scheme,
                  let url = query?.first(where: { $0.name == "url" })?.value, url.hasPrefix("https://") else { return true }
            saved.set(url, forKey: "club.url")
            saved.set(query?.first(where: { $0.name == "start" })?.value, forKey: "club.start")
        case "neu-laden": break
        default: return true
        }
        let window = bridge?.viewController?.view.window
        DispatchQueue.main.async { window?.rootViewController = ClubViewController() }
        return true
    }
}
