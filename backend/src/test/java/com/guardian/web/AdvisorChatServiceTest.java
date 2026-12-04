package com.guardian.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.guardian.web.advisor.AdvisorChatService;
import com.guardian.web.advisor.AdvisorCatalogSearch;
import com.guardian.web.advisor.AdvisorChatService.Question;
import com.guardian.web.advisor.AdvisorChatService.Turn;
import com.guardian.web.advisor.AdvisorDtos.RecommendResponse;
import com.guardian.web.advisor.AdvisorDtos.Recommendation;
import com.guardian.web.catalog.CatalogDtos.ProductCard;
import com.guardian.web.catalog.CatalogDtos.ProductDetail;
import com.guardian.web.catalog.ProductService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.ClientHttpRequestInterceptor;
import org.springframework.mock.http.client.MockClientHttpResponse;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AdvisorChatServiceTest {
    private static final String GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
    private final ProductService products = mock(ProductService.class);
    private final AdvisorCatalogSearch search = mock(AdvisorCatalogSearch.class);

    @BeforeEach
    void noCatalogMatchesByDefault() {
        when(search.find(anyString(), nullable(Long.class))).thenReturn(new AdvisorCatalogSearch.Matches(false, List.of()));
    }

    @Test
    void greetingAndProductSuggestionsDoNotWaitForModel() {
        var service = gemini((request, body, execution) -> fail("These messages should not call the provider"));
        var greeting = service.ask(new Question("Hello tôi cần tư vấn!", 99L, null, List.of()));
        assertTrue(greeting.products().isEmpty());
        verifyNoInteractions(products);

        var product = mock(ProductCard.class);
        when(search.find("Gợi ý sữa rửa mặt", 2L)).thenReturn(new AdvisorCatalogSearch.Matches(true, List.of(product)));
        var suggestions = service.ask(new Question("Gợi ý sữa rửa mặt", 99L, 2L, List.of()));
        assertEquals(List.of(product), suggestions.products());
        verifyNoInteractions(products);
    }

    @Test
    void geminiReceivesChatHistoryAtItsOwnEndpoint() {
        var service = gemini((request, body, execution) -> {
            assertEquals(GEMINI_ENDPOINT, request.getURI().toString());
            assertEquals("Bearer test-key", request.getHeaders().getFirst("Authorization"));
            var payload = new ObjectMapper().readTree(body);
            assertEquals("gemini-3.1-flash-lite", payload.path("model").asText());
            assertEquals("low", payload.path("reasoning_effort").asText());
            assertEquals("Lựa chọn trước đó", payload.path("messages").get(2).path("content").asText());
            return response(HttpStatus.OK, """
                    {"choices":[{"message":{"content":"Bạn có thể xem lại hai lựa chọn trên."}}]}
                    """);
        });

        var result = service.ask(new Question("?", null, null, List.of(
                new Turn("user", "Tìm sản phẩm"),
                new Turn("assistant", "Lựa chọn trước đó")
        )));

        assertEquals("Gemini", service.status().provider());
        assertEquals("connected", result.providerStatus());
        assertEquals("ai", result.source());
        assertEquals("Bạn có thể xem lại hai lựa chọn trên.", result.answer());
    }

    @Test
    void guidedExplanationUsesTheActualRecommendationAndStore() {
        var product = mock(ProductCard.class);
        when(product.id()).thenReturn(3L);
        when(product.name()).thenReturn("Sữa rửa mặt dịu nhẹ");
        var detail = mock(ProductDetail.class);
        when(detail.product()).thenReturn(product);
        when(products.detail(3L, 2L)).thenReturn(detail);
        var service = gemini((request, body, execution) -> {
            var messages = new ObjectMapper().readTree(body).path("messages");
            assertTrue(messages.get(0).path("content").asText().contains("Sữa rửa mặt dịu nhẹ"));
            assertTrue(messages.get(1).path("content").asText().contains("Da dầu"));
            return response(HttpStatus.OK, """
                    {"choices":[{"message":{"content":"Sữa rửa mặt phù hợp với nhu cầu làm sạch."}}]}
                    """);
        });

        var recommendation = new RecommendResponse("Da dầu",
                List.of(new Recommendation(product, 1, null, List.of(), List.of())), List.of());
        assertEquals("connected", service.explain(recommendation, 2L).providerStatus());
        verify(products).detail(3L, 2L);
    }

    @Test
    void missingKeyAndRejectedKeyAreDistinctWhileCatalogStillWorks() {
        var noKey = new AdvisorChatService(products, search, RestClient.builder(), "", "gemini-3.1-flash-lite",
                "", "https://api.openai.com/v1", "gpt-4o-mini");
        var question = new Question("?", null, null, List.of());
        assertFalse(noKey.status().configured());
        assertEquals("not_configured", noKey.ask(question).providerStatus());

        var rejected = gemini((request, body, execution) -> response(HttpStatus.UNAUTHORIZED, "{}"));
        var reply = rejected.ask(question);
        assertEquals("auth_failed", reply.providerStatus());
        assertEquals("catalog", reply.source());
        assertFalse(reply.answer().isBlank());
    }

    private AdvisorChatService gemini(ClientHttpRequestInterceptor interceptor) {
        return new AdvisorChatService(products, search, RestClient.builder().requestInterceptor(interceptor),
                "test-key", "gemini-3.1-flash-lite", "other-test-key", "http://localhost:8093/v1", "guardian-qwen");
    }

    private MockClientHttpResponse response(HttpStatus status, String json) {
        var response = new MockClientHttpResponse(json.getBytes(StandardCharsets.UTF_8), status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        return response;
    }
}
