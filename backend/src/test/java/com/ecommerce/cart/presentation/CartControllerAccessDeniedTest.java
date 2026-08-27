package com.ecommerce.cart.presentation;

import com.ecommerce.auth.infrastructure.config.AuthSecurityConfiguration;
import com.ecommerce.auth.infrastructure.security.JwtTokenService;
import com.ecommerce.cart.application.usecase.AddItemUseCase;
import com.ecommerce.cart.application.usecase.GetOrCreateCartUseCase;
import com.ecommerce.cart.application.usecase.MergeCartsUseCase;
import com.ecommerce.cart.application.usecase.RemoveLineUseCase;
import com.ecommerce.cart.application.usecase.UpdateLineQuantityUseCase;
import com.ecommerce.cart.application.usecase.ViewCartUseCase;
import com.ecommerce.cart.domain.port.out.CartRepository;
import com.ecommerce.cart.domain.port.out.ProductCatalogPort;
import com.ecommerce.common.web.ApiExceptionHandler;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Regression test for the bug flagged in {@code cart-openapi.yaml}: an ADMIN caller hitting a
 * cart endpoint must get a documented 403 {@code forbidden} Problem Detail, not an HTTP 500.
 *
 * <p>{@link CartControllerTest} cannot exercise this — its use cases are all {@code @MockBean},
 * so the {@code @PreAuthorize} annotations on the real use case classes never get an AOP proxy
 * and never run. This class instead registers a <em>real</em> {@link ViewCartUseCase} bean (with
 * its own collaborators mocked out) so that {@code @EnableMethodSecurity} — active here because
 * {@link AuthSecurityConfiguration} is imported — actually wraps it with the method-security
 * interceptor, reproducing the real runtime path: {@code AccessDeniedException} thrown from
 * inside {@code DispatcherServlet} dispatch, resolved by {@link ApiExceptionHandler}.
 */
@Tag("unit")
@WebMvcTest(CartController.class)
@Import({ApiExceptionHandler.class, AuthSecurityConfiguration.class, CartControllerAccessDeniedTest.RealViewCartUseCaseConfig.class})
class CartControllerAccessDeniedTest {

    @Autowired
    private MockMvc mockMvc;

    // ViewCartUseCase is intentionally NOT @MockBean here — see class javadoc.
    @MockBean
    private CartRepository cartRepository;

    @MockBean
    private ProductCatalogPort productCatalogPort;

    @MockBean
    private GetOrCreateCartUseCase getOrCreateCartUseCase;

    @MockBean
    private AddItemUseCase addItemUseCase;

    @MockBean
    private UpdateLineQuantityUseCase updateLineQuantityUseCase;

    @MockBean
    private RemoveLineUseCase removeLineUseCase;

    @MockBean
    private MergeCartsUseCase mergeCartsUseCase;

    // Required by JwtAuthenticationFilter wired in AuthSecurityConfiguration
    @MockBean
    private JwtTokenService jwtTokenService;

    @TestConfiguration
    static class RealViewCartUseCaseConfig {
        @Bean
        ViewCartUseCase viewCartUseCase(CartRepository cartRepository, ProductCatalogPort productCatalogPort) {
            return new ViewCartUseCase(cartRepository, productCatalogPort);
        }
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void getMyCart_returns403ProblemDetail_notInternalServerError_whenCallerIsAdmin() throws Exception {
        // No stubbing of cartRepository/productCatalogPort needed: @PreAuthorize runs before the
        // use case body, so the repository is never even consulted for an ADMIN caller.
        mockMvc.perform(get("/api/v1/carts/me"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.type").value("https://api.ecommerce.dev/problems/forbidden"))
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.title").value("Forbidden"));
    }
}
