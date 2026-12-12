package com.ecommerce.catalog.infrastructure.config.dev;

import com.ecommerce.auth.domain.model.Email;
import com.ecommerce.auth.domain.port.out.UserAccountRepository;
import com.ecommerce.cart.domain.model.Cart;
import com.ecommerce.cart.domain.model.CartLine;
import com.ecommerce.cart.domain.port.out.CartRepository;
import com.ecommerce.cart.infrastructure.config.dev.CartDevDataSeeder;
import com.ecommerce.catalog.domain.model.Category;
import com.ecommerce.catalog.domain.model.CategoryId;
import com.ecommerce.catalog.domain.model.Product;
import com.ecommerce.catalog.domain.model.ProductStatus;
import com.ecommerce.catalog.domain.model.Sku;
import com.ecommerce.catalog.domain.port.out.CategoryRepository;
import com.ecommerce.catalog.domain.port.out.PageResult;
import com.ecommerce.catalog.domain.port.out.ProductRepository;
import com.ecommerce.catalog.domain.port.out.ProductSort;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

/**
 * End-to-end proof that the {@code seed} profile produces exactly the storefront-entry epic's
 * fixture dataset against a real PostgreSQL instance, and that re-running the seeders (simulating
 * a container restart) is a safe no-op.
 *
 * <p>Deliberately uses its OWN dedicated Testcontainers PostgreSQL instance — NOT the shared
 * static container in {@code auth.infrastructure.persistence.PostgresIntegrationTestBase} used
 * by every other repository integration test. Seeded rows here are real committed inserts (the
 * {@code ApplicationRunner} beans run once during context startup, before any test method's
 * transaction begins), so sharing the container would leak 30+ extra product/category rows into
 * every other integration test's view of the schema. An isolated container costs one extra
 * container start; it buys complete isolation.
 *
 * <p>{@code @Tag("integration")} — excluded from the default {@code mvn test} run (see
 * {@code pom.xml}'s {@code surefire.excludedGroups}); run explicitly with
 * {@code -Dsurefire.excludedGroups= -Dgroups=integration}.
 */
@Tag("integration")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("seed")
@Testcontainers
class DevDataSeederIntegrationTest {

    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("ecommerce_seed_test")
            .withUsername("seed_test")
            .withPassword("seed_test");

