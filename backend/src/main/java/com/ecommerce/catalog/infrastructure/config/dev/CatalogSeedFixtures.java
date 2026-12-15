package com.ecommerce.catalog.infrastructure.config.dev;

import com.ecommerce.catalog.application.usecase.ProductImageInput;

import java.math.BigDecimal;
import java.util.List;

/**
 * Static demo/dev fixture data for the storefront-entry epic
 * (docs/product/epics/epic-storefront-entry.md, ST-101 through ST-104).
 *
 * <p>Consumed exclusively by {@link CatalogDevDataSeeder}. This is fixture data, not business
 * logic — kept in its own file purely so {@code CatalogDevDataSeeder} stays focused on
 * orchestration rather than a 400-line literal table.
 *
 * <p>Exact dataset shape (qa-engineer spec, do not deviate without a reason — tuned to exercise
 * every acceptance criterion across ST-101..ST-104):
 * <ul>
 *   <li>3 categories: {@code Footwear}, {@code Apparel} (populated), {@code Outdoor Gear}
 *       (deliberately zero products — exercises ST-104 AC-2 empty-category case).</li>
 *   <li>Footwear: 18 ACTIVE + 1 RETIRED = 19 total. Includes a substring-not-prefix name match
 *       ("Wool Hiking Socks"), a description-only match ("Cozy Cabin Slippers"), the RETIRED
 *       product (name/description also matches "sock" — proves RETIRED is excluded regardless),
 *       and a control group of distinct items containing no "sock" substring at all.</li>
 *   <li>Apparel: 12 ACTIVE. Includes one name-prefix match ("Socks Variety 3-Pack") and 11
 *       distinct non-"sock" items.</li>
 * </ul>
 *
 * <p>Note: the brief's literal phrasing ("15 more Footwear items") undercounts by one against
 * its own stated total ("18 ACTIVE + 1 RETIRED = 19 total"); this file seeds 16 non-"sock"
 * control items (not 15) so the 18-ACTIVE / 30-ACTIVE-overall totals — stated as authoritative
 * elsewhere in the same brief — are exactly met.
 *
 * <p>HALBERSTADT rebrand: products with brand photography (see
 * {@code frontend/src/assets/products/} and {@code docs/brand/product-photo-prompts.md}) carry
 * one image; any fixture still on {@code withNoImages} has none yet — no picsum.photos
 * placeholders — and shows the no-image placeholder UI state. {@code CatalogDevDataSeeder}
 * backfills photos onto products seeded before their photo existed.
 */
final class CatalogSeedFixtures {

    private CatalogSeedFixtures() {
    }

    static final String FOOTWEAR = "Footwear";
    static final String APPAREL = "Apparel";
    /** Deliberately seeded with zero products — exercises ST-104 AC-2 (empty-category case). */
    static final String OUTDOOR_GEAR = "Outdoor Gear";

    /**
     * One seedable product. {@code sku} doubles as the idempotency key
     * ({@code CatalogDevDataSeeder} skips creation when a product with this SKU already exists).
     */
    record ProductFixture(String sku, String name, String description, BigDecimal price,
                          List<ProductImageInput> images) {

        private static ProductFixture withNoImages(String sku, String name, String description,
                                                    String price) {
            return new ProductFixture(sku, name, description, new BigDecimal(price), List.of());
        }

        /** One product photo from {@code frontend/src/assets/products/<file>}. */
        private static ProductFixture withImage(String sku, String name, String description,
                                                String price, String file) {
            return new ProductFixture(sku, name, description, new BigDecimal(price),
                    List.of(new ProductImageInput("assets/products/" + file, 0)));
        }
    }

    // ---------------------------------------------------------------------------------------
    // Footwear — 18 ACTIVE
    // ---------------------------------------------------------------------------------------

