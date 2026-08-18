package com.ecommerce.auth.infrastructure.config.dev;

import com.ecommerce.auth.application.usecase.RegisterUserUseCase;
import com.ecommerce.auth.application.usecase.RegisterUserUseCase.RegisterCommand;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.Objects;

/**
 * Populates auth demo/dev fixture data for the storefront-entry epic
 * (docs/product/epics/epic-storefront-entry.md ST-105..ST-108) so registration, login, logout,
 * and session-persistence are demoable end-to-end from {@code docker compose up}. Catalog
 * fixtures (ST-101..ST-104) are seeded separately by
 * {@code catalog.infrastructure.config.dev.CatalogDevDataSeeder} — see that class's javadoc for
 * why the two are deliberately independent {@code ApplicationRunner} beans rather than one
 * shared seeder (avoiding a bounded-context dependency cycle, ADR-0001 compliance rule 4).
 *
 * <p><strong>Activation:</strong> {@code @Profile("seed")} — never active under {@code default}
 * or {@code prod}. Compose the profile in, e.g. {@code SPRING_PROFILES_ACTIVE=dev,seed}. Nothing
 * here runs unless a human explicitly opts in (mirrors security-architecture.md §5.1's "no
 * seeded default credentials" discipline — these are clearly-named test/demo accounts, not
 * default credentials for a real role).
 *
 * <p><strong>Idempotent by construction:</strong> {@link RegisterUserUseCase} is already
 * idempotent by design — its anti-enumeration rule (security §2.1) makes it silently no-op when
 * the email is already registered, so no existence pre-check is needed here and this account's
 * credentials are never regenerated/rotated by a re-seed (it can never lock itself out).
 *
 * <p>Seeds two accounts, deliberately independent of each other:
 * <ul>
 *   <li>{@code shopper@example.test} — dedicated login/logout/session-restore fixture
 *       (ST-106/107/108). Credentials are stable across restarts.</li>
 *   <li>{@code existing@example.com} — a second pre-registered account dedicated to exercising
 *       ST-105 AC-3's duplicate-email case, kept separate from the login fixture above so
 *       repeated registration-conflict test runs never risk locking out that account.</li>
 * </ul>
 */
@Component
@Profile("seed")
public class AuthDevDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AuthDevDataSeeder.class);

    private final RegisterUserUseCase registerUserUseCase;

    public AuthDevDataSeeder(RegisterUserUseCase registerUserUseCase) {
        this.registerUserUseCase = Objects.requireNonNull(registerUserUseCase);
    }

    @Override
    public void run(ApplicationArguments args) {
        log.info("seed profile active — seeding storefront-entry auth fixture data");

        registerUserUseCase.execute(new RegisterCommand("shopper@example.test", "ShopperDemoPass123!"));
        registerUserUseCase.execute(new RegisterCommand("existing@example.com", "ExistingDemoPass123!"));

        log.info("seed profile: auth fixture data ready (2 accounts)");
    }
}
