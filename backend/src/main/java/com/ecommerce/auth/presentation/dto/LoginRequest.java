package com.ecommerce.auth.presentation.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

/**
 * Request body for {@code POST /api/v1/auth/login}.
 *
 * <p>{@code @Email} matches {@link RegisterRequest}: without it, a malformed-but-non-blank
 * email reaches the domain {@code Email} value object, which throws {@code
 * IllegalArgumentException} — uncaught by {@link com.ecommerce.common.web.ApiExceptionHandler},
 * producing a 500 instead of 400 and breaking the anti-enumeration invariant that login always
 * returns the same 401 shape regardless of input (bug fix: LoginRequest missing @Email).
 */
public record LoginRequest(

        @NotBlank(message = "Email must not be blank")
        @Email(message = "Email must be a valid email address")
        String email,

        @NotBlank(message = "Password must not be blank")
        String password

) {}
