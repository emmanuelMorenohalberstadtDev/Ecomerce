package com.ecommerce.common.web;

import com.ecommerce.common.web.exception.AuthenticationException;
import com.ecommerce.common.web.exception.BusinessRuleViolationException;
import com.ecommerce.common.web.exception.ConflictException;
import com.ecommerce.common.web.exception.NotFoundException;
import com.ecommerce.common.web.exception.TokenException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.method.ParameterValidationResult;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Single {@code @RestControllerAdvice} for the entire API — no per-controller try/catch for
 * response shaping, ever (backend-architecture §5).
 *
 * <p>Every error response follows RFC 9457 Problem Details. The {@code type} URI uses the slug
 * registry under {@code https://api.ecommerce.dev/problems/}; frontend keys UX off {@code type},
 * tests assert {@code type} + {@code status}, never message text.
 *
 * <p>500s leak nothing: only a correlation id and a generic message reach the client. Class names,
 * SQL, and stack frames stay in logs only.
 *
 * <p>Handler ordering: Spring processes handlers top-to-bottom within this class. More specific
 * types ({@code AuthenticationException}, {@code TokenException}) are declared before the generic
 * {@code BusinessRuleViolationException} handler so they are matched first.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    private static final String PROBLEMS_BASE = "https://api.ecommerce.dev/problems/";

    // -------------------------------------------------------------------------
    // Authentication / token handlers (must precede generic BusinessRuleViolation)
    // -------------------------------------------------------------------------

    /**
     * Invalid credentials and locked accounts → HTTP 401 with a single generic body.
     *
     * <p>Anti-enumeration (security §2.2, §2.6): the detail is identical whether the
     * user exists, the password is wrong, or the account is locked. The caller cannot
     * distinguish these cases from the response.
     */
    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ProblemDetail> handleAuthenticationFailure(
            AuthenticationException ex, HttpServletRequest request) {
        // WARN with no stack trace — expected path, not an error
        log.warn("Authentication failure [{}] on {}", ex.getClass().getSimpleName(),
                request.getRequestURI());
        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.UNAUTHORIZED);
        pd.setType(URI.create(PROBLEMS_BASE + "invalid-credentials"));
        pd.setTitle("Unauthorized");
        // Generic detail — same for all auth failure subtypes (anti-enumeration)
        pd.setDetail("Invalid credentials");
        pd.setInstance(URI.create(request.getRequestURI()));
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(pd);
    }

    /**
     * Token expired or reused:
     * <ul>
     *   <li>On refresh/logout paths → HTTP 401 (client must re-authenticate).</li>
     *   <li>On password-reset/consume → HTTP 400 (generic "invalid or expired token").</li>
     * </ul>
     *
     * <p>The path-based status selection keeps the exception types simple (domain need not
     * know HTTP semantics) while delivering the correct status per context.
     */
    @ExceptionHandler(TokenException.class)
    public ResponseEntity<ProblemDetail> handleTokenFailure(
            TokenException ex, HttpServletRequest request) {
        log.info("Token error [{}] on {}", ex.getClass().getSimpleName(), request.getRequestURI());

        boolean isPasswordResetConsumePath = request.getRequestURI().contains("/password-reset/consume");
        if (isPasswordResetConsumePath) {
            ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
            pd.setType(URI.create(PROBLEMS_BASE + "invalid-or-expired-token"));
            pd.setTitle("Bad Request");
            pd.setDetail("The password reset token is invalid or has expired");
            pd.setInstance(URI.create(request.getRequestURI()));
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(pd);
        }

        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.UNAUTHORIZED);
        pd.setType(URI.create(PROBLEMS_BASE + "token-expired"));
        pd.setTitle("Unauthorized");
        pd.setDetail("Token is expired or has already been used — please log in again");
        pd.setInstance(URI.create(request.getRequestURI()));
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(pd);
    }

    // -------------------------------------------------------------------------
    // Domain exception handlers
    // -------------------------------------------------------------------------

    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<ProblemDetail> handleNotFound(
            NotFoundException ex, HttpServletRequest request) {
        // WARN level — expected business outcome, no stack trace
        log.warn("Not found: {}", ex.getMessage());
        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.NOT_FOUND);
        pd.setType(URI.create(PROBLEMS_BASE + "not-found"));
        pd.setTitle("Not Found");
        pd.setDetail(ex.getMessage());
        pd.setInstance(URI.create(request.getRequestURI()));
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(pd);
    }

    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<ProblemDetail> handleConflict(
            ConflictException ex, HttpServletRequest request) {
        log.warn("Conflict: {}", ex.getMessage());
        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.CONFLICT);
        pd.setType(URI.create(PROBLEMS_BASE + "conflict"));
        pd.setTitle("Conflict");
        pd.setDetail(ex.getMessage());
        pd.setInstance(URI.create(request.getRequestURI()));
        return ResponseEntity.status(HttpStatus.CONFLICT).body(pd);
    }

    @ExceptionHandler(BusinessRuleViolationException.class)
    public ResponseEntity<ProblemDetail> handleBusinessRuleViolation(
            BusinessRuleViolationException ex, HttpServletRequest request) {
        log.warn("Business rule violation: {}", ex.getMessage());
        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.UNPROCESSABLE_ENTITY);
        pd.setType(URI.create(PROBLEMS_BASE + "business-rule-violation"));
        pd.setTitle("Business Rule Violation");
        pd.setDetail(ex.getMessage());
        pd.setInstance(URI.create(request.getRequestURI()));
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(pd);
    }

    // -------------------------------------------------------------------------
    // Bean Validation — 400 with field errors extension
    // -------------------------------------------------------------------------

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> handleValidation(
            MethodArgumentNotValidException ex, HttpServletRequest request) {
        // Validation errors are metrics, not logs (backend-architecture §5)
        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        pd.setType(URI.create(PROBLEMS_BASE + "validation-error"));
        pd.setTitle("Validation Error");
        pd.setDetail("Request contains invalid fields");
        pd.setInstance(URI.create(request.getRequestURI()));

        Map<String, String> fieldErrors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(fe ->
                fieldErrors.put(fe.getField(), fe.getDefaultMessage()));
        pd.setProperty("fieldErrors", fieldErrors);

        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(pd);
    }

    /**
     * Constraint violations on method-level parameters — {@code @RequestParam}/{@code @PathVariable}
     * annotated with Bean Validation constraints (e.g. {@code @Min}, {@code @Pattern}) under a
     * class-level {@code @Validated}. This is a different exception from
     * {@link MethodArgumentNotValidException}, which only covers {@code @Valid} on a
     * {@code @RequestBody}/model object — without this handler, an invalid query param (e.g.
     * {@code ?page=-1}) falls through to the catch-all and returns 500 instead of 400.
     */
    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ProblemDetail> handleConstraintViolation(
            ConstraintViolationException ex, HttpServletRequest request) {
        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        pd.setType(URI.create(PROBLEMS_BASE + "validation-error"));
        pd.setTitle("Validation Error");
        pd.setDetail("Request contains invalid parameters");
        pd.setInstance(URI.create(request.getRequestURI()));

        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (ConstraintViolation<?> violation : ex.getConstraintViolations()) {
            String path = violation.getPropertyPath().toString();
            // propertyPath is "methodName.paramName" for method-level constraints — keep only paramName
            String field = path.contains(".") ? path.substring(path.lastIndexOf('.') + 1) : path;
            fieldErrors.put(field, violation.getMessage());
        }
        pd.setProperty("fieldErrors", fieldErrors);

        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(pd);
    }

    /**
     * Constraint violations on {@code @RequestParam}/{@code @PathVariable} caught by Spring MVC's
     * own method-parameter validation (Spring Framework 6.1+) — this is the exception actually
     * thrown for controllers, e.g. a class-level {@code @Validated} combined with
     * {@code @RequestParam @Pattern(...) String sort}. It is NOT a
     * {@link ConstraintViolationException} (that AOP-based path applies to {@code @Validated}
     * service/component methods, not controller request parameters) — without this handler the
     * request falls through to the catch-all and returns 500 instead of 400.
     */
    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<ProblemDetail> handleHandlerMethodValidation(
            HandlerMethodValidationException ex, HttpServletRequest request) {
        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        pd.setType(URI.create(PROBLEMS_BASE + "validation-error"));
        pd.setTitle("Validation Error");
        pd.setDetail("Request contains invalid parameters");
        pd.setInstance(URI.create(request.getRequestURI()));

        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (ParameterValidationResult result : ex.getParameterValidationResults()) {
            String field = result.getMethodParameter().getParameterName();
            String message = result.getResolvableErrors().stream()
                    .map(MessageSourceResolvable::getDefaultMessage)
                    .filter(msg -> msg != null)
                    .findFirst()
                    .orElse("invalid value");
            fieldErrors.put(field != null ? field : "parameter", message);
        }
        pd.setProperty("fieldErrors", fieldErrors);

        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(pd);
    }

    /**
     * A path or query parameter could not be converted to its declared type — most commonly a
     * malformed UUID in a {@code @PathVariable UUID id}. Without this handler, Spring's conversion
     * failure falls through to the catch-all and returns 500 instead of 400.
     */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ProblemDetail> handleTypeMismatch(
            MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        pd.setType(URI.create(PROBLEMS_BASE + "validation-error"));
        pd.setTitle("Validation Error");
        String expectedType = ex.getRequiredType() != null ? ex.getRequiredType().getSimpleName() : "the expected type";
        pd.setDetail("Parameter '" + ex.getName() + "' must be " + expectedType);
        pd.setInstance(URI.create(request.getRequestURI()));

        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(pd);
    }

    // -------------------------------------------------------------------------
    // Authorization (Spring Security) — 403, same Problem Details shape as the
    // filter-chain accessDeniedHandler
    // -------------------------------------------------------------------------

    /**
     * A caller authenticated but lacking the required role/authority for the operation →
     * HTTP 403, in the same Problem Details shape as the servlet-filter-level
     * {@code accessDeniedHandler} configured in {@code AuthSecurityConfiguration}.
     *
     * <p>Not every {@link AccessDeniedException} is thrown at the {@code AuthorizationFilter}
     * layer (route-level {@code hasRole(...)} rules, e.g. {@code /admin/**}), where the
     * filter-chain {@code accessDeniedHandler} catches it directly. Method security
     * ({@code @PreAuthorize}) on a use case invoked from inside a controller method body throws
     * this exception <em>during</em> {@code DispatcherServlet} dispatch — it is resolved by Spring
     * MVC's {@code ExceptionHandlerExceptionResolver} (i.e. by this class) before the
     * servlet-filter-level handler ever gets a chance to see it. Without this handler, such a
     * rejection fell through to the catch-all below and returned 500 instead of 403 (e.g. cart's
     * {@code @PreAuthorize("!hasRole('ADMIN')")} on every cart use case).
     */
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ProblemDetail> handleAccessDenied(
            AccessDeniedException ex, HttpServletRequest request) {
        // WARN with no stack trace — expected authorization outcome, not an error
        log.warn("Access denied on {} {}", request.getMethod(), request.getRequestURI());
        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.FORBIDDEN);
        pd.setType(URI.create(PROBLEMS_BASE + "forbidden"));
        pd.setTitle("Forbidden");
        pd.setDetail("Insufficient permissions");
        pd.setInstance(URI.create(request.getRequestURI()));
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(pd);
    }

    // -------------------------------------------------------------------------
    // Catch-all — 500, leaks nothing to the client
    // -------------------------------------------------------------------------

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> handleUnexpected(
            Exception ex, HttpServletRequest request) {
        // ERROR level with full stack trace — stays in logs, never reaches the response body
        log.error("Unhandled exception on {} {}", request.getMethod(), request.getRequestURI(), ex);
        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.INTERNAL_SERVER_ERROR);
        pd.setType(URI.create(PROBLEMS_BASE + "internal-error"));
        pd.setTitle("Internal Server Error");
        pd.setDetail("An unexpected error occurred. Please try again later.");
        pd.setInstance(URI.create(request.getRequestURI()));
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(pd);
    }
}