    static final List<ProductFixture> FOOTWEAR_ACTIVE = List.of(
            ProductFixture.withImage("SEED-FOOT-001", "Wool Hiking Socks",
                    "Merino wool blend socks built for long hikes; moisture-wicking and cushioned.",
                    "18.99", "wool-hiking-socks.jpg"),
            ProductFixture.withImage("SEED-FOOT-002", "Cozy Cabin Slippers",
                    "Soft fleece-lined slippers, perfect for wearing over thick socks on cold mornings.",
                    "24.99", "cozy-cabin-slippers.jpg"),
            new ProductFixture("SEED-FOOT-003", "Trailblazer Hiking Boots",
                    "Waterproof leather hiking boots with reinforced ankle support for rugged terrain.",
                    new BigDecimal("129.99"),
                    List.of(new ProductImageInput("assets/products/trailblazer-hiking-boots.jpg", 0))),
            ProductFixture.withImage("SEED-FOOT-004", "Summit Trail Runners",
                    "Lightweight trail running shoes with aggressive lug soles for off-road grip.",
                    "89.99", "summit-trail-runners.jpg"),
            ProductFixture.withImage("SEED-FOOT-005", "Classic Canvas Sneakers",
                    "Everyday low-top canvas sneakers with a durable rubber sole.",
                    "39.99", "classic-canvas-sneakers.jpg"),
            ProductFixture.withImage("SEED-FOOT-006", "Urban Commuter Sneakers",
                    "Breathable mesh sneakers designed for all-day city walking.",
                    "54.99", "urban-commuter-sneakers.jpg"),
            ProductFixture.withImage("SEED-FOOT-007", "Coastal Flip Sandals",
                    "Slip-on rubber sandals with contoured footbeds for beach days.",
                    "19.99", "coastal-flip-sandals.jpg"),
            ProductFixture.withImage("SEED-FOOT-008", "Trek Strap Sandals",
                    "Adjustable strap sandals built for river crossings and warm-weather trails.",
                    "34.99", "trek-strap-sandals.jpg"),
            ProductFixture.withImage("SEED-FOOT-009", "Turf Soccer Cleats",
                    "Molded cleats optimized for artificial turf traction and quick cuts.",
                    "59.99", "turf-soccer-cleats.jpg"),
            ProductFixture.withImage("SEED-FOOT-010", "Field Football Cleats",
                    "High-top cleats with a rigid plate for explosive acceleration on grass.",
                    "74.99", "field-football-cleats.jpg"),
            new ProductFixture("SEED-FOOT-011", "All-Weather Chukka Boots",
                    "Suede chukka boots with a weatherproof coating for wet-season commuting.",
                    new BigDecimal("99.99"),
                    List.of(new ProductImageInput("assets/products/all-weather-chukka-boots.jpg", 0))),
            ProductFixture.withImage("SEED-FOOT-012", "Steel-Toe Work Boots",
                    "Composite-toe work boots rated for heavy job-site wear.",
                    "119.99", "steel-toe-work-boots.jpg"),
            ProductFixture.withImage("SEED-FOOT-013", "Studio Cross-Trainers",
                    "Stable cross-training shoes built for gym circuits and lateral movement.",
                    "69.99", "studio-cross-trainers.jpg"),
            ProductFixture.withImage("SEED-FOOT-014", "Distance Road Runners",
                    "Cushioned road running shoes tuned for long-distance pavement mileage.",
                    "84.99", "distance-road-runners.jpg"),
            ProductFixture.withImage("SEED-FOOT-015", "Court Basketball Sneakers",
                    "High-top basketball sneakers with responsive cushioning for quick stops.",
                    "94.99", "court-basketball-sneakers.jpg"),
            ProductFixture.withImage("SEED-FOOT-016", "Deck Boat Shoes",
                    "Non-marking sole boat shoes with a moisture-resistant leather upper.",
                    "64.99", "deck-boat-shoes.jpg"),
            ProductFixture.withImage("SEED-FOOT-017", "Canyon Approach Shoes",
                    "Grippy approach shoes designed for scrambling rock and technical trail approaches.",
                    "79.99", "canyon-approach-shoes.jpg"),
            ProductFixture.withImage("SEED-FOOT-018", "Alpine Winter Boots",
                    "Insulated winter boots rated for sub-zero trail conditions.",
                    "109.99", "alpine-winter-boots.jpg")
    );

    /**
     * Created ACTIVE, then immediately retired by {@code CatalogDevDataSeeder} — proves a
     * RETIRED product is excluded from list/search despite matching "sock" by both name and
     * description.
     *
     * <p>Deliberately seeded with NO images (not just for realism — "prior season, no longer
     * sold" plausibly lacks a fresh product photo). This also sidesteps a discovered pre-existing
     * defect in {@code JpaProductRepository}/{@code ProductJpaEntity}: re-saving a product that
     * already has {@code >=1} persisted image (e.g. {@code RetireProductUseCase}'s
     * fetch-mutate-save-again flow, and equally {@code UpdateProductUseCase}/
     * {@code ChangeProductPriceUseCase}) throws {@code duplicate key value violates unique
     * constraint "uq_product_images_product_display"} against real PostgreSQL — Hibernate's
     * clear-then-rebuild image list (see {@code ProductJpaEntity#replaceImages}) issues the
     * re-inserts before the orphan-removal deletes within the same flush. Reported to
     * backend-lead/software-architect as a follow-up defect; not fixed here (out of this seed
     * task's scope — no domain/persistence logic changes). Confirmed via
     * {@code DevDataSeederIntegrationTest} against a real Testcontainers PostgreSQL instance.
     */
    static final ProductFixture FOOTWEAR_RETIRED = ProductFixture.withNoImages(
            "SEED-FOOT-RETIRED-001", "Wool Socks (Prior Season)",
            "Previous-season wool socks, no longer sold.", "14.99");

