package com.ecommerce.catalog.infrastructure.config.dev;

import com.ecommerce.catalog.application.usecase.CreateCategoryUseCase;
import com.ecommerce.catalog.application.usecase.CreateCategoryUseCase.CreateCategoryCommand;
import com.ecommerce.catalog.application.usecase.CreateProductUseCase;
import com.ecommerce.catalog.application.usecase.CreateProductUseCase.CreateProductCommand;
import com.ecommerce.catalog.application.usecase.RetireProductUseCase;
import com.ecommerce.catalog.application.usecase.RetireProductUseCase.RetireProductCommand;
import com.ecommerce.catalog.application.usecase.UpdateProductUseCase;
import com.ecommerce.catalog.application.usecase.UpdateProductUseCase.UpdateProductCommand;
import com.ecommerce.catalog.domain.model.Category;
import com.ecommerce.catalog.domain.model.CategoryId;
import com.ecommerce.catalog.domain.model.Product;
import com.ecommerce.catalog.domain.model.Sku;
import com.ecommerce.catalog.domain.port.out.CategoryRepository;
import com.ecommerce.catalog.domain.port.out.ProductRepository;
import com.ecommerce.catalog.infrastructure.config.dev.CatalogSeedFixtures.ProductFixture;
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

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Populates catalog demo/dev fixture data for the storefront-entry epic
 * (docs/product/epics/epic-storefront-entry.md) so ST-101..ST-104 are demoable end-to-end from
 * {@code docker compose up} — per the epic's own risk table calling for representative fixture
 * data, including a RETIRED product, before Definition of Done can be claimed. Auth fixtures
 * (ST-105..ST-108) are seeded separately by {@code auth.infrastructure.config.dev.AuthDevDataSeeder}
 * — kept in auth's own package rather than here so this class never depends on another bounded
 * context (ADR-0001 compliance rule 4, "bounded context slices must be acyclic" — catalog and
 * auth both already depend on {@code common}, so a single cross-context seeder living in
 * {@code common} would create a dependency cycle; two independent {@code ApplicationRunner}
 * beans, one per owning context, avoids that entirely since neither fixture set depends on the
 * other's data).
 *
 * <p><strong>Activation:</strong> {@code @Profile("seed")} — never active under {@code default}
 * or {@code prod}. Compose the profile in, e.g. {@code SPRING_PROFILES_ACTIVE=dev,seed}. This is
 * infrastructure/demo-data wiring, not a business-behavior branch — deliberately narrow and
 * additive (create-if-missing), mirroring the "no seeded default credentials in prod" discipline
 * of security-architecture.md §5.1: nothing here ever runs unless a human explicitly opts in.
 *
 * <p><strong>Idempotent by construction:</strong> categories are matched by name before creation
 * (categories carry no DB uniqueness constraint on {@code name} — see
 * {@code V002__create_catalog_schema.sql} §1); products are matched by SKU via
 * {@link ProductRepository#findBySku} (backed by {@code uq_products_sku}); the retirement step
 * only retires when the product isn't already RETIRED. Safe to restart the container
 * indefinitely — no duplicate rows, no constraint-violation exceptions.
 *
 * <p><strong>Admin authorization:</strong> {@link CreateCategoryUseCase}, {@link
 * CreateProductUseCase}, and {@link RetireProductUseCase} are {@code @PreAuthorize("hasRole('ADMIN')")}
 * — the same fine-grained gate real admin requests pass through (security-architecture.md §3.2).
 * Rather than fabricating a seeded admin *account* (forbidden by §5.1), this runner installs a
 * synthetic {@code ROLE_ADMIN} {@link Authentication} on the current thread for the duration of
 * the seeding calls only, then restores whatever was there before (normally none, since this
 * runs once at startup on the main thread). {@code admin_audit_log.actor_id} carries no FK to
 * {@code users} (log must outlive the user row — V001 §8), so attributing these rows to a
 * synthetic, non-account id is valid and clearly distinguishable from a real admin action.
 *
 * <p><strong>{@code @Order(10)}:</strong> runs before {@code cart.infrastructure.config.dev
 * .CartDevDataSeeder} ({@code @Order(20)}) and {@code CatalogCartDemoRetireSeeder}
 * ({@code @Order(30)}), which together seed the cart epic's "product retired after being added to
 * a cart" fixture (epic-cart.md risk row, ST-203/204/205) — this class must create
 * {@code CatalogSeedFixtures.CART_DEMO_RETIRE_AFTER_ADD} as ACTIVE before the cart seeder can add
 * it to a demo cart. All three previously ran unordered because neither pre-existing seeder
 * depended on the other's data; this is the first ordering dependency introduced between them.
 */
@Component
@Profile("seed")
@Order(10)
public class CatalogDevDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CatalogDevDataSeeder.class);

    /** Synthetic, non-account actor id — see class javadoc "Admin authorization". */
    private static final UUID SEED_ACTOR_ID = UUID.fromString("00000000-0000-7000-8000-000000000001");

    private final CreateCategoryUseCase createCategoryUseCase;
    private final CreateProductUseCase createProductUseCase;
    private final RetireProductUseCase retireProductUseCase;
    private final UpdateProductUseCase updateProductUseCase;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    public CatalogDevDataSeeder(CreateCategoryUseCase createCategoryUseCase,
                                CreateProductUseCase createProductUseCase,
                                RetireProductUseCase retireProductUseCase,
                                UpdateProductUseCase updateProductUseCase,
                                CategoryRepository categoryRepository,
                                ProductRepository productRepository) {
        this.createCategoryUseCase = Objects.requireNonNull(createCategoryUseCase);
        this.createProductUseCase = Objects.requireNonNull(createProductUseCase);
        this.retireProductUseCase = Objects.requireNonNull(retireProductUseCase);
        this.updateProductUseCase = Objects.requireNonNull(updateProductUseCase);
        this.categoryRepository = Objects.requireNonNull(categoryRepository);
        this.productRepository = Objects.requireNonNull(productRepository);
    }

    @Override
    public void run(ApplicationArguments args) {
        log.info("seed profile active — seeding storefront-entry catalog fixture data");

        Map<String, CategoryId> categoryIds = runAsSeedAdmin(this::seedCategories);

        runVoidAsSeedAdmin(() -> {
            seedProducts(categoryIds.get(CatalogSeedFixtures.FOOTWEAR), CatalogSeedFixtures.FOOTWEAR_ACTIVE);
            seedRetiredProduct(categoryIds.get(CatalogSeedFixtures.FOOTWEAR));
            seedProducts(categoryIds.get(CatalogSeedFixtures.APPAREL), CatalogSeedFixtures.APPAREL_ACTIVE);
            // Seeded ACTIVE only — deliberately NOT retired here. See CatalogSeedFixtures
            // .CART_DEMO_RETIRE_AFTER_ADD javadoc: CartDevDataSeeder (@Order(20)) adds it to a
            // demo cart while ACTIVE, then CatalogCartDemoRetireSeeder (@Order(30)) retires it.
            seedProducts(categoryIds.get(CatalogSeedFixtures.FOOTWEAR),
                    List.of(CatalogSeedFixtures.CART_DEMO_RETIRE_AFTER_ADD));
        });

        log.info("seed profile: catalog fixture data ready "
                + "(3 categories incl. 1 empty; 30 ACTIVE + 1 RETIRED product; "
                + "+1 ACTIVE cart-unavailable-demo product pending retirement by later seeders)");
    }

    private Map<String, CategoryId> seedCategories() {
        List<Category> existing = categoryRepository.findAll(0, 200).content();

        Map<String, CategoryId> ids = new LinkedHashMap<>();
        for (String name : List.of(CatalogSeedFixtures.FOOTWEAR, CatalogSeedFixtures.APPAREL,
                CatalogSeedFixtures.OUTDOOR_GEAR)) {
            CategoryId id = existing.stream()
                    .filter(c -> c.getName().equals(name))
                    .map(Category::getId)
                    .findFirst()
                    .orElseGet(() -> createCategoryUseCase.execute(new CreateCategoryCommand(name, null)).getId());
            ids.put(name, id);
        }
        return ids;
    }

    private void seedProducts(CategoryId categoryId, List<ProductFixture> fixtures) {
        for (ProductFixture fixture : fixtures) {
            Optional<Product> existing = productRepository.findBySku(new Sku(fixture.sku()));
            if (existing.isPresent()) {
                backfillImages(existing.get(), fixture); // already seeded on a prior startup
                continue;
            }
            createProductUseCase.execute(new CreateProductCommand(
                    categoryId.toString(), fixture.sku(), fixture.price(), "USD",
                    fixture.name(), fixture.description(), fixture.images()));
        }
    }

    /**
     * Gives an already-seeded product its fixture photos when it was seeded before those photos
     * existed (e.g. the long-lived hosted database). Only fills an EMPTY image list — never
     * overwrites images an admin may have set — so it stays idempotent across restarts.
     */
    private void backfillImages(Product product, ProductFixture fixture) {
        if (!product.getImages().isEmpty() || fixture.images().isEmpty()) {
            return;
        }
        updateProductUseCase.execute(new UpdateProductCommand(
                product.getId().toString(), product.getCategoryId().toString(),
                product.getName(), product.getDescription(), fixture.images()));
        log.info("seed profile: backfilled {} image(s) for {}", fixture.images().size(), fixture.sku());
    }

    private void seedRetiredProduct(CategoryId footwearId) {
        ProductFixture fixture = CatalogSeedFixtures.FOOTWEAR_RETIRED;
        Sku sku = new Sku(fixture.sku());

        Product product = productRepository.findBySku(sku)
                .orElseGet(() -> createProductUseCase.execute(new CreateProductCommand(
                        footwearId.toString(), fixture.sku(), fixture.price(), "USD",
                        fixture.name(), fixture.description(), fixture.images())));

        if (product.isActive()) {
            retireProductUseCase.execute(new RetireProductCommand(product.getId().toString()));
        }
    }

    // -------------------------------------------------------------------------
    // Security context helper — see class javadoc "Admin authorization"
    // -------------------------------------------------------------------------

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

    private void runVoidAsSeedAdmin(Runnable action) {
        runAsSeedAdmin(() -> {
            action.run();
            return null;
        });
    }
}
