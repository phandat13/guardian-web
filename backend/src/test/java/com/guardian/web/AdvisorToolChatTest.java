package com.guardian.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.guardian.web.advisor.AdvisorChatService.Question;
import com.guardian.web.advisor.AdvisorChatService.Turn;
import com.guardian.web.advisor.AdvisorToolChat;
import com.guardian.web.advisor.AdvisorTools;
import com.guardian.web.catalog.CatalogDtos.ProductCard;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.http.client.MockClientHttpResponse;
import org.springframework.web.client.RestClient;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AdvisorToolChatTest {
    @Test
    void executesToolAndReturnsOnlyGroundedCards() throws Exception {
        var json = new ObjectMapper();
        var tools = mock(AdvisorTools.class);
        var card = mock(ProductCard.class); when(card.id()).thenReturn(7L);
        when(tools.execute(eq("getStoreProducts"), any(), eq(2L), anySet()))
                .thenReturn(new AdvisorTools.Result(Map.of("total", 1, "productId", 7), List.of(card)));
        var count = new AtomicInteger();
        var provider = RestClient.builder().baseUrl("http://localhost:9999").requestInterceptor((request, body, execution) -> {
            var payload = json.readTree(body);
            if (count.getAndIncrement() == 0) {
                assertEquals(8, payload.path("tools").size());
                assertTrue(payload.path("messages").get(0).path("content").asText().contains("storeId): 2"));
                assertTrue(payload.path("messages").get(1).path("content").asText().contains("200k"));
                return response(HttpStatus.OK, """
                        {"choices":[{"message":{"role":"assistant","content":null,"tool_calls":[{"id":"call_1","type":"function","function":{"name":"getStoreProducts","arguments":"{\\"maxPrice\\":200000}"}}]}}]}
                        """);
            }
            var messages = payload.path("messages");
            var tool = messages.get(messages.size()-1);
            assertEquals("tool", tool.path("role").asText());
            assertEquals("call_1", tool.path("tool_call_id").asText());
            assertEquals(7, json.readTree(tool.path("content").asText()).path("productId").asInt());
            return response(HttpStatus.OK, """
                    {"choices":[{"message":{"content":"Có một lựa chọn phù hợp trong dữ liệu bản mẫu."}}]}
                    """);
        }).build();
        var result = new AdvisorToolChat(tools, json).run(provider, "test-model", true,
                new Question("Sản phẩm hiện có của cửa hàng ấy", null, 2L, List.of(new Turn("user", "Sữa tắm dưới 200k"))));
        assertEquals("connected", result.status());
        assertEquals(List.of(card), result.reply().products());
        assertEquals(2, count.get());
    }

    @Test
    void providerFailureReturnsStatusWithoutInventingProducts() {
        var tools = mock(AdvisorTools.class);
        var provider = RestClient.builder().baseUrl("http://localhost:9999").requestInterceptor((r,b,e) -> response(HttpStatus.TOO_MANY_REQUESTS, "{}")).build();
        var result = new AdvisorToolChat(tools, new ObjectMapper()).run(provider, "test", true, new Question("Sữa tắm", null, null, List.of()));
        assertEquals("rate_limited", result.status());
        assertNull(result.reply());
        verifyNoInteractions(tools);
    }

    private static MockClientHttpResponse response(HttpStatus status, String json) {
        var response = new MockClientHttpResponse(json.getBytes(StandardCharsets.UTF_8), status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        return response;
    }
}