    static {
        POSTGRES.start();
    }

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.flyway.enabled", () -> "true");
        registry.add("jwt.secret", () -> "test-secret-key-for-integration-tests-32chars!!");
        registry.add("jwt.access-token-expiry-minutes", () -> "10");
    }

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private UserAccountRepository userAccountRepository;

    @Autowired
    private CatalogDevDataSeeder catalogDevDataSeeder;

    @Autowired
    private com.ecommerce.auth.infrastructure.config.dev.AuthDevDataSeeder authDevDataSeeder;

    @Autowired
    private CartRepository cartRepository;

    @Autowired
    private CartDevDataSeeder cartDevDataSeeder;

    @Autowired
    private CatalogCartDemoRetireSeeder catalogCartDemoRetireSeeder;

    // ── Categories ──────────────────────────────────────────────────────────────

    @Test
    void seedsExactlyThreeCategoriesIncludingOneEmpty() {
        List<Category> categories = categoryRepository.findAll(0, 50).content();
        assertThat(categories).extracting(Category::getName)
                .containsExactlyInAnyOrder("Footwear", "Apparel", "Outdoor Gear");

        CategoryId outdoorGearId = idOf(categories, "Outdoor Gear");
        PageResult<Product> outdoorGearProducts = productRepository.searchActive(
                outdoorGearId, null, ProductSort.defaultSort(), 0, 10);
        assertThat(outdoorGearProducts.totalElements()).isZero();
    }

    // ── Products ────────────────────────────────────────────────────────────────

    @Test
    void seedsThirtyActiveProductsSplitAcrossFootwearAndApparel() {
        List<Category> categories = categoryRepository.findAll(0, 50).content();
        CategoryId footwearId = idOf(categories, "Footwear");
        CategoryId apparelId = idOf(categories, "Apparel");

        PageResult<Product> allActive = productRepository.searchActive(
                null, null, ProductSort.defaultSort(), 0, 100);
        assertThat(allActive.totalElements()).isEqualTo(30);

        PageResult<Product> footwear = productRepository.searchActive(
                footwearId, null, ProductSort.defaultSort(), 0, 100);
        assertThat(footwear.totalElements()).isEqualTo(18);

        PageResult<Product> apparel = productRepository.searchActive(
                apparelId, null, ProductSort.defaultSort(), 0, 100);
        assertThat(apparel.totalElements()).isEqualTo(12);

        // Pagination correctness at the fixed frontend page size (24): 24 + 6, no dupes/gaps.
        PageResult<Product> page0 = productRepository.searchActive(
                null, null, ProductSort.defaultSort(), 0, 24);
        PageResult<Product> page1 = productRepository.searchActive(
                null, null, ProductSort.defaultSort(), 1, 24);
        assertThat(page0.content()).hasSize(24);
        assertThat(page1.content()).hasSize(6);
        assertThat(page0.content()).extracting(Product::getId)
                .doesNotContainAnyElementsOf(page1.content().stream().map(Product::getId).toList());
    }

    @Test
    void retiredProductExistsButIsExcludedFromActiveSearch() {
        Optional<Product> retired = productRepository.findBySku(new Sku("SEED-FOOT-RETIRED-001"));
        assertThat(retired).isPresent();
        assertThat(retired.get().getStatus()).isEqualTo(ProductStatus.RETIRED);
        assertThat(retired.get().isActive()).isFalse();

        // Excluded from ACTIVE-only search despite matching "sock" by name and description.
        PageResult<Product> allActive = productRepository.searchActive(
                null, "wool socks", ProductSort.defaultSort(), 0, 10);
        assertThat(allActive.content()).noneMatch(p -> p.getSku().value().equals("SEED-FOOT-RETIRED-001"));
    }

    @Test
    void noImagePlaceholderFixtureHasEmptyImages() {
        // The RETIRED fixture is deliberately image-less forever (see CatalogSeedFixtures
        // .FOOTWEAR_RETIRED); ACTIVE fixtures gain brand photos over time.
        Optional<Product> product = productRepository.findBySku(new Sku("SEED-FOOT-RETIRED-001"));
        assertThat(product).isPresent();
        assertThat(product.get().getName()).isEqualTo("Wool Socks (Prior Season)");
        assertThat(product.get().getImages()).isEmpty();
    }

    @Test
    void allThirtyOneFixtureSkusExist() {
        List<String> allSkus = allFootwearAndApparelSkus();
        assertThat(allSkus).hasSize(31);
        for (String sku : allSkus) {
            assertThat(productRepository.existsBySku(new Sku(sku)))
                    .as("SKU %s should exist", sku)
                    .isTrue();
        }
    }

    // ── Auth fixtures ───────────────────────────────────────────────────────────

    @Test
    void seedsBothAuthFixtureAccounts() {
        assertThat(userAccountRepository.existsByEmail(new Email("shopper@example.test"))).isTrue();
        assertThat(userAccountRepository.existsByEmail(new Email("existing@example.com"))).isTrue();
    }

    // ── Cart epic: "product retired after being added to a cart" fixture ─────────
    // (epic-cart.md risk row, ST-203/204/205) — CatalogDevDataSeeder (@Order(10)) seeds this
    // product ACTIVE, CartDevDataSeeder (@Order(20)) adds it to a guest cart while ACTIVE,
    // CatalogCartDemoRetireSeeder (@Order(30)) retires it. By the time this test runs (after full
    // context startup), the product must be RETIRED and a real cart line must still reference it.

    @Test
    void cartUnavailableDemoFixture_productEndsUpRetiredAfterBeingAddedToACart() {
        Optional<Product> product = productRepository.findBySku(
                new Sku("SEED-FOOT-RETIRE-AFTER-CART-001"));
        assertThat(product).isPresent();
        assertThat(product.get().getStatus()).isEqualTo(ProductStatus.RETIRED);

        var cartId = cartDevDataSeeder.lastSeededCartId();
        assertThat(cartId).as("CartDevDataSeeder should have created a demo cart on first startup")
                .isNotNull();

        Optional<Cart> cart = cartRepository.findById(cartId);
        assertThat(cart).isPresent();
        assertThat(cart.get().getLines())
                .extracting(CartLine::productId)
                .as("the demo cart's line still references the now-retired product")
                .contains(product.get().getId());
    }

    // ── Idempotency (simulated restart) ─────────────────────────────────────────

    @Test
    void reRunningSeedersAfterInitialSeedIsANoOp() {
        assertThatCode(() -> {
            catalogDevDataSeeder.run(new DefaultApplicationArguments());
            authDevDataSeeder.run(new DefaultApplicationArguments());
        }).doesNotThrowAnyException();

        PageResult<Product> allActive = productRepository.searchActive(
                null, null, ProductSort.defaultSort(), 0, 100);
        assertThat(allActive.totalElements()).isEqualTo(30);

        List<Category> categories = categoryRepository.findAll(0, 50).content();
        assertThat(categories).extracting(Category::getName)
                .containsExactlyInAnyOrder("Footwear", "Apparel", "Outdoor Gear");
    }

    // Cart epic: CartDevDataSeeder and CatalogCartDemoRetireSeeder both carry an "idempotent,
    // safe to restart indefinitely" doc-comment claim — this is the executable proof, mirroring
    // the pre-existing storefront-entry idempotency test above rather than just trusting the
    // javadoc. Re-running must not create a second demo cart, add a second line for the same
    // product, or attempt to re-retire an already-RETIRED product.
    @Test
    void reRunningCartDemoFixtureSeedersAfterInitialSeedIsANoOp() {
        Product productBeforeRerun = productRepository
                .findBySku(new Sku("SEED-FOOT-RETIRE-AFTER-CART-001"))
                .orElseThrow();
        var cartIdBeforeRerun = cartDevDataSeeder.lastSeededCartId();
        int lineCountBeforeRerun = cartRepository.findById(cartIdBeforeRerun).orElseThrow()
                .getLines().size();

        assertThatCode(() -> {
            catalogDevDataSeeder.run(new DefaultApplicationArguments());
            cartDevDataSeeder.run(new DefaultApplicationArguments());
            catalogCartDemoRetireSeeder.run(new DefaultApplicationArguments());
        }).doesNotThrowAnyException();

        Product productAfterRerun = productRepository
                .findBySku(new Sku("SEED-FOOT-RETIRE-AFTER-CART-001"))
                .orElseThrow();
        assertThat(productAfterRerun.getStatus()).isEqualTo(ProductStatus.RETIRED);
        assertThat(productAfterRerun.getId()).isEqualTo(productBeforeRerun.getId());

        var cartIdAfterRerun = cartDevDataSeeder.lastSeededCartId();
        assertThat(cartIdAfterRerun)
                .as("re-running must not seed a second demo cart")
                .isEqualTo(cartIdBeforeRerun);

        Cart cartAfterRerun = cartRepository.findById(cartIdAfterRerun).orElseThrow();
        assertThat(cartAfterRerun.getLines())
                .as("re-running must not duplicate the demo cart's line for the same product")
                .hasSize(lineCountBeforeRerun);
    }

    // ── Helpers ──────────────────────────────────────────────────────────────────

    private static CategoryId idOf(List<Category> categories, String name) {
        return categories.stream()
                .filter(c -> c.getName().equals(name))
                .map(Category::getId)
                .findFirst()
                .orElseThrow();
    }

    private static List<String> allFootwearAndApparelSkus() {
        return java.util.stream.Stream.concat(
                        java.util.stream.Stream.concat(
                                CatalogSeedFixtures.FOOTWEAR_ACTIVE.stream(),
                                java.util.stream.Stream.of(CatalogSeedFixtures.FOOTWEAR_RETIRED)),
                        CatalogSeedFixtures.APPAREL_ACTIVE.stream())
                .map(CatalogSeedFixtures.ProductFixture::sku)
                .toList();
    }
}
