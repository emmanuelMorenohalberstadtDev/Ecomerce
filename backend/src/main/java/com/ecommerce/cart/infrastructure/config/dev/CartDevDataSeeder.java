package com.ecommerce.cart.infrastructure.config.dev;

import com.ecommerce.cart.application.usecase.AddItemUseCase;
import com.ecommerce.cart.application.usecase.AddItemUseCase.AddItemCommand;
import com.ecommerce.cart.application.usecase.AddItemUseCase.AddItemResult;
import com.ecommerce.catalog.application.port.ProductLookupPort;
import com.ecommerce.catalog.application.port.ProductLookupPort.ProductSummary;
import com.ecommerce.shared.id.CartId;
import com.ecommerce.shared.quantity.Quantity;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Supplier;

/**
 * Adds catalog's cart-unavailable demo product to a brand-new guest cart while it is still
 * ACTIVE — the middle step of the cart epic's "product retired after being added to a cart" demo
 * fixture (epic-cart.md risk row, ST-203/204/205 — demoing the cart's {@code unavailable} line
 * flag needs a product retired *after* being added to a cart, not just RETIRED-from-creation).
 * {@code catalog.infrastructure.config.dev.CatalogDevDataSeeder} creates the product ACTIVE first
 * ({@code @Order(10)}); this class adds it to a cart while still ACTIVE ({@code @Order(20)});
 * {@code catalog.infrastructure.config.dev.CatalogCartDemoRetireSeeder} retires it afterward
 * ({@code @Order(30)}) — see that class's javadoc for why the retire step cannot live here.
 *
 * <p><strong>Guest cart, not a seeded customer account:</strong> the task allows either. A guest
 * cart was chosen specifically to avoid adding any dependency from {@code cart} onto {@code auth}
 * (this context has none today) — resolving a seeded account's {@code CustomerId} would require
 * either a new cross-context read port on auth (auth exposes none today; its only sanctioned
 * cart-facing crossing point is the event-based one {@code CartMergeEventListener} already uses,
 * which fires on a real login, not at startup) or reaching into auth's repository directly, which
 * ADR-0001 compliance rule 3 forbids regardless of profile. A guest cart needs nothing from any
 * other context beyond catalog's existing read-only {@link ProductLookupPort}. The trade-off: the
 * cart isn't reachable by logging into a named demo account — the raw guest cart token is logged
 * once at INFO below so a developer can lift it from {@code docker compose logs} and set it as the
 * {@code guestCartToken} cookie to view the cart directly. It is an opaque, non-credential cart
 * identity (not a password or session token for any account), so logging it under
 * {@code @Profile("seed")} carries no meaningful exposure — same "no seeded default credentials"
 * spirit as {@code AuthDevDataSeeder}, which this deliberately is not one of.
 *
 * <p><strong>Idempotent by construction:</strong> {@link ProductLookupPort#findActiveBySku}
 * returns empty once {@code CatalogCartDemoRetireSeeder} has retired the product on a prior
 * startup, so this class silently no-ops on every run after the first — it never creates a second
 * guest cart or re-adds the line. Safe to restart the container indefinitely.
 */
@Component
@Profile("seed")
@Order(20)
public class CartDevDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CartDevDataSeeder.class);

    /** Must match {@code catalog.infrastructure.config.dev.CatalogSeedFixtures
     * .CART_DEMO_RETIRE_AFTER_ADD}'s SKU — see that fixture's javadoc. Duplicated here (rather
     * than imported) because that fixtures class is package-private to catalog's own dev-config
     * package, by design (ADR-0001 compliance rule 3 — this class may only reach catalog through
     * {@link ProductLookupPort}, never catalog's internal fixture data). */
    static final String RETIRE_AFTER_CART_ADD_SKU = "SEED-FOOT-RETIRE-AFTER-CART-001";

    private final AddItemUseCase addItemUseCase;
    private final ProductLookupPort productLookupPort;

    /** Set only when this run actually creates the demo cart — {@code null} on a no-op run
     * (already retired, or re-run after the first). Public purely so
     * {@code catalog.infrastructure.config.dev.DevDataSeederIntegrationTest} (which already
     * exercises this seed profile end-to-end alongside catalog/auth) can assert against it
     * without parsing log output; not consumed by any production code. */
    private volatile CartId lastSeededCartId;

    public CartDevDataSeeder(AddItemUseCase addItemUseCase, ProductLookupPort productLookupPort) {
        this.addItemUseCase = Objects.requireNonNull(addItemUseCase);
        this.productLookupPort = Objects.requireNonNull(productLookupPort);
    }

    @Override
    public void run(ApplicationArguments args) {
        Optional<ProductSummary> product = productLookupPort.findActiveBySku(RETIRE_AFTER_CART_ADD_SKU);
        if (product.isEmpty()) {
            // Either CatalogDevDataSeeder hasn't run yet (unexpected — see @Order) or the product
            // was already retired by CatalogCartDemoRetireSeeder on a prior startup. Either way,
            // idempotent no-op: never create a second demo cart for this fixture.
            log.info("seed profile: cart-unavailable demo product not ACTIVE (already retired, "
                    + "or not yet seeded) — skipping cart-seed step");
            return;
        }

        AddItemResult result = runAsSeedGuest(() -> addItemUseCase.execute(
                new AddItemCommand(null, null, product.get().id(), Quantity.of(1))));
        lastSeededCartId = result.cart().getId();

        log.info("seed profile: cart-unavailable demo — added product (SKU {}) to a new guest "
                        + "cart; guestCartToken={} (opaque dev-only cart identity, not a "
                        + "credential — set it as the guestCartToken cookie to view the cart). "
                        + "Will be retired by CatalogCartDemoRetireSeeder so the line then "
                        + "computes unavailable=true.",
                RETIRE_AFTER_CART_ADD_SKU, result.newRawGuestToken());
    }

    /** @return the demo cart's id if this run actually created it, {@code null} on a no-op run */
    public CartId lastSeededCartId() {
        return lastSeededCartId;
    }

    /**
     * {@link AddItemUseCase} is {@code @PreAuthorize("!hasRole('ADMIN')")} — any authority short
     * of {@code ROLE_ADMIN} satisfies it, including none at all, but the interceptor still
     * requires a non-null {@code Authentication} in context (there is none by default on the
     * main thread at startup, outside any HTTP request). Installs a synthetic, unprivileged
     * principal for the duration of this call only, mirroring
     * {@code CatalogDevDataSeeder.runAsSeedAdmin}'s pattern for its own (ADMIN) case.
     */
    private <T> T runAsSeedGuest(Supplier<T> action) {
        Authentication previous = SecurityContextHolder.getContext().getAuthentication();
        Authentication seedGuest = UsernamePasswordAuthenticationToken.authenticated(
                "seed-guest", null, List.of());
        SecurityContextHolder.getContext().setAuthentication(seedGuest);
        try {
            return action.get();
        } finally {
            SecurityContextHolder.getContext().setAuthentication(previous);
        }
    }
}
