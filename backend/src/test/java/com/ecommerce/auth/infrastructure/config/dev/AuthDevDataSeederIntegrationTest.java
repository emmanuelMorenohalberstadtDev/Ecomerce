package com.ecommerce.auth.infrastructure.config.dev;

import com.ecommerce.auth.domain.model.Email;
import com.ecommerce.auth.domain.model.PasswordHash;
import com.ecommerce.auth.domain.model.Role;
import com.ecommerce.auth.domain.model.UserAccount;
import com.ecommerce.auth.domain.port.out.UserAccountRepository;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

/**
 * Dedicated proof that the {@code seed} profile's auth fixture data
 * ({@link AuthDevDataSeeder}) is correct, usable, and stable across re-seeding — against a real
 * PostgreSQL instance.
 *
 * <p>{@code DevDataSeederIntegrationTest} (catalog package) only incidentally asserts
 * {@code existsByEmail} for both accounts as a side-check within its own idempotency re-run
 * test; it does not verify role assignment, password usability (round-trip against the real
 * {@link PasswordEncoder} bean), or credential stability across a re-seed. This test fills that
 * gap.
 *
 * <p>Deliberately uses its OWN dedicated Testcontainers PostgreSQL instance — NOT the shared
 * container from {@code DevDataSeederIntegrationTest} or
 * {@code PostgresIntegrationTestBase} — per this file's task brief (own dedicated container, not
 * shared with the catalog seeder test).
 *
 * <p>{@code @Tag("integration")} — excluded from the default {@code mvn test} run (see
 * {@code pom.xml}'s {@code surefire.excludedGroups}); run explicitly with
 * {@code -Dsurefire.excludedGroups= -Dgroups=integration}.
 */
@Tag("integration")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("seed")
@Testcontainers
class AuthDevDataSeederIntegrationTest {

    private static final String SHOPPER_EMAIL = "shopper@example.test";
    private static final String SHOPPER_PASSWORD = "ShopperDemoPass123!";
    private static final String EXISTING_EMAIL = "existing@example.com";
    private static final String EXISTING_PASSWORD = "ExistingDemoPass123!";

    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("ecommerce_auth_seed_test")
            .withUsername("auth_seed_test")
            .withPassword("auth_seed_test");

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
    private UserAccountRepository userAccountRepository;

    @Autowired
    private AuthDevDataSeeder authDevDataSeeder;

    @Autowired
    private PasswordEncoder passwordEncoder;

    // TC-SEED-AUTH-1 ─────────────────────────────────────────────────────────────

    @Test
    void seedsBothFixtureAccounts() {
        assertThat(userAccountRepository.existsByEmail(new Email(SHOPPER_EMAIL))).isTrue();
        assertThat(userAccountRepository.existsByEmail(new Email(EXISTING_EMAIL))).isTrue();
    }

    // TC-SEED-AUTH-2 ─────────────────────────────────────────────────────────────

    @Test
    void seededAccountsHaveCustomerRole() {
        UserAccount shopper = userAccountRepository.findByEmail(new Email(SHOPPER_EMAIL)).orElseThrow();
        UserAccount existing = userAccountRepository.findByEmail(new Email(EXISTING_EMAIL)).orElseThrow();

        assertThat(shopper.getRole()).isEqualTo(Role.CUSTOMER);
        assertThat(existing.getRole()).isEqualTo(Role.CUSTOMER);
    }

    // TC-SEED-AUTH-3 ─────────────────────────────────────────────────────────────

    @Test
    void shopperPasswordRoundTrips() {
        UserAccount shopper = userAccountRepository.findByEmail(new Email(SHOPPER_EMAIL)).orElseThrow();
        PasswordHash storedHash = shopper.getPasswordHash();

        assertThat(storedHash.matches(SHOPPER_PASSWORD, passwordEncoder::matches)).isTrue();
        assertThat(storedHash.matches("wrong-password", passwordEncoder::matches)).isFalse();
    }

    // TC-SEED-AUTH-4 ─────────────────────────────────────────────────────────────

    @Test
    void existingPasswordRoundTrips() {
        UserAccount existing = userAccountRepository.findByEmail(new Email(EXISTING_EMAIL)).orElseThrow();
        PasswordHash storedHash = existing.getPasswordHash();

        assertThat(storedHash.matches(EXISTING_PASSWORD, passwordEncoder::matches)).isTrue();
        assertThat(storedHash.matches("wrong-password", passwordEncoder::matches)).isFalse();
    }

    // TC-SEED-AUTH-5 ─────────────────────────────────────────────────────────────

    @Test
    void reSeedingIsIdempotentAndCredentialsAreStable() {
        String shopperHashBefore = userAccountRepository.findByEmail(new Email(SHOPPER_EMAIL))
                .orElseThrow().getPasswordHash().value();
        String existingHashBefore = userAccountRepository.findByEmail(new Email(EXISTING_EMAIL))
                .orElseThrow().getPasswordHash().value();

        assertThatCode(() -> authDevDataSeeder.run(new DefaultApplicationArguments()))
                .doesNotThrowAnyException();

        assertThat(userAccountRepository.existsByEmail(new Email(SHOPPER_EMAIL))).isTrue();
        assertThat(userAccountRepository.existsByEmail(new Email(EXISTING_EMAIL))).isTrue();

        UserAccount shopperAfter = userAccountRepository.findByEmail(new Email(SHOPPER_EMAIL)).orElseThrow();
        UserAccount existingAfter = userAccountRepository.findByEmail(new Email(EXISTING_EMAIL)).orElseThrow();

        // Byte-identical hash before vs. after re-seed — guards against a future "fix" that
        // always re-encodes on re-seed, which would silently break every login/session-restore
        // fixture test relying on these stable credentials.
        assertThat(shopperAfter.getPasswordHash().value()).isEqualTo(shopperHashBefore);
        assertThat(existingAfter.getPasswordHash().value()).isEqualTo(existingHashBefore);

        // Still exactly the fixture accounts identified by email — no duplicate rows produced by
        // the re-run (RegisterUserUseCase's anti-enumeration no-op keeps this a pure read).
        assertThat(shopperAfter.getEmail()).isEqualTo(new Email(SHOPPER_EMAIL));
        assertThat(existingAfter.getEmail()).isEqualTo(new Email(EXISTING_EMAIL));
    }

    // TC-SEED-AUTH-6 ─────────────────────────────────────────────────────────────
    // N/A: verifying @Profile("seed") gating under a different profile would require a whole
    // separate @SpringBootTest context (a non-"seed" ActiveProfiles class cannot share this
    // class's context/container without contaminating it) — not cheap to add here, per the test
    // plan's own priority call. Skipped, no ticket: @Profile gating is a one-line Spring
    // annotation with no custom logic to regress.
}
