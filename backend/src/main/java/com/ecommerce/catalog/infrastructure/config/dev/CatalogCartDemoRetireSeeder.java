package com.ecommerce.catalog.infrastructure.config.dev;

import com.ecommerce.catalog.application.usecase.RetireProductUseCase;
import com.ecommerce.catalog.application.usecase.RetireProductUseCase.RetireProductCommand;
import com.ecommerce.catalog.domain.model.Product;
import com.ecommerce.catalog.domain.model.Sku;
import com.ecommerce.catalog.domain.port.out.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Retires {@code CatalogSeedFixtures.CART_DEMO_RETIRE_AFTER_ADD} (SKU
 * {@code SEED-FOOT-RETIRE-AFTER-CART-001}) — the final step of the cart epic's "product retired
 * after being added to a cart" demo fixture (epic-cart.md risk row, ST-203/204/205), so the
 * cart's {@code unavailable} line flag has real fixture data to render, not just a
 * RETIRED-from-creation product (already covered by {@code CatalogSeedFixtures.FOOTWEAR_RETIRED}
 * / {@code CatalogDevDataSeeder}).
 *
 * <p><strong>Why this is a separate class from {@link CatalogDevDataSeeder} rather than one more
 * line in its existing retire step:</strong> the whole point of this fixture is that the product
 * must still be ACTIVE when it is added to a cart, and RETIRED only afterward. Retiring it in the
 * same {@code ApplicationRunner} pass as creation would retire it before
 * {@code cart.infrastructure.config.dev.CartDevDataSeeder} ever gets a chance to add it while
 * ACTIVE. Splitting the retire step into its own, later-ordered runner is what makes the
 * before/after distinction real rather than simulated.
 *
 * <p><strong>Ordering ({@code @Order(30)}):</strong> runs after both
 * {@code CatalogDevDataSeeder} ({@code @Order(10)}, creates the product ACTIVE) and
 * {@code CartDevDataSeeder} ({@code @Order(20)}, adds it to a demo guest cart while ACTIVE).
 * Spring Boot orders all {@link ApplicationRunner} beans in the context together via
 * {@code @Order}/{@link org.springframework.core.Ordered}, regardless of which bounded context
 * package they live in — this class deliberately stays in {@code catalog}'s own package (not
 * {@code cart}'s) so it can call {@link RetireProductUseCase} directly; per ADR-0001 compliance
 * rule 3, a class in another context may reach catalog only through catalog's
 * {@code application.port} façade, which is deliberately read-only ({@code ProductLookupPort}) —
 * catalog's own use cases, including this admin mutation, are off-limits to cross-context callers
 * by design. Keeping the retire step inside catalog (rather than adding a new write port for a
 * seed-only need) avoids introducing a permanent catalog→cart or cart→catalog write surface for a
 * dev/demo concern.
 *
 * <p><strong>Idempotent by construction:</strong> only retires the product if it is still
 * {@link Product#isActive()} — mirrors {@code CatalogDevDataSeeder#seedRetiredProduct}. Safe to
 * restart the container indefinitely: after the first successful run, this is a permanent no-op
 * for this fixture (retirement is one-directional — {@link Product#retire()} rejects
 * re-retirement, domain-model.md §1 catalog rule 10).
 *
 * <p><strong>Activation and admin authorization:</strong> same {@code @Profile("seed")} gate and
 * same synthetic {@code ROLE_ADMIN} security-context pattern as {@link CatalogDevDataSeeder} — see
 * that class's javadoc "Admin authorization" for the full rationale (not shared as a common
 * utility; each seeder stays self-contained, matching the existing convention).
 */
@Component
@Profile("seed")
@Order(30)
public class CatalogCartDemoRetireSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CatalogCartDemoRetireSeeder.class);

    /** Synthetic, non-account actor id — distinct from {@code CatalogDevDataSeeder}'s own. */
    private static final UUID SEED_ACTOR_ID = UUID.fromString("00000000-0000-7000-8000-000000000002");

    static final String SKU = "SEED-FOOT-RETIRE-AFTER-CART-001";

    private final RetireProductUseCase retireProductUseCase;
    private final ProductRepository productRepository;

    public CatalogCartDemoRetireSeeder(RetireProductUseCase retireProductUseCase,
                                       ProductRepository productRepository) {
        this.retireProductUseCase = Objects.requireNonNull(retireProductUseCase);
        this.productRepository = Objects.requireNonNull(productRepository);
    }

    @Override
    public void run(ApplicationArguments args) {
        Optional<Product> product = productRepository.findBySku(new Sku(SKU));
        if (product.isEmpty()) {
            log.warn("seed profile: cart-unavailable demo product (SKU {}) not found — "
                    + "CatalogDevDataSeeder should have created it (@Order(10)); skipping retire step", SKU);
            return;
        }
        if (!product.get().isActive()) {
            log.info("seed profile: cart-unavailable demo product already RETIRED — no-op");
            return;
        }

        runAsSeedAdmin(() -> retireProductUseCase.execute(
                new RetireProductCommand(product.get().getId().toString())));

        log.info("seed profile: cart-unavailable demo product (SKU {}) retired — "
                + "any cart line referencing it now computes unavailable=true", SKU);
    }

    private <T> T runAsSeedAdmin(Supplier<T> action) {
        Authentication previous = SecurityContextHolder.getContext().getAuthentication();
        Authentication seedAdmin = UsernamePasswordAuthenticationToken.authenticated(
                SEED_ACTOR_ID.toString(), null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
        SecurityContextHolder.getContext().setAuthentication(seedAdmin);
        try {
            return action.get();
        } finally {
            SecurityContextHolder.getContext().setAuthentication(previous);
        }
    }
}