    /**
     * Seeded ACTIVE (unlike {@link #FOOTWEAR_RETIRED}, which is retired immediately on creation).
     * Consumed by {@code cart.infrastructure.config.dev.CartDevDataSeeder}, which adds it to a
     * demo guest cart while it is still ACTIVE, then {@code CatalogCartDemoRetireSeeder} retires
     * it — see the cart epic's own risk note (docs/product/epics/epic-cart.md, ST-203/204/205 row):
     * demoing the cart's {@code unavailable} line flag needs a product retired *after* being added
     * to a cart, not merely RETIRED-from-creation like {@link #FOOTWEAR_RETIRED}. The three-seeder
     * ordering ({@code @Order(10/20/30)}) guarantees this product is still ACTIVE when
     * {@code CartDevDataSeeder} reads it and RETIRED by the time any test/demo views the cart.
     *
     * <p>Deliberately no images, same reason as {@link #FOOTWEAR_RETIRED}: sidesteps the
     * documented pre-existing {@code duplicate key value violates unique constraint
     * "uq_product_images_product_display"} defect in {@code RetireProductUseCase}'s
     * fetch-mutate-save-again flow for products with {@code >=1} persisted image.
     */
    static final ProductFixture CART_DEMO_RETIRE_AFTER_ADD = ProductFixture.withNoImages(
            "SEED-FOOT-RETIRE-AFTER-CART-001", "Discontinued Trail Sandals",
            "Added to a demo cart while ACTIVE, then discontinued — demonstrates the cart's "
                    + "'unavailable' line flag for a product retired after being added to a cart.",
            "44.99");

    // ---------------------------------------------------------------------------------------
    // Apparel — 12 ACTIVE
    // ---------------------------------------------------------------------------------------

    static final List<ProductFixture> APPAREL_ACTIVE = List.of(
            // Name-PREFIX match under the current search contract (lower(name) LIKE 'socks%').
            ProductFixture.withImage("SEED-APP-001", "Socks Variety 3-Pack",
                    "Three pairs of everyday cotton crew socks in assorted colors.",
                    "12.99", "socks-variety-3-pack.jpg"),
            ProductFixture.withImage("SEED-APP-002", "Classic Crew T-Shirt",
                    "Soft cotton crew-neck t-shirt in a relaxed everyday fit.",
                    "14.99", "classic-crew-t-shirt.jpg"),
            ProductFixture.withImage("SEED-APP-003", "Performance Training Tee",
                    "Moisture-wicking athletic t-shirt built for high-intensity workouts.",
                    "24.99", "performance-training-tee.jpg"),
            new ProductFixture("SEED-APP-004", "Insulated Puffer Jacket",
                    "Lightweight puffer jacket with synthetic insulation for cold-weather layering.",
                    new BigDecimal("79.99"),
                    List.of(new ProductImageInput("assets/products/insulated-puffer-jacket.jpg", 0))),
            ProductFixture.withImage("SEED-APP-005", "Packable Rain Shell",
                    "Waterproof packable rain jacket that folds into its own pocket.",
                    "59.99", "packable-rain-shell.jpg"),
            ProductFixture.withImage("SEED-APP-006", "Fleece Zip Hoodie",
                    "Midweight fleece hoodie with a full-length zip and kangaroo pocket.",
                    "44.99", "fleece-zip-hoodie.jpg"),
            ProductFixture.withImage("SEED-APP-007", "Wide-Brim Sun Hat",
                    "UPF-rated wide-brim hat for sun protection on the trail.",
                    "22.99", "wide-brim-sun-hat.jpg"),
            ProductFixture.withImage("SEED-APP-008", "Knit Beanie",
                    "Ribbed knit beanie in soft acrylic yarn for cold-weather wear.",
                    "16.99", "knit-beanie.jpg"),
            ProductFixture.withImage("SEED-APP-009", "Touchscreen Winter Gloves",
                    "Insulated gloves with touchscreen-compatible fingertips.",
                    "19.99", "touchscreen-winter-gloves.jpg"),
            ProductFixture.withImage("SEED-APP-010", "Trail Running Gloves",
                    "Lightweight running gloves with reflective trim for low-light visibility.",
                    "17.99", "trail-running-gloves.jpg"),
            new ProductFixture("SEED-APP-011", "Relaxed Fit Joggers",
                    "Tapered jogger pants with an elastic waistband and side pockets.",
                    new BigDecimal("39.99"),
                    List.of(new ProductImageInput("assets/products/relaxed-fit-joggers.jpg", 0))),
            ProductFixture.withImage("SEED-APP-012", "Quarter-Zip Pullover",
                    "Midweight quarter-zip pullover for cool-weather layering.",
                    "49.99", "quarter-zip-pullover.jpg")
    );
}
