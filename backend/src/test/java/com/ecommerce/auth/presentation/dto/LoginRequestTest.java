package com.ecommerce.auth.presentation.dto;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit tests for {@link LoginRequest}'s Bean Validation annotations — no Spring context, no
 * MockMvc; a bare {@link Validator} is the cheapest tier that can prove a constraint is
 * declared (testing-strategy.md §1).
 *
 * <p>Regression test for bug 1 (medium severity): {@code LoginRequest.email} carried only
 * {@code @NotBlank}, not {@code @Email} (unlike its sibling {@link RegisterRequest}). A
 * malformed-but-non-blank email therefore passed DTO validation and reached the domain
 * {@code Email} value object, which throws {@code IllegalArgumentException} — uncaught by
 * {@code ApiExceptionHandler}, producing a 500 instead of 400, and breaking the anti-enumeration
 * invariant that {@code /login} always returns the identical 401 shape regardless of input shape.
 *
 * <p>This test fails pre-fix (no violation is raised for a malformed email — {@code
 * malformedEmail_violatesEmailConstraint} finds zero violations) and passes post-fix (one
 * violation on the {@code email} property).
 */
@Tag("unit")
class LoginRequestTest {

    private static ValidatorFactory validatorFactory;
    private static Validator validator;

    @BeforeAll
    static void setUpValidator() {
        validatorFactory = Validation.buildDefaultValidatorFactory();
        validator = validatorFactory.getValidator();
    }

    @AfterAll
    static void closeValidatorFactory() {
        validatorFactory.close();
    }

    @Test
    void malformedEmail_violatesEmailConstraint() {
        // Non-blank, but not a syntactically valid email — the exact shape that reached the
        // domain Email VO uncaught pre-fix.
        LoginRequest request = new LoginRequest("not-an-email", "somePassword123");

        Set<ConstraintViolation<LoginRequest>> violations = validator.validate(request);

        assertThat(violations)
                .as("a malformed email must be rejected by Bean Validation, not reach the domain layer")
                .anyMatch(v -> v.getPropertyPath().toString().equals("email"));
    }

    @Test
    void blankEmail_violatesNotBlankConstraint() {
        LoginRequest request = new LoginRequest("", "somePassword123");

        Set<ConstraintViolation<LoginRequest>> violations = validator.validate(request);

        assertThat(violations).anyMatch(v -> v.getPropertyPath().toString().equals("email"));
    }

    @Test
    void validEmail_producesNoViolationsOnEmailField() {
        LoginRequest request = new LoginRequest("alice@example.com", "somePassword123");

        Set<ConstraintViolation<LoginRequest>> violations = validator.validate(request);

        assertThat(violations).noneMatch(v -> v.getPropertyPath().toString().equals("email"));
    }

    @Test
    void blankPassword_violatesNotBlankConstraint() {
        LoginRequest request = new LoginRequest("alice@example.com", "");

        Set<ConstraintViolation<LoginRequest>> violations = validator.validate(request);

        assertThat(violations).anyMatch(v -> v.getPropertyPath().toString().equals("password"));
    }
}
